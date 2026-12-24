import { describe, expect, it } from "vitest";
import { artFit } from "./art-fit";

/** The raffle page's frame, and the large card on the member home page. */
const frame = { width: 712, height: 237 };
const card = { width: 685, height: 460 };

describe("artFit", () => {
  it("fills the frame with a banner of the usual shape", () => {
    for (const [width, height] of [
      [1500, 500],
      [2586, 872],
      [2454, 862],
    ] as const)
      expect(artFit({ width, height }, frame, 2)).toEqual({ kind: "fills" });
  });

  it("shows a longer banner whole", () => {
    expect(artFit({ width: 2550, height: 638 }, frame, 2)).toEqual({
      kind: "wide",
    });
  });

  it("shows a square picture whole inside the frame", () => {
    expect(artFit({ width: 816, height: 784 }, frame, 2)).toEqual({
      kind: "framed",
      width: 207,
    });
  });

  it("does not stretch a small banner over a large sharp screen", () => {
    expect(artFit({ width: 600, height: 200 }, frame, 2)).toEqual({
      kind: "framed",
      width: 450,
    });
    expect(artFit({ width: 600, height: 200 }, frame, 1)).toEqual({
      kind: "fills",
    });
  });

  it("crops to fill a card only while the picture stays sharp", () => {
    expect(artFit({ width: 1500, height: 500 }, card, 2, true)).toEqual({
      kind: "fills",
    });
    expect(artFit({ width: 1196, height: 306 }, card, 2, true)).toEqual({
      kind: "wide",
    });
    expect(artFit({ width: 570, height: 490 }, card, 2, true)).toEqual({
      kind: "framed",
      width: 428,
    });
  });

  it("keeps a framed picture inside its frame, whatever its shape", () => {
    for (const picture of [
      { width: 200, height: 900 },
      { width: 2000, height: 2000 },
      { width: 48, height: 48 },
    ]) {
      const fit = artFit(picture, frame, 2);
      if (fit.kind !== "framed") throw new Error("expected framed");
      const height = (fit.width * picture.height) / picture.width;
      expect(fit.width).toBeLessThan(frame.width);
      expect(height).toBeLessThan(frame.height);
      expect((fit.width * 2) / picture.width).toBeLessThanOrEqual(1.52);
    }
  });
});
