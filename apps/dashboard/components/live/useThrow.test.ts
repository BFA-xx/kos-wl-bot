import { describe, expect, it } from "vitest";
import { isThrown, lean } from "./useThrow";

describe("throwing a card", () => {
  it("goes when it is pulled far enough, either way", () => {
    expect(isThrown(81, 0)).toBe(true);
    expect(isThrown(-81, 0)).toBe(true);
    expect(isThrown(60, 0)).toBe(false);
  });

  it("goes on a quick flick the way it is moving", () => {
    expect(isThrown(30, 0.9)).toBe(true);
    expect(isThrown(-30, -0.9)).toBe(true);
  });

  it("stays when the flick is back towards the stack, or barely moved", () => {
    expect(isThrown(30, -0.9)).toBe(false);
    expect(isThrown(8, 2)).toBe(false);
  });

  it("leans with the hand, but never far", () => {
    expect(lean(0, 0)).toBe(0);
    expect(lean(40, 0.5)).toBeGreaterThan(0);
    expect(lean(-40, -0.5)).toBeLessThan(0);
    expect(lean(400, 9)).toBe(16);
    expect(lean(-400, -9)).toBe(-16);
  });
});
