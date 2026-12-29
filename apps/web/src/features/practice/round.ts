import type { Word } from "@arabic/lesson-types";
import { pickWord, type Progress } from "../../shared/progress";
import { BUILD_START, BUILD_STEP } from "./handsFree";

// The rules of a practice round, as plain functions with no React: which word comes next,
// going back and forward, and build-up. usePracticeWords connects them to the page.

/** he: Hebrew → Arabic, ar: Arabic → Hebrew, mix: each word goes one way or the other at random */
export type Direction = "he" | "ar" | "mix";

/** A word that was shown */
export interface TrailStep {
  word: Word;
  /** Which way it was asked in mixed mode */
  reverse: boolean;
  /** Its number in the round, from 1: the counter goes back with the word */
  position: number;
}

export interface Round {
  /** The words shown so far and where we are in them, for going back (and forward again) */
  steps: TrailStep[];
  at: number;
  /** Words shown in this round: every word comes once before any comes again */
  seen: ReadonlySet<string>;
  /** In mixed mode, the direction drawn for the word on screen */
  mixReverse: boolean;
  /** Counts every word change, so hands-free restarts even when the same word comes again */
  turn: number;
  /** Build-up: how many words are in play, and whether to offer more */
  poolSize: number;
  askMore: boolean;
}

export interface DrawOptions {
  /** The words in play */
  pool: Word[];
  progress: Progress;
  plural: boolean;
  direction: Direction;
  /** The word on screen, so it doesn't come twice in a row */
  skipId?: string;
  /** Build-up with words left to add: offer them when the round is over */
  canGrow?: boolean;
}

export const drawReverse = () => Math.random() < 0.5;

export const newRound = (turn = 0): Round => ({
  steps: [], at: -1, seen: new Set(), mixReverse: drawReverse(), turn, poolSize: BUILD_START, askMore: false,
});

export const currentWord = (r: Round): Word | null => r.steps[r.at]?.word ?? null;

/** The number of the word on screen in its round (0 when there is no word) */
export const currentPosition = (r: Round): number => r.steps[r.at]?.position ?? 0;

/** The words in play: in build-up, only the first `size` of the round's words */
export const poolOf = (words: Word[], size: number, buildUp: boolean) => (buildUp ? words.slice(0, size) : words);

/** Pick a new word and add it to the end of the trail */
export function drawWord(r: Round, { pool, progress, plural, direction, skipId, canGrow }: DrawOptions): Round {
  const reverse = direction === "mix" ? drawReverse() : direction === "ar";
  const word = pickWord(pool, progress, plural, skipId, r.seen, reverse);
  const next = { ...r, mixReverse: reverse, turn: r.turn + 1 };
  if (!word) return { ...next, at: r.steps.length - 1 };
  // a word that was already seen means the round is over and a new one starts with it
  const roundOver = r.seen.has(word.id);
  const seen = roundOver ? new Set([word.id]) : new Set(r.seen).add(word.id);
  return {
    ...next,
    steps: [...r.steps, { word, reverse, position: seen.size }],
    at: r.steps.length,
    seen,
    askMore: r.askMore || (roundOver && !!canGrow),
  };
}

/** Show a word that is already in the trail */
export function goToStep(r: Round, at: number): Round {
  const step = r.steps[at];
  return step ? { ...r, at, mixReverse: step.reverse, turn: r.turn + 1 } : r;
}

/** The next word: after going back, the one that came next then; otherwise a new one */
export const nextWord = (r: Round, options: DrawOptions): Round =>
  r.at < r.steps.length - 1 ? goToStep(r, r.at + 1) : drawWord(r, options);

/** Build-up: put BUILD_STEP more words in play */
export const growPool = (r: Round, total: number): Round =>
  ({ ...r, poolSize: Math.min(r.poolSize + BUILD_STEP, total), askMore: false });
