import { describe, expect, it } from "vitest";
import {
  artChip,
  hourColour,
  lchToRgb,
  liveTokens,
  nameColour,
  nameSeed,
  posterFor,
  readArtColour,
  rgbToLch,
  type ArtColour,
} from "./live-colour";

function luminance(rgb: number[]): number {
  const [r, g, b] = rgb.map((value) => {
    const c = value / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!;
}
function contrast(a: number[], b: number[]): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi! + 0.05) / (lo! + 0.05);
}
const numbers = (value: string) => value.match(/\d+/gu)!.map(Number);
const hex = (value: string) =>
  [1, 3, 5].map((i) => parseInt(value.slice(i, i + 2), 16));
const pixels = (...runs: [number, number[]][]) =>
  runs.flatMap(([count, rgb]) =>
    Array.from({ length: count }, () => [...rgb, 255]).flat(),
  );
const near = (a: number, b: number) =>
  Math.min(Math.abs(a - b), 360 - Math.abs(a - b));

// The colours the Live theme keeps from app/globals.css.
const STATES = {
  hot: [255, 162, 122],
  ok: [143, 224, 176],
  warn: [255, 199, 102],
  bad: [255, 152, 150],
  info: [200, 196, 255],
};

function readable(colour: ArtColour): string[] {
  const t = liveTokens(colour);
  const failures: string[] = [];
  const check = (what: string, a: number[], b: number[]) => {
    const ratio = contrast(a, b);
    if (ratio < 4.5) failures.push(`${what}: ${ratio.toFixed(2)}`);
  };
  for (const surface of [
    "bg",
    "panel",
    "card",
    "blend",
    "spark",
    "deep",
  ] as const) {
    const back = numbers(t[`--kos-${surface}`]!);
    for (const text of ["fg", "muted", "silver", "primary"] as const)
      check(`${text} on ${surface}`, numbers(t[`--kos-${text}`]!), back);
    for (const [name, rgb] of Object.entries(STATES))
      check(`${name} on ${surface}`, rgb, back);
  }
  const on = numbers(t["--kos-on"]!);
  check("on primary", on, numbers(t["--kos-primary"]!));
  for (const [name, rgb] of Object.entries(STATES))
    check(`on ${name}`, on, rgb);
  const chip = artChip(colour);
  check("chip", numbers(chip.fill), numbers(chip.ink));
  return failures;
}

describe("live colours", () => {
  it("keeps text readable for every hue and strength", () => {
    const failures: string[] = [];
    for (let base = 0; base < 360; base += 10)
      for (let accent = 0; accent < 360; accent += 30)
        for (const c of [0, 0.05, 0.15, 0.32])
          for (const l of [0.2, 0.6, 0.98])
            failures.push(
              ...readable({
                base: { l, c, h: base },
                accent: { l, c, h: accent },
              }),
            );
    expect(failures).toEqual([]);
  });

  it("stays dark, so it can take over a dark page", () => {
    for (let h = 0; h < 360; h += 5) {
      const bg = numbers(
        liveTokens({
          base: { l: 0.6, c: 0.3, h },
          accent: { l: 0.6, c: 0.3, h },
        })["--kos-bg"]!,
      );
      expect(luminance(bg)).toBeLessThan(0.05);
    }
  });

  it("converts colours there and back", () => {
    for (const rgb of [
      [255, 92, 57],
      [31, 79, 255],
      [12, 107, 79],
      [128, 128, 128],
    ]) {
      const { l, c, h } = rgbToLch(rgb[0]!, rgb[1]!, rgb[2]!);
      lchToRgb(l, c, h).forEach((value, i) =>
        expect(Math.abs(value - rgb[i]!)).toBeLessThanOrEqual(2),
      );
    }
  });

  it("takes the surface from the biggest colour and the accent from the vivid one", () => {
    const read = readArtColour(
      pixels([800, [29, 24, 80]], [200, [255, 128, 102]]),
    );
    expect(near(read.base.h, rgbToLch(29, 24, 80).h)).toBeLessThan(6);
    expect(near(read.accent.h, rgbToLch(255, 128, 102).h)).toBeLessThan(6);
  });

  it("gives a yellow picture yellow buttons, not a muddy page", () => {
    const yellow = readArtColour(
      pixels([900, [255, 203, 61]], [100, [15, 92, 86]]),
    );
    const t = liveTokens(yellow);
    const page = rgbToLch(
      ...(numbers(t["--kos-bg"]!) as [number, number, number]),
    );
    const button = rgbToLch(
      ...(numbers(t["--kos-primary"]!) as [number, number, number]),
    );
    expect(near(page.h, rgbToLch(15, 92, 86).h)).toBeLessThan(12);
    expect(near(button.h, rgbToLch(255, 203, 61).h)).toBeLessThan(12);
    const only = liveTokens(readArtColour(pixels([900, [255, 203, 61]])));
    const under = rgbToLch(
      ...(numbers(only["--kos-bg"]!) as [number, number, number]),
    );
    expect(near(under.h, 158)).toBeLessThan(12);
  });

  it("uses one colour for both when the picture has only one", () => {
    const read = readArtColour(
      pixels([500, [20, 160, 90]], [500, [250, 250, 250]]),
    );
    expect(read.accent).toEqual(read.base);
  });

  it("turns a grey, empty or see-through picture into a grey theme", () => {
    const clear = Array.from({ length: 40 }, () => [255, 0, 0, 0]).flat();
    for (const input of [pixels([50, [90, 90, 90]]), [], clear]) {
      const t = liveTokens(readArtColour(input));
      const [r, g, b] = numbers(t["--kos-primary"]!);
      expect(Math.max(r!, g!, b!) - Math.min(r!, g!, b!)).toBeLessThan(4);
    }
  });
});

describe("drawn art", () => {
  it("gives one project the same art every time", () => {
    expect(nameSeed(" Lantern ")).toBe(nameSeed("lantern"));
    expect(posterFor("Lantern")).toBe(posterFor("lantern"));
    expect(nameColour("Lantern")).toEqual(nameColour("LANTERN"));
  });

  it("keeps the initials readable on every poster", () => {
    const seen = new Set<string>();
    for (let i = 0; i < 400; i += 1) {
      const poster = posterFor(`project ${i}`);
      seen.add(poster.field);
      expect(contrast(hex(poster.ink), hex(poster.field))).toBeGreaterThan(4.5);
    }
    expect(seen.size).toBe(8);
  });

  it("has a colour for every hour", () => {
    for (let hour = 0; hour < 24; hour += 1)
      expect(hourColour(hour).accent.c).toBeGreaterThan(0.05);
  });
});
