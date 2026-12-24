// The answers a learner wrote in sentence practice, kept so they can be sent to the teacher
// (WhatsApp text, or a page to print or save as PDF).
import type { Lesson, Sentence } from "@arabic/lesson-types";
import type { Level } from "./check";

export interface Attempt {
  /** What was typed, at the last check */
  input: string;
  level: Level;
}
export type Attempts = Record<string, Attempt>;

const storeKey = (lessonId: string) => `sentenceAnswers:${lessonId}`;

export function loadAttempts(lessonId: string): Attempts {
  try { return JSON.parse(localStorage.getItem(storeKey(lessonId)) ?? "{}") as Attempts; } catch { return {}; }
}
export function saveAttempts(lessonId: string, a: Attempts) {
  if (Object.keys(a).length) localStorage.setItem(storeKey(lessonId), JSON.stringify(a));
  else localStorage.removeItem(storeKey(lessonId));
}

export interface ReportGroup {
  set: { en: string; he: string };
  rows: { n: number; sentence: Sentence; attempt: Attempt }[];
}

/** The answered sentences, by set and in the teacher's order, numbered as in the set */
export function reportGroups(lesson: Lesson, attempts: Attempts): ReportGroup[] {
  const all = lesson.sentences ?? [];
  return (lesson.sentenceSets ?? []).map((set) => ({
    set,
    rows: all.filter((s) => s.set === set.id)
      .map((sentence, i) => ({ n: i + 1, sentence, attempt: attempts[sentence.id] }))
      .filter((r): r is ReportGroup["rows"][number] => !!r.attempt),
  })).filter((g) => g.rows.length);
}

export const MARK: Record<Level, string> = { exact: "✅", letters: "🟡", wrong: "❌" };

/** Plain text for a WhatsApp message */
export function reportText(title: string, groups: ReportGroup[], loc: (v: { en: string; he: string }) => string,
  labels: { mine: string; answer: string }): string {
  const lines = [title];
  for (const g of groups) {
    lines.push("", `*${loc(g.set)}*`);
    for (const { n, sentence, attempt } of g.rows) {
      lines.push("", `${n}. ${sentence.hebrew}`, `${MARK[attempt.level]} ${labels.mine}: ${attempt.input.trim()}`);
      if (attempt.level !== "exact") lines.push(`${labels.answer}: ${sentence.answers[0].hebrew_letters}`);
    }
  }
  return lines.join("\n");
}
