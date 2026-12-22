/**
 * The Live theme: a full set of theme colours worked out from a picture. Dark
 * surfaces take the picture's main colour, buttons its brightest one. Lightness
 * is fixed, so text stays readable whatever the picture is
 * (lib/live-colour.test.ts checks every hue).
 */

/** An OKLCH colour: lightness 0 to 1, chroma 0 to about 0.3, hue in degrees. */
export interface Tone {
  l: number;
  c: number;
  h: number;
}
export interface ArtColour {
  base: Tone;
  accent: Tone;
}
export type LiveTokens = Record<`--kos-${string}`, string>;

type Rgb = [number, number, number];

const toLinear = (value: number) =>
  value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
const toGamma = (value: number) =>
  value <= 0.0031308 ? value * 12.92 : 1.055 * value ** (1 / 2.4) - 0.055;

/** sRGB (0 to 255) to OKLCH. */
export function rgbToLch(red: number, green: number, blue: number) {
  const r = toLinear(red / 255);
  const g = toLinear(green / 255);
  const b = toLinear(blue / 255);
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  const a = 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s;
  const bb = 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s;
  return {
    l: 0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
    c: Math.hypot(a, bb),
    h: ((Math.atan2(bb, a) * 180) / Math.PI + 360) % 360,
  };
}

/** OKLCH to sRGB, giving up strength until the screen can show the colour. */
export function lchToRgb(l: number, c: number, h: number): Rgb {
  const angle = (h * Math.PI) / 180;
  for (let chroma = c; ; chroma -= 0.004) {
    const a = Math.max(0, chroma) * Math.cos(angle);
    const b = Math.max(0, chroma) * Math.sin(angle);
    const ll = (l + 0.3963377774 * a + 0.2158037573 * b) ** 3;
    const mm = (l - 0.1055613458 * a - 0.0638541728 * b) ** 3;
    const ss = (l - 0.0894841775 * a - 1.291485548 * b) ** 3;
    const linear = [
      4.0767416621 * ll - 3.3077115913 * mm + 0.2309699292 * ss,
      -1.2684380046 * ll + 2.6097574011 * mm - 0.3413193965 * ss,
      -0.0041960863 * ll - 0.7034186147 * mm + 1.707614701 * ss,
    ];
    if (chroma <= 0 || linear.every((v) => v >= -0.0005 && v <= 1.0005))
      return linear.map((v) =>
        Math.round(toGamma(Math.min(1, Math.max(0, v))) * 255),
      ) as Rgb;
  }
}

const hexTone = (hex: string): Tone => {
  const value = parseInt(hex.slice(1), 16);
  return rgbToLch(value >> 16, (value >> 8) & 255, value & 255);
};

const apart = (a: number, b: number) => {
  const gap = Math.abs(a - b) % 360;
  return gap > 180 ? 360 - gap : gap;
};

const BINS = 36;

/**
 * Reads the two colours that matter from raw RGBA pixels: the one that covers
 * the most, and the most vivid one that differs from it.
 */
export function readArtColour(pixels: ArrayLike<number>): ArtColour {
  const bins = Array.from({ length: BINS }, () => ({
    x: 0,
    y: 0,
    l: 0,
    n: 0,
    v: 0,
  }));
  let seen = 0;
  for (let i = 0; i + 3 < pixels.length; i += 4) {
    if (pixels[i + 3]! < 128) continue;
    seen += 1;
    const { l, c, h } = rgbToLch(pixels[i]!, pixels[i + 1]!, pixels[i + 2]!);
    if (c < 0.03) continue;
    const bin = bins[Math.floor((h / 360) * BINS) % BINS]!;
    const angle = (h * Math.PI) / 180;
    bin.x += c * Math.cos(angle);
    bin.y += c * Math.sin(angle);
    bin.l += l;
    bin.n += 1;
    bin.v += c ** 2.5;
  }
  const tones = bins
    .filter((bin) => bin.n > seen * 0.01)
    .map((bin) => ({
      h: ((Math.atan2(bin.y, bin.x) * 180) / Math.PI + 360) % 360,
      c: Math.hypot(bin.x, bin.y) / bin.n,
      l: bin.l / bin.n,
      area: bin.n * (0.03 + Math.hypot(bin.x, bin.y) / bin.n),
      vivid: bin.v,
    }));
  if (tones.length === 0)
    return { base: { l: 0.5, c: 0, h: 0 }, accent: { l: 0.9, c: 0, h: 0 } };
  const base = tones.reduce((a, b) => (b.area > a.area ? b : a));
  const others = tones.filter(
    (tone) => apart(tone.h, base.h) > 40 && tone.c > 0.07,
  );
  const accent = others.length
    ? others.reduce((a, b) => (b.vivid > a.vivid ? b : a))
    : base;
  return {
    base: { l: base.l, c: base.c, h: base.h },
    accent: { l: accent.l, c: accent.c, h: accent.h },
  };
}

const triplet = (rgb: Rgb) => rgb.join(" ");

/** Yellows turn to mud when they are dark. */
const muddy = (tone: Tone) => tone.c > 0.02 && tone.h > 70 && tone.h < 135;

