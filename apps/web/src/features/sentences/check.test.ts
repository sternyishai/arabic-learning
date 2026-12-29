import { describe, expect, it } from "vitest";
import { checkAnswer } from "./check";

const statuses = (input: string, answers: string[]) =>
  checkAnswer(input, answers).words.filter((w) => w.status).map((w) => `${w.text}:${w.status}`);

describe("checkAnswer", () => {
  it("accepts the exact answer", () => {
    expect(checkAnswer("אֶל-בֶּית אֶל-כְּבִּיר", ["אֶל-בֶּית אֶל-כְּבִּיר"]).level).toBe("exact");
  });

  it("does not care in which order the points were typed", () => {
    // בּ + ַ  vs  ב + ַ + ּ
    expect(checkAnswer("ב\u05B7\u05BCית", ["ב\u05BC\u05B7ית"]).level).toBe("exact");
  });

  it("ignores spaces, hyphens, maqaf and punctuation", () => {
    expect(checkAnswer("אֶלבֶּית", ["אֶל-בֶּית"]).level).toBe("exact");
    expect(checkAnswer("אֶל־בֶּית", ["אֶל-בֶּית"]).level).toBe("exact");
    expect(checkAnswer("הַאדַא בֶּיתַכּ", ["הַאדַא בֶּיתַכּ?"]).level).toBe("exact");
  });

  it("treats final letters and any apostrophe as the same", () => {
    expect(checkAnswer("חַ'אל", ["חַ׳אל"]).level).toBe("exact");
    expect(checkAnswer("אִבְּנ", ["אִבְּן"]).level).toBe("exact");
  });

  it("counts ׳ as part of the letter", () => {
    expect(checkAnswer("חַאל", ["חַ׳אל"]).level).toBe("wrong");
  });

  it("accepts ת with or without ׳", () => {
    expect(checkAnswer("תַלַאתֶה", ["תַ׳לַאתֶ׳ה"]).level).toBe("exact");
    expect(checkAnswer("תַ'לַאתֶ'ה", ["תַלַאתֶה"]).level).toBe("exact");
  });

  it("says letters when only the nikud differs, and marks the word", () => {
    const r = checkAnswer("אל-בית אֶל-כְּבִּיר", ["אֶל-בֶּית אֶל-כְּבִּיר"]);
    expect(r.level).toBe("letters");
    expect(statuses("אל-בית אֶל-כְּבִּיר", ["אֶל-בֶּית אֶל-כְּבִּיר"]))
      .toEqual(["אֶל:nikud", "בֶּית:nikud", "אֶל:ok", "כְּבִּיר:ok"]);
  });

  it("marks only the word with a wrong letter", () => {
    expect(statuses("בֶּית כְּבִּיר", ["אֶל-בֶּית אֶל-כְּבִּיר"]))
      .toEqual(["אֶל:wrong", "בֶּית:ok", "אֶל:wrong", "כְּבִּיר:ok"]);
  });

  it("is wrong when there are extra letters", () => {
    expect(checkAnswer("אֶל-בֶּיתִי", ["אֶל-בֶּית"]).level).toBe("wrong");
  });

  it("grades against the closest of several answers", () => {
    const answers = ["אֶל-בֶּית תַבַּעִי", "בֶּיתִי", "דַארִי"];
    expect(checkAnswer("דַארִי", answers)).toMatchObject({ level: "exact", answer: 2 });
    expect(checkAnswer("בֶּיתי", answers)).toMatchObject({ level: "letters", answer: 1 });
  });

  it("handles empty input", () => {
    expect(checkAnswer("", ["אֶל-בֶּית"]).level).toBe("wrong");
  });
});
