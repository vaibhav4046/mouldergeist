// The in-app autonomy panel ("What the Archivist may do" on the landing
// page) must state all four levels, and the landing page must carry no
// banned diagnostic/blame wording. The banned list is the same one CI
// enforces in scripts/wording-check.mjs.
import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { BANNED } from "../../../scripts/banned-wording.mjs";

describe("autonomy panel copy", () => {
  it("states AUTO, NOTIFY, APPROVE and BLOCK, and carries no banned wording", () => {
    const src = readFileSync(
      join(process.cwd(), "src/components/LandingPage.tsx"),
      "utf8",
    );
    expect(src).toContain('data-testid="autonomy-panel"');
    expect(src).toContain("What the Archivist may do");
    for (const level of ["AUTO:", "NOTIFY:", "APPROVE:", "BLOCK:"]) {
      expect(src).toContain(level);
    }
    expect(src).toContain("human caseworker");
    for (const re of BANNED) {
      expect(src).not.toMatch(re);
    }
  });
});
