import { describe, expect, it } from "vitest";
import { LESSONS } from "./catalog";
import type { WordForm } from "@arabic/lesson-types";
import { checkAnswer } from "../features/sentences/check";

// Every word clip on disk, as libs/lessons/<lesson id>/audio/words/<name>.mp3
const clipFiles = Object.keys(import.meta.glob("../../../../libs/lessons/*/audio/words/*.mp3"));

// Forms the teacher did not record a clip for. Remove a name once its clip is in audio/words/.
const KNOWN_MISSING_CLIPS: Record<string, string[]> = {
  lesson2: [
    "jobs-01-pl", "jobs-09-pl", "jobs-10-pl",
    "landscape-06 maidan", // the recording says دوار; the PDF's ميدان has no clip
    "landscape-09-pl", "more-04",
  ],
};

// The catalog loads lessons lazily; the tests load all of them up front.
const loaded = await Promise.all(LESSONS.map(async (entry) => [entry.id, entry, await entry.load()] as const));

describe.each(loaded)("lesson %s", (_, entry, lesson) => {
  it("matches its catalog entry (meta.ts)", () => {
    expect({ id: lesson.id, number: lesson.number, title: lesson.title })
      .toEqual({ id: entry.id, number: entry.number, title: entry.title });
  });

  it("has unique word ids", () => {
    const ids = lesson.words.map((w) => w.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it("puts every word in one of its topics", () => {
    const topics = new Set(lesson.topics.map((t) => t.id));
    for (const w of lesson.words) expect(topics, w.id).toContain(w.topic);
  });

  it("has Hebrew letters, Arabic and Latin for every form", () => {
    for (const w of lesson.words) {
      for (const form of [w.singular, w.plural]) {
        if (!form) continue;
        expect(form.hebrew_letters, w.id).toBeTruthy();
        expect(form.arabic, w.id).toBeTruthy();
        expect(form.latin, w.id).toBeTruthy();
      }
    }
  });

  it("has a Hebrew plural to show for every plural form", () => {
    const missing = lesson.words.filter((w) => w.plural && !w.plural.hebrew).map((w) => w.id);
    expect(missing).toEqual([]);
  });

  // A lesson whose word clips have not been cut yet (no audio/words/ files) is skipped;
  // once it has any, every form needs one.
  const hasClips = clipFiles.some((f) => f.includes(`/libs/lessons/${lesson.id}/`));
  it.runIf(hasClips)("has a teacher clip for every singular and plural form", () => {
    const missing = lesson.words.flatMap((w) => [
      ...(w.singular.audio ? [] : [w.id]),
      ...(w.plural && !w.plural.audio ? [`${w.id}-pl`] : []),
      ...[w.singular, w.plural].flatMap((f) => (f?.also ?? []).filter((a) => !a.audio).map((a) => `${w.id} ${a.latin}`)),
    ]);
    expect(missing).toEqual(KNOWN_MISSING_CLIPS[lesson.id] ?? []);
  });

  it("has no clip that matches no word (typo in a file name)", () => {
    // a form's own clip, plus -2, -3… for its other right answers ("also")
    const clipNames = (form: WordForm | null, name: string) =>
      form ? [name, ...(form.also ?? []).map((_, i) => `${name}-${i + 2}`)] : [];
    const names = new Set(lesson.words.flatMap((w) => [...clipNames(w.singular, w.id), ...clipNames(w.plural, `${w.id}-pl`)]));
    const orphans = clipFiles
      .filter((f) => f.includes(`/libs/lessons/${lesson.id}/`))
      .map((f) => f.split("/").pop()!.replace(/\.mp3$/, ""))
      .filter((n) => !names.has(n));
    expect(orphans).toEqual([]);
  });
});

// Sentence practice: only lessons that have sentences
const sentenceClipFiles = Object.keys(import.meta.glob("../../../../libs/lessons/*/audio/sentences/*.mp3"));

describe.each(loaded.filter(([, , l]) => l.sentences?.length))("lesson %s sentences", (_, entry, lesson) => {
  const sentences = lesson.sentences!;

  it("says so in its catalog entry (meta.ts hasSentences), so the tab shows", () => {
    expect(entry.hasSentences).toBe(true);
  });

  it("has unique sentence ids", () => {
    const ids = sentences.map((s) => s.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it("puts every sentence in one of its sets, and every set has sentences", () => {
    const sets = (lesson.sentenceSets ?? []).map((s) => s.id);
    for (const s of sentences) expect(sets, s.id).toContain(s.set);
    for (const id of sets) expect(sentences.some((s) => s.set === id), id).toBe(true);
  });

  it("names only rules the lesson defines", () => {
    const unknown = sentences.flatMap((s) => s.rules.filter((r) => !lesson.rules?.[r]).map((r) => `${s.id}: ${r}`));
    expect(unknown).toEqual([]);
  });

  it("has nikud on every Hebrew word, so it is read aloud right", () => {
    const bare = sentences.flatMap((s) => s.hebrew.split(/[\s/()?,]+/)
      .filter((w) => w && !/[\u05B0-\u05BC]/.test(w)).map((w) => `${s.id}: ${w}`));
    expect(bare).toEqual([]);
  });

  it("has Hebrew letters with nikud, Arabic and Latin for every answer", () => {
    for (const s of sentences) {
      expect(s.answers.length, s.id).toBeGreaterThan(0);
      for (const a of s.answers) {
        expect(a.hebrew_letters, s.id).toMatch(/[\u05B0-\u05BC]/); // has points
        expect(a.arabic, s.id).toBeTruthy();
        expect(a.latin, s.id).toBeTruthy();
      }
    }
  });

  it("grades every answer as exact against itself", () => {
    for (const s of sentences) {
      const all = s.answers.map((a) => a.hebrew_letters);
      s.answers.forEach((a, i) => expect(checkAnswer(a.hebrew_letters, all), `${s.id} #${i + 1}`).toMatchObject({ level: "exact", answer: i }));
    }
  });

  it("has a clip for every answer, and no clip without an answer", () => {
    const missing = sentences.flatMap((s) => s.answers.filter((a) => !a.audio).map((a) => `${s.id} ${a.latin}`));
    expect(missing).toEqual([]);
    const names = new Set(sentences.flatMap((s) => s.answers.map((_, i) => (i ? `${s.id}-${i + 1}` : s.id))));
    const orphans = sentenceClipFiles
      .filter((f) => f.includes(`/libs/lessons/${lesson.id}/`))
      .map((f) => f.split("/").pop()!.replace(/\.mp3$/, ""))
      .filter((n) => !names.has(n));
    expect(orphans).toEqual([]);
  });
});
