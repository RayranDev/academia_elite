import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const css = readFileSync(path.resolve(__dirname, "../../src/app/globals.css"), "utf8");

describe("white-label brand colour", () => {
  // Without `inline`, Tailwind resolves --color-brand at :root and the school's
  // --brand override never reaches the `*-brand` utilities.
  it("declares --color-brand only inside an inline theme block", () => {
    const declaraciones = css.match(/--color-brand\s*:/g) ?? [];
    expect(declaraciones).toHaveLength(1);
    expect(css).toMatch(/@theme inline\s*\{[^}]*--color-brand:[^;]*var\(--brand\)[^;]*;/);
  });
});
