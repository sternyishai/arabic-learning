import { describe, expect, it } from "vitest";
import type { Word } from "@arabic/lesson-types";
import { currentPosition, currentWord, drawWord, goToStep, growPool, newRound, nextWord, poolOf, type DrawOptions, type Round } from "./round";

const word = (id: string): Word => ({
  id, topic: "t", hebrew: id, singular: { hebrew_letters: id, arabic: id, latin: id }, plural: null,
});
const words = ["a", "b", "c", "d", "e", "f"].map(word);
const options = (o: Partial<DrawOptions> = {}): DrawOptions =>
  ({ pool: words, progress: {}, plural: false, direction: "he", ...o });
const id = (r: Round) => currentWord(r)?.id;

/** Press "next" n times, skipping the word on screen like the page does */
const play = (r: Round, n: number, o?: Partial<DrawOptions>) => {
  for (let i = 0; i < n; i++) r = nextWord(r, options({ skipId: id(r), ...o }));
  return r;
};

describe("a round", () => {
  it("shows every word once before any comes again", () => {
    const r = play(newRound(), words.length);
    expect(new Set(r.steps.map((s) => s.word.id)).size).toBe(words.length);
    expect(r.seen.size).toBe(words.length);
  });

  it("starts over with the first repeated word, never the one on screen", () => {
    const full = play(newRound(), words.length);
    const r = play(full, 1);
    expect([...r.seen]).toEqual([id(r)]);
    expect(id(r)).not.toBe(id(full));
  });

  it("has no word when the pool is empty", () => {
    expect(currentWord(drawWord(newRound(), options({ pool: [] })))).toBeNull();
  });

  it("counts a turn even when the only word comes again", () => {
    const r = play(newRound(), 2, { pool: [words[0]] });
    expect(id(r)).toBe("a");
    expect(r.turn).toBe(2);
  });
});

describe("going back", () => {
  it("returns the same words forward again, without counting them as new", () => {
    const three = play(newRound(), 3);
    const back = goToStep(goToStep(three, 1), 0);
    expect(id(back)).toBe(three.steps[0].word.id);
    const forward = play(back, 2);
    expect(id(forward)).toBe(id(three));
    expect(forward.steps).toBe(three.steps);
    expect(forward.seen).toBe(three.seen);
  });

  it("restores the direction the word was asked in", () => {
    const r = { ...play(newRound(), 2), steps: [{ word: words[0], reverse: true, position: 1 }, { word: words[1], reverse: false, position: 2 }] };
    expect(goToStep(r, 0).mixReverse).toBe(true);
    expect(goToStep(r, 1).mixReverse).toBe(false);
  });

  it("moves the counter back and forward with the word", () => {
    const three = play(newRound(), 3);
    expect(currentPosition(three)).toBe(3);
    const back = goToStep(three, 1);
    expect(currentPosition(back)).toBe(2);
    expect(currentPosition(play(back, 1))).toBe(3);
    expect(currentPosition(play(back, 2))).toBe(4);
  });

  it("shows the last number of the previous round when going back into it", () => {
    const r = play(newRound(), words.length + 1);
    expect(currentPosition(r)).toBe(1);
    expect(currentPosition(goToStep(r, r.at - 1))).toBe(words.length);
  });

  it("stays put before the first word", () => {
    const r = play(newRound(), 1);
    expect(goToStep(r, -1)).toBe(r);
  });
});

describe("build-up", () => {
  it("limits the pool only when it is on", () => {
    expect(poolOf(words, 4, true)).toHaveLength(4);
    expect(poolOf(words, 4, false)).toHaveLength(6);
  });

  it("offers more words only when a round is over and there are some left", () => {
    const pool = words.slice(0, 4);
    const full = play(newRound(), 4, { pool, canGrow: true });
    expect(full.askMore).toBe(false);
    expect(play(full, 1, { pool, canGrow: true }).askMore).toBe(true);
    expect(play(full, 1, { pool, canGrow: false }).askMore).toBe(false);
  });

  it("adds words up to the total and closes the offer", () => {
    const r = growPool({ ...newRound(), askMore: true }, 6);
    expect(r).toMatchObject({ poolSize: 6, askMore: false });
    expect(growPool(newRound(), 48).poolSize).toBe(7);
  });
});
