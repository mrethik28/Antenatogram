import { describe, expect, it } from "vitest";
import { foetalMedian } from "./reference.ts";

describe("foetalMedian", () => {
  it("returns the table's value on a listed week", () => {
    expect(foetalMedian("hc", 20)).toBe(175);
  });

  it("interpolates between listed weeks", () => {
    expect(foetalMedian("fl", 22)).toBe(38);
  });

  it("has no value outside weeks 12 to 40", () => {
    expect(foetalMedian("ac", 11.9)).toBeNull();
    expect(foetalMedian("ac", 40.1)).toBeNull();
  });
});
