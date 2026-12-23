import { describe, expect, it } from "vitest";
import { flicks } from "./useSideways";

/** The steps a run of pulls makes, one pull every `gap` milliseconds. */
function run(pulls: number[], gap = 16, flick = flicks(), start = 1000) {
  return pulls
    .map((pull, index) => flick.pull(pull, start + index * gap))
    .filter((by) => by !== 0);
}

/** A trackpad flick: quick to speed up, slow to glide out. */
const glide = (top: number) => [
  ...[0.1, 0.4, 0.8, 1].map((part) => part * top),
  ...Array.from({ length: 70 }, (_, index) => top * 0.94 ** index),
];

describe("scrolling the calendar sideways", () => {
  it("takes one step for a flick, soft or very hard", () => {
    for (const top of [30, 80, 200, 400]) {
      expect(run(glide(top))).toEqual([1]);
      expect(run(glide(-top))).toEqual([-1]);
      expect(run(glide(top), 8)).toEqual([1]);
    }
  });

  it("takes one step when the hand is slow", () => {
    expect(run(Array(6).fill(-30), 130)).toEqual([-1]);
    expect(run(Array(60).fill(30))).toEqual([1]);
  });

  it("takes one step when the page freezes halfway through a flick", () => {
    for (const top of [40, 120, 220, 400]) {
      const flick = flicks();
      const pulls = glide(top);
      const steps: number[] = [];
      let saved = 0;
      let frozen = -Infinity;
      pulls.forEach((pull, index) => {
        const time = 1000 + index * 16;
        saved += pull;
        // Nothing is handed over for 600ms after a step.
        if (time - frozen < 600) return;
        const by = flick.pull(saved, time);
        saved = 0;
        if (by === 0) return;
        steps.push(by);
        frozen = time;
      });
      expect(steps).toEqual([1]);
    }
  });

  it("steps again for a new flick, even while the last one glides", () => {
    const flick = flicks();
    expect(run(glide(80).slice(0, 45), 16, flick)).toEqual([1]);
    expect(run(glide(80), 16, flick, 1000 + 45 * 16)).toEqual([1]);
    flick.rest();
    expect(run(glide(-80), 16, flick, 5000)).toEqual([-1]);
  });

  it("ignores a nudge, and forgets it after a rest", () => {
    const flick = flicks();
    expect(run([20, 30], 16, flick)).toEqual([]);
    flick.rest();
    expect(run([20, 30], 16, flick, 2000)).toEqual([]);
  });
});
