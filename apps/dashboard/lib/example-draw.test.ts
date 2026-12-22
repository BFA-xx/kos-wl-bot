import { describe, expect, it } from "vitest";
import { drawNumbers, randomBelow } from "./example-draw";

describe("the home page's example draw", () => {
  it("draws the asked number of different entries", () => {
    for (let run = 0; run < 200; run++) {
      const drawn = drawNumbers(241, 5);
      expect(new Set(drawn).size).toBe(5);
      expect(Math.min(...drawn)).toBeGreaterThanOrEqual(1);
      expect(Math.max(...drawn)).toBeLessThanOrEqual(241);
    }
  });

  it("draws everyone when there are more spots than entries", () => {
    expect(drawNumbers(3, 10).sort()).toEqual([1, 2, 3]);
  });

  it("can draw the first and the last entry", () => {
    expect(drawNumbers(241, 1, () => 0)).toEqual([1]);
    expect(drawNumbers(241, 1, (limit) => limit - 1)).toEqual([241]);
  });

  it("skips values that would favour low numbers", () => {
    const values = [2 ** 32 - 1, 7];
    expect(randomBelow(10, () => values.shift()!)).toBe(7);
  });
});
