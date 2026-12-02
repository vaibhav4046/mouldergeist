import { describe, expect, it } from "vitest";
import fc from "fast-check";

describe("scaffold smoke", () => {
  it("runs unit assertions", () => {
    expect(1 + 1).toBe(2);
  });

  it("runs fast-check property assertions", () => {
    fc.assert(
      fc.property(fc.integer({ min: 0, max: 100 }), (rh) => {
        const clamped = Math.min(100, Math.max(0, rh));
        return clamped >= 0 && clamped <= 100;
      }),
    );
  });
});
