// Toolchain smoke tests only. Real engine tests arrive with PR 3+.
import { describe, expect, it } from "vitest";
import fc from "fast-check";

describe("toolchain", () => {
  it("runs unit tests", () => {
    expect(1 + 1).toBe(2);
  });

  it("runs property tests (fast-check)", () => {
    fc.assert(fc.property(fc.integer(), fc.integer(), (a, b) => a + b === b + a));
  });
});
