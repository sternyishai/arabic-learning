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
  lesson3: ["weapons-08", "people-07"],
};

// Topics with no recordings at all yet. Remove a topic once its clips are in audio/words/.
const UNRECORDED_TOPICS: Record<string, string[]> = {
  lesson3: ["nouns", "adjectives", "numbers", "big", "exercise", "num-sheet"],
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
  // once it has any, every form needs one, except in UNRECORDED_TOPICS.
  const hasClips = clipFiles.some((f) => f.includes(`/libs/lessons/${lesson.id}/`));
  it.runIf(hasClips)("has a teacher clip for every singular and plural form", () => {
    const recorded = lesson.words.filter((w) => !UNRECORDED_TOPICS[lesson.id]?.includes(w.topic));
    const missing = recorded.flatMap((w) => [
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

  it("has nikud on every Hebrew word (digits aside), so it is read aloud right", () => {
    const bare = sentences.flatMap((s) => s.hebrew.split(/[\s/()?,]+/)
      .filter((w) => /[\u05D0-\u05EA]/.test(w) && !/[\u05B0-\u05BC]/.test(w)).map((w) => `${s.id}: ${w}`));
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

  // As for words: a lesson with no sentence clips yet is skipped; once it has any, every answer needs one.
  const hasClips = sentenceClipFiles.some((f) => f.includes(`/libs/lessons/${lesson.id}/`));
  it.runIf(hasClips)("has a clip for every answer, and no clip without an answer", () => {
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

// Ending tables (הטיות): only lessons that have them
describe.each(loaded.filter(([, , l]) => l.endings))("lesson %s endings", (_, entry, lesson) => {
  const { persons, nouns } = lesson.endings!;

  it("says so in its catalog entry (meta.ts hasEndings), so the tab shows", () => {
    expect(entry.hasEndings).toBe(true);
  });

  it("has a form of every noun for every person, which is also a sentence", () => {
    const ids = new Set(lesson.sentences?.map((s) => s.id));
    for (const n of nouns) {
      expect(Object.keys(n.forms), n.id).toEqual(persons.map((p) => p.id));
      for (const p of persons) expect(ids).toContain(`${n.id}-${p.id}`);
    }
  });

  it("ends every form with the person's ending", () => {
    // without dagesh: the noun's own dagesh (כְּתַאבּ) sits among the ending's points
    const plain = (text: string) => text.replace(/\u05BC/g, "");
    const wrong = nouns.flatMap((n) => persons.flatMap((p) => n.forms[p.id]
      .filter((a) => !plain(a.hebrew_letters).endsWith(plain(p.ending)))
      .map((a) => `${n.id}-${p.id}: ${a.hebrew_letters}`)));
    expect(wrong).toEqual([]);
  });

  it("writes the forms the teacher's slides give", () => {
    const form = (noun: string, person: string) => nouns.find((n) => n.id === noun)!.forms[person][0].hebrew_letters;
    expect(persons.map((p) => form("beit", p.id)))
      .toEqual(["בֶּיתִי", "בֶּיתַכּ", "בֶּיתֶכּ", "בֶּיתוֹ", "בֶּיתְהַא", "בֶּיתְנַא", "בֶּיתְכֹּם", "בֶּיתְהֹם"]);
    expect(form("ktab", "he")).toBe("כְּתַאבּוֹ");
    expect(form("tasrih", "she")).toBe("תַצְרִיחְהַא");
    expect(form("sayyara", "we")).toBe("סַיַארֶתְנַא");
    expect(form("jamaa", "we")).toBe("גַ׳מַאעֶתְנַא");
  });
});

it("lesson 3 has every number of the slides' exercise as a word card", async () => {
  const lesson3 = loaded.find(([id]) => id === "lesson3")![2];
  expect(lesson3.words.filter((w) => w.topic === "exercise").map((w) => w.hebrew.replace(",", ""))).toEqual(
    ("23 54 76 99 14 123 214 345 115 983 871 1012 1021 1121 1432 1500 1501 1510 2013 2021 2500 3542 6052 "
      + "10456 10981 20001 123456").split(" "));
});

it("lesson 3 has everything on the two practice sheets", async () => {
  const lesson3 = loaded.find(([id]) => id === "lesson3")![2];
  const numbers = "1 2 4 6 8 11 14 18 21 23 27 34 36 48 49 99 100 107 114 121 136 147 174 200 209 290 299 1000 1437".split(" ");
  expect(lesson3.sentences!.filter((s) => s.set === "num-sheet").map((s) => s.hebrew)).toEqual(numbers);
  expect(lesson3.words.filter((w) => w.topic === "num-sheet").map((w) => w.hebrew)).toEqual(numbers);
  expect(lesson3.endings!.nouns.filter((n) => n.set === "sheet").map((n) => n.id)).toEqual(
    ["mahal", "tariq", "amud", "doctor", "matam", "mudir", "makhzan", "ibn", "bint", "dawle", "karye", "madrase", "hanafiye", "jid", "jidde"]);
});
