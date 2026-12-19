import { describe, expect, it } from "vitest";
import { firstName, initials } from "./names.ts";

describe("names", () => {
  it("makes initials from the first and last names, skipping a title", () => {
    expect(initials("Priya Raman")).toBe("PR");
    expect(initials("Dr. Meera Iyer")).toBe("MI");
    expect(initials("Ananya Krishna Rao")).toBe("AR");
    expect(initials("Kavya")).toBe("K");
  });

  it("finds the first name for greetings", () => {
    expect(firstName("Priya Raman")).toBe("Priya");
    expect(firstName("Dr Meera Iyer")).toBe("Meera");
  });
});
