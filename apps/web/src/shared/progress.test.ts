import { describe, expect, it } from "vitest";
import type { Word } from "@arabic/lesson-types";
import { BOXES, pickWord, progressKey, recordScore, type Progress } from "./progress";

const word = (id: string, plural = false): Word => ({
  id,
  topic: "t",
  hebrew: id,
  singular: { hebrew_letters: id, arabic: id, latin: id },
  plural: plural ? { hebrew_letters: id, arabic: id, latin: id } : null,
});

describe("progressKey", () => {
  it("adds -pl for plural", () => {
    expect(progressKey("family-01", false)).toBe("family-01");
    expect(progressKey("family-01", true)).toBe("family-01-pl");
  });

  it("adds -ar for Arabic → Hebrew", () => {
    expect(progressKey("family-01", false, true)).toBe("family-01-ar");
    expect(progressKey("family-01", true, true)).toBe("family-01-pl-ar");
  });
});

describe("recordScore", () => {
  it("starts a new word in box 0 and moves it up on a good score", () => {
    const p = recordScore({}, "w", 9);
    expect(p.w).toMatchObject({ box: 1, attempts: 1, scores: [9] });
  });

  it("keeps the box on a middle score (6-7)", () => {
    const p = recordScore({ w: { box: 2, attempts: 3, scores: [] } }, "w", 7);
    expect(p.w.box).toBe(2);
  });

  it("sends the word back to box 0 on a low score", () => {
    const p = recordScore({ w: { box: 3, attempts: 3, scores: [] } }, "w", 3);
    expect(p.w.box).toBe(0);
  });

  it("never goes past the last box", () => {
    const p = recordScore({ w: { box: BOXES - 1, attempts: 9, scores: [] } }, "w", 10);
    expect(p.w.box).toBe(BOXES - 1);
  });

  it("counts an attempt without a score but leaves box and scores alone", () => {
    const p = recordScore({ w: { box: 2, attempts: 1, scores: [8] } }, "w", null);
    expect(p.w).toMatchObject({ box: 2, attempts: 2, scores: [8] });
  });

  it("does not change the progress it was given", () => {
    const before: Progress = { w: { box: 1, attempts: 1, scores: [9] } };
    recordScore(before, "w", 3);
    expect(before.w).toEqual({ box: 1, attempts: 1, scores: [9] });
  });
});

describe("pickWord", () => {
  it("returns null when there are no words", () => {
    expect(pickWord([], {}, false)).toBeNull();
  });

  it("prefers the lowest box", () => {
    const words = [word("a"), word("b")];
    const progress: Progress = { a: { box: 2, attempts: 1, scores: [] }, b: { box: 0, attempts: 5, scores: [] } };
    expect(pickWord(words, progress, false)?.id).toBe("b");
  });

  it("prefers fewer attempts within the same box", () => {
    const words = [word("a"), word("b")];
    const progress: Progress = { a: { box: 1, attempts: 4, scores: [] }, b: { box: 1, attempts: 1, scores: [] } };
    expect(pickWord(words, progress, false)?.id).toBe("b");
  });

  it("skips the current word when there is another", () => {
    const words = [word("a"), word("b")];
    expect(pickWord(words, {}, false, "a")?.id).toBe("b");
  });

  it("still returns the only word even if it is the skipped one", () => {
    expect(pickWord([word("a")], {}, false, "a")?.id).toBe("a");
  });

  it("reads plural progress from the -pl key", () => {
    const words = [word("a", true), word("b", true)];
    const progress: Progress = { "a-pl": { box: 3, attempts: 1, scores: [] }, b: { box: 3, attempts: 1, scores: [] } };
    expect(pickWord(words, progress, true)?.id).toBe("b");
  });

  it("in plural mode reads singular progress for a word with no plural", () => {
    const words = [word("a", true), word("b")];
    const progress: Progress = { "a-pl": { box: 3, attempts: 1, scores: [] }, b: { box: 0, attempts: 9, scores: [] }, "b-pl": { box: 4, attempts: 9, scores: [] } };
    expect(pickWord(words, progress, true)?.id).toBe("b");
  });

  it("does not repeat a word until every word in the round was shown", () => {
    const words = [word("a"), word("b"), word("c")];
    // "a" is weakest, but it was already shown this round
    const progress: Progress = { b: { box: 3, attempts: 9, scores: [] }, c: { box: 4, attempts: 9, scores: [] } };
    expect(pickWord(words, progress, false, "a", new Set(["a"]))?.id).toBe("b");
    expect(pickWord(words, progress, false, "b", new Set(["a", "b"]))?.id).toBe("c");
  });

  it("goes through every word once per round", () => {
    const words = ["a", "b", "c", "d", "e"].map((id) => word(id));
    let seen = new Set<string>();
    let last: string | undefined;
    for (let i = 0; i < words.length; i++) {
      last = pickWord(words, {}, false, last, seen)!.id;
      seen.add(last);
    }
    expect(seen.size).toBe(words.length);
  });

  it("starts a new round, without the word on screen, once all were seen", () => {
    const words = [word("a"), word("b")];
    expect(pickWord(words, {}, false, "b", new Set(["a", "b"]))?.id).toBe("a");
  });
});
