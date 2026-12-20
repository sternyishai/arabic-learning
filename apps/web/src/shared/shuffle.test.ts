import { describe, expect, it } from "vitest";
import { freshShuffle, likeness, shuffled } from "./shuffle";

const id = (x: number) => x;
const range = (n: number) => Array.from({ length: n }, (_, i) => i);

describe("shuffled", () => {
  it("keeps every item", () => {
    expect(shuffled(range(10)).sort((a, b) => a - b)).toEqual(range(10));
  });
});

describe("likeness", () => {
  it("is highest for the same order", () => {
    // 4 in place + 3 kept pairs
    expect(likeness([0, 1, 2, 3], [0, 1, 2, 3])).toBe(7);
  });
  it("counts reversed neighbours as kept", () => {
    expect(likeness([3, 2, 1, 0], [0, 1, 2, 3])).toBe(3);
  });
  it("is 0 when nothing is kept", () => {
    expect(likeness([1, 3, 0, 2], [0, 1, 2, 3])).toBe(0);
  });
});

describe("freshShuffle", () => {
  it("keeps every item", () => {
    expect(freshShuffle(range(8), id).sort((a, b) => a - b)).toEqual(range(8));
  });

  it("never repeats the order on screen", () => {
    let cur = range(4);
    for (let i = 0; i < 200; i++) {
      const next = freshShuffle(cur, id);
      expect(next).not.toEqual(cur);
      cur = next;
    }
  });

  it("avoids recent orders while others are left", () => {
    // 3 items have 6 orders; with the current and 3 recent ones excluded, 2 are left
    const recent = [[1, 0, 2], [2, 1, 0], [0, 2, 1]];
    for (let i = 0; i < 100; i++) {
      const next = freshShuffle([0, 1, 2], id, recent);
      expect([[1, 2, 0], [2, 0, 1]]).toContainEqual(next);
    }
  });

  it("looks much less like the order on screen than a plain shuffle", () => {
    const words = range(10);
    let plain = 0, fresh = 0;
    for (let i = 0; i < 300; i++) {
      plain += likeness(shuffled(words), words);
      fresh += likeness(freshShuffle(words, id), words);
    }
    expect(fresh).toBeLessThan(plain / 4);
  });
});
