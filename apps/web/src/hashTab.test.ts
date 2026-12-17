import { describe, expect, it } from "vitest";
import { tabFromHash } from "./hashTab";

const TABS = ["practice", "lessons", "progress"] as const;

describe("tabFromHash", () => {
  it("reads the tab from #/name", () => {
    expect(tabFromHash("#/progress", TABS, "practice")).toBe("progress");
  });
  it("accepts #name without the slash", () => {
    expect(tabFromHash("#lessons", TABS, "practice")).toBe("lessons");
  });
  it("falls back when there is no hash", () => {
    expect(tabFromHash("", TABS, "practice")).toBe("practice");
  });
  it("falls back on an unknown tab", () => {
    expect(tabFromHash("#/settings", TABS, "practice")).toBe("practice");
  });
});