/**
 * Which colour fills the page and which one the buttons. A yellow or lime
 * picture gives its colour to the buttons and the page takes the other one.
 */
function roles({ base, accent }: ArtColour): ArtColour {
  if (!muddy(base)) return { base, accent };
  if (!muddy(accent)) return { base: accent, accent: base };
  // Nothing but yellow: a deep green under it.
  return { base: { ...base, h: 158 }, accent };
}

/** Every theme variable that follows the artwork. */
export function liveTokens(colour: ArtColour): LiveTokens {
  const { base, accent } = roles(colour);
  // Weak colour in, weak colour out: a grey picture gives a grey page.
  const surface =
    base.c < 0.02 ? base.c : Math.max(0.065, Math.min(0.11, base.c * 0.85));
  // Dark art on an equally dark page loses its edges, so the page lifts.
  const page = colour.base.l < 0.36 && base.c >= 0.02 ? 0.275 : 0.235;
  // The second colour of the background. Yellows turn to mud when dark, and a
  // picture with one colour has no second one, so those move round the wheel.
  const second =
    muddy(accent) || apart(accent.h, base.h) < 25 ? base.h + 42 : accent.h;
  const at = (l: number, c: number, h = base.h) => triplet(lchToRgb(l, c, h));
  return {
    "--kos-bg": at(page, surface),
    "--kos-panel": at(page + 0.03, surface * 1.05),
    "--kos-card": at(page + 0.06, surface * 1.1),
    "--kos-border": at(page + 0.18, surface * 1.2),
    "--kos-fg": at(0.985, Math.min(0.012, surface)),
    "--kos-muted": at(0.84, Math.min(0.045, surface)),
    "--kos-silver": at(0.91, Math.min(0.028, surface)),
    "--kos-primary": at(solidLightness(accent), solidChroma(accent), accent.h),
    "--kos-on": at(0.17, Math.min(0.06, surface)),
    "--kos-blend": at(page + 0.095, surface * 1.75),
    "--kos-spark": at(page + 0.09, surface * 1.5, second),
    "--kos-deep": at(page - 0.075, surface * 0.9, base.h - 18),
  };
}

/** Bright enough to read on a dark page, and otherwise as it is in the art. */
const solidLightness = ({ l, c }: Tone) =>
  c < 0.03 ? 0.93 : Math.max(0.785, Math.min(0.9, l));
const solidChroma = ({ c }: Tone) =>
  c < 0.03 ? 0 : Math.max(0.13, Math.min(0.22, c));

/** A solid colour from the artwork with ink that reads on it, for small labels. */
export function artChip(colour: ArtColour): { fill: string; ink: string } {
  const { accent } = roles(colour);
  const chroma = solidChroma(accent);
  return {
    fill: `rgb(${triplet(lchToRgb(solidLightness(accent), chroma, accent.h))})`,
    ink: `rgb(${triplet(lchToRgb(0.2, Math.min(0.05, chroma), accent.h))})`,
  };
}

/* Drawn art, for projects that have no picture. */

export interface Poster {
  field: string;
  shape: string;
  spark: string;
  ink: string;
}

const POSTERS: Poster[] = [
  { field: "#ff5c39", shape: "#ff8f6b", spark: "#ffe08a", ink: "#2a1150" },
  { field: "#1f4fff", shape: "#4f78ff", spark: "#ffd84a", ink: "#ffffff" },
  { field: "#0b6b4f", shape: "#14875f", spark: "#f7b6d2", ink: "#eafbd0" },
  { field: "#ffcb3d", shape: "#ffb01f", spark: "#0f5c56", ink: "#123b3a" },
  { field: "#c4f042", shape: "#a5d92c", spark: "#ff6f91", ink: "#163321" },
  { field: "#8fd3ff", shape: "#62bdf7", spark: "#ff5a3c", ink: "#0b2f60" },
  { field: "#b3122f", shape: "#d02a45", spark: "#ffb199", ink: "#fff0e3" },
  { field: "#ffb3cf", shape: "#ff8fb8", spark: "#1a5bd6", ink: "#4a0a2c" },
];

/** The same name always gives the same number. */
export function nameSeed(name: string): number {
  let hash = 2166136261;
  for (const char of name.trim().toLowerCase())
    hash = Math.imul(hash ^ char.codePointAt(0)!, 16777619);
  return hash >>> 0;
}

export const posterFor = (name: string): Poster =>
  POSTERS[nameSeed(name) % POSTERS.length]!;

const posterColour = ({ field, spark }: Poster): ArtColour => ({
  base: hexTone(field),
  accent: hexTone(spark),
});

export const nameColour = (name: string): ArtColour =>
  posterColour(posterFor(name));

/** With no artwork on screen, the colours follow the time of day. */
export function hourColour(hour: number): ArtColour {
  if (hour >= 5 && hour < 11) return posterColour(POSTERS[5]!); // sky, coral
  if (hour >= 11 && hour < 17) return posterColour(POSTERS[2]!); // green, pink
  if (hour >= 17 && hour < 21) return posterColour(POSTERS[6]!); // red, peach
  return posterColour(POSTERS[1]!); // blue, yellow
}
