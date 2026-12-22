import type { Word } from "@arabic/lesson-types";

/** Same Leitner scheme as the Python apps: 0 = new/weak … 4 = known. */
export const BOXES = 5;

export interface WordProgress {
  box: number;
  attempts: number;
  scores: number[];
  last?: string;
}
export type Progress = Record<string, WordProgress>;

const storageKey = (lessonId: string) => `progress:${lessonId}`;

/**
 * Plural attempts are tracked under "<id>-pl". Arabic → Hebrew (recognising the word, not
 * recalling it) is tracked apart, under "<id>-ar" / "<id>-pl-ar", so it never lifts recall scores.
 */
export const progressKey = (wordId: string, plural: boolean, reverse = false) =>
  wordId + (plural ? "-pl" : "") + (reverse ? "-ar" : "");

export function loadProgress(lessonId: string): Progress {
  try {
    return JSON.parse(localStorage.getItem(storageKey(lessonId)) ?? "{}") as Progress;
  } catch {
    return {};
  }
}

export function saveProgress(lessonId: string, progress: Progress): void {
  localStorage.setItem(storageKey(lessonId), JSON.stringify(progress));
}

export function clearProgress(lessonId: string): void {
  localStorage.removeItem(storageKey(lessonId));
}

/** Score 8+ moves the word up a box, under 6 sends it back to box 0. */
export function recordScore(progress: Progress, key: string, score: number | null): Progress {
  const p = progress[key] ?? { box: 0, attempts: 0, scores: [] };
  const next: WordProgress = { ...p, attempts: p.attempts + 1, last: new Date().toISOString() };
  if (score != null) {
    next.scores = [...p.scores, score];
    if (score >= 8) next.box = Math.min(p.box + 1, BOXES - 1);
    else if (score < 6) next.box = 0;
  }
  return { ...progress, [key]: next };
}

/**
 * Picks the next word of a round: words already in `seen` wait until every word has had its turn,
 * so a round goes through the whole list once. When nothing is left the round starts over
 * (the caller sees this because the word it gets back is already in `seen`).
 * Within a round: lowest box first (never tried counts as box 0), fewest attempts next, random within that.
 * `skipId` (the word on screen) is never picked twice in a row unless it is the only word.
 * `reverse` ranks by Arabic → Hebrew progress instead.
 */
export function pickWord(
  words: Word[],
  progress: Progress,
  plural: boolean,
  skipId?: string,
  seen: ReadonlySet<string> = new Set(),
  reverse = false,
): Word | null {
  const unseen = words.filter((w) => w.id !== skipId && !seen.has(w.id));
  const notSkipped = words.filter((w) => w.id !== skipId);
  const candidates = unseen.length ? unseen : notSkipped.length ? notSkipped : words;
  if (!candidates.length) return null;
  const rank = (w: Word) => {
    // in plural mode a word with no plural is practiced in singular, so read that progress
    const p = progress[progressKey(w.id, plural && !!w.plural, reverse)];
    return [p?.box ?? 0, p?.attempts ?? 0] as const;
  };
  const sorted = candidates
    .map((w) => ({ w, r: rank(w), rnd: Math.random() }))
    .sort((a, b) => a.r[0] - b.r[0] || a.r[1] - b.r[1] || a.rnd - b.rnd);
  return sorted[0].w;
}
