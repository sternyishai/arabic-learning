import { describe, expect, it } from "vitest";
import { speechText, speechTimeout } from "./speech";

describe("reading a sentence aloud", () => {
  it("reads a slash as a pause", () => {
    expect(speechText("הַשָּׁעָה / הַשָּׁעוֹן")).toBe("הַשָּׁעָה, הַשָּׁעוֹן");
  });
  it("gives a long sentence more time, whether or not it has nikud", () => {
    expect(speechTimeout("הַבַּיִת")).toBe(5000);
    expect(speechTimeout("א".repeat(50))).toBe(13000);
    expect(speechTimeout("אָ".repeat(50))).toBe(13000);
  });
});
