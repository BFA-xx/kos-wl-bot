import { describe, expect, it } from "vitest";
import { fitFontSize } from "./winner-image";

describe("winner image text", () => {
  const measure = (perPixel: number) => (size: number) => size * perPixel;

  it("shrinks a long name to fit and leaves a short one alone", () => {
    expect(fitFontSize(measure(4), 800, 104, 40)).toBe(104);
    expect(fitFontSize(measure(10), 800, 104, 40)).toBe(80);
  });

  it("stops at the smallest readable size", () => {
    expect(fitFontSize(measure(100), 800, 104, 40)).toBe(40);
  });
});
