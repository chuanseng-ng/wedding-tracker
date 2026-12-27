import { describe, it, expect } from "vitest";
import { plusOneLimits, plusOneLimitFor } from "./plusOnes.js";

describe("plusOneLimits", () => {
  it("lets everyone but colleagues bring 6 until the couple changes it", () => {
    const usual = { family: 6, friends: 6, colleagues: 0, other: 6 };
    for (const saved of [undefined, null, {}, [], "x"]) expect(plusOneLimits(saved)).toEqual(usual);
  });

  it("uses saved limits, ignoring unknown groups and unusable values", () => {
    expect(plusOneLimits({ family: 2, colleagues: 1, friends: 9, other: "3", army: 4 }))
      .toEqual({ family: 2, colleagues: 1, friends: 6, other: 6 });
  });
});

describe("plusOneLimitFor", () => {
  it("gives a group its own limit", () => {
    expect(plusOneLimitFor({ family: 0 }, "family")).toBe(0);
    expect(plusOneLimitFor({}, "colleagues")).toBe(0);
  });

  it("treats no answer and the playful option as Other", () => {
    expect(plusOneLimitFor({ other: 1 }, "")).toBe(1);
    expect(plusOneLimitFor({ other: 1 }, "complicated")).toBe(1);
  });
});
