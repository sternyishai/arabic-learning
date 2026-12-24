import { describe, expect, it } from "vitest";
import { addPoint } from "./nikud";

const PATAH = "\u05B7", QAMATS = "\u05B8", DAGESH = "\u05BC", SHEVA = "\u05B0", SHIN_DOT = "\u05C1";

describe("addPoint", () => {
  it("puts a vowel on the letter before the caret", () => {
    expect(addPoint("בית", 1, PATAH)).toEqual({ text: "ב" + PATAH + "ית", caret: 2 });
  });
  it("replaces the vowel already on the letter", () => {
    expect(addPoint("ב" + PATAH, 2, QAMATS)).toEqual({ text: "ב" + QAMATS, caret: 2 });
    expect(addPoint("ב" + PATAH, 2, SHEVA).text).toBe("ב" + SHEVA);
  });
  it("keeps the dagesh when the vowel changes, and the vowel when a dagesh is added", () => {
    expect(addPoint("ב" + DAGESH + PATAH, 3, QAMATS).text).toBe("ב" + DAGESH + QAMATS);
    expect(addPoint("ב" + PATAH, 2, DAGESH).text).toBe("ב" + PATAH + DAGESH);
  });
  it("takes a point off when it is pressed again", () => {
    expect(addPoint("ב" + PATAH, 2, PATAH)).toEqual({ text: "ב", caret: 1 });
    expect(addPoint("ש" + SHIN_DOT + PATAH, 3, SHIN_DOT).text).toBe("ש" + PATAH);
  });
  it("finds the letter when the caret sits between its points", () => {
    expect(addPoint("ב" + DAGESH + PATAH + "ת", 2, QAMATS)).toEqual({ text: "ב" + DAGESH + QAMATS + "ת", caret: 3 });
  });
  it("puts the point after a geresh (ג׳)", () => {
    expect(addPoint("ג\u05F3" + PATAH, 3, QAMATS).text).toBe("ג\u05F3" + QAMATS);
  });
  it("just types the point when there is no letter before it", () => {
    expect(addPoint("", 0, PATAH)).toEqual({ text: PATAH, caret: 1 });
    expect(addPoint("ב ", 2, PATAH).text).toBe("ב " + PATAH);
  });
});
