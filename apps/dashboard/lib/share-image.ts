import { MAZLI_LOGO_PATHS } from "@/components/MazliLogo";
import { readableUrl } from "./live-paint";

/** Font size at which `text` fits in `max` pixels, within limits. */
export function fitFontSize(
  measure: (size: number) => number,
  max: number,
  largest: number,
  smallest: number,
): number {
  const width = measure(largest);
  if (width <= max) return largest;
  return Math.max(smallest, Math.floor((largest * max) / width));
}

/** The text, or as much of it as fits followed by "…". */
export function fitText(
  measure: (text: string) => number,
  text: string,
  max: number,
): string {
  if (measure(text) <= max) return text;
  const letters = [...text];
  while (letters.length > 1) {
    letters.pop();
    const shorter = `${letters.join("").trimEnd()}…`;
    if (measure(shorter) <= max) return shorter;
  }
  return "";
}

/** Text broken into at most `most` lines; the last one is cut if it must be. */
export function wrapText(
  measure: (text: string) => number,
  text: string,
  max: number,
  most: number,
): string[] {
  const lines: string[] = [];
  let words = text.split(/\s+/u).filter(Boolean);
  while (words.length > 0 && lines.length < most) {
    let count = words.length;
    if (lines.length < most - 1)
      while (count > 1 && measure(words.slice(0, count).join(" ")) > max)
        count--;
    lines.push(fitText(measure, words.slice(0, count).join(" "), max));
    words = words.slice(count);
  }
  return lines;
}

/** A picture, if its host lets a page read it. Otherwise null. */
export function loadPicture(
  src: string | null,
): Promise<HTMLImageElement | null> {
  if (!src) return Promise.resolve(null);
  return new Promise((resolve) => {
    const image = new Image();
    image.crossOrigin = "anonymous";
    const timer = window.setTimeout(() => resolve(null), 6000);
    const done = (result: HTMLImageElement | null) => {
      window.clearTimeout(timer);
      resolve(result);
    };
    image.onload = () => done(image.naturalWidth > 0 ? image : null);
    image.onerror = () => done(null);
    image.src = readableUrl(src);
  });
}

/** Fills a box with a picture, cutting off what sticks out. */
export function drawCover(
  ctx: CanvasRenderingContext2D,
  image: HTMLImageElement,
  x: number,
  y: number,
  w: number,
  h: number,
) {
  const scale = Math.max(w / image.naturalWidth, h / image.naturalHeight);
  const width = image.naturalWidth * scale;
  const height = image.naturalHeight * scale;
  ctx.save();
  ctx.beginPath();
  ctx.rect(x, y, w, h);
  ctx.clip();
  ctx.drawImage(
    image,
    x + (w - width) / 2,
    y + (h - height) / 2,
    width,
    height,
  );
  ctx.restore();
}

/** The KOS shape: a corner gone top right, and bottom left too unless told. */
export function cutPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  cut: number,
  both = true,
) {
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(x + w - cut, y);
  ctx.lineTo(x + w, y + cut);
  ctx.lineTo(x + w, y + h);
  if (both) {
    ctx.lineTo(x + cut, y + h);
    ctx.lineTo(x, y + h - cut);
  } else ctx.lineTo(x, y + h);
  ctx.closePath();
}

/** The wordmark in the current colour, with the winning ticket in `lit`. */
export function drawLogo(
  ctx: CanvasRenderingContext2D,
  right: number,
  bottom: number,
  width: number,
  lit?: string,
) {
  const scale = width / 584;
  ctx.save();
  ctx.translate(right - width, bottom - 123 * scale);
  ctx.scale(scale, scale);
  const ink = ctx.fillStyle;
  MAZLI_LOGO_PATHS.forEach((d, at) => {
    ctx.fillStyle = at === 1 && lit ? lit : ink;
    ctx.fill(new Path2D(d), "evenodd");
  });
  ctx.restore();
}

export interface Sheet {
  ctx: CanvasRenderingContext2D;
  /** A colour of the theme on screen: `color("--kos-fg")`. */
  color: (name: string, alpha?: number) => string;
  font: (size: number, weight?: number) => string;
  /** Text cut to fit, drawn in the current font. */
  text: (text: string, x: number, y: number, max: number) => void;
  done: () => Promise<Blob | null>;
}

/** An empty picture in the colours and font of the page. */
export async function startSheet(
  width: number,
  height: number,
): Promise<Sheet | null> {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;
  const root = getComputedStyle(document.documentElement);
  const color = (name: string, alpha = 1) =>
    `rgb(${root.getPropertyValue(name).trim()} / ${alpha})`;
  const family = getComputedStyle(document.body).fontFamily;
  const font = (size: number, weight = 600) => `${weight} ${size}px ${family}`;
  await Promise.all(
    [600, 500, 400].map((weight) => document.fonts.load(font(90, weight))),
  ).catch(() => []);
  return {
    ctx,
    color,
    font,
    text: (text, x, y, max) =>
      ctx.fillText(
        fitText((part) => ctx.measureText(part).width, text, max),
        x,
        y,
      ),
    done: () => new Promise((resolve) => canvas.toBlob(resolve, "image/png")),
  };
}

/** The page's own background: one colour with two others blended in. */
export function drawGround({ ctx, color }: Sheet, w: number, h: number) {
  ctx.fillStyle = color("--kos-bg");
  ctx.fillRect(0, 0, w, h);
  for (const [name, x, y, size] of [
    ["--kos-blend", 0, 0, w * 0.75],
    ["--kos-spark", w, h * 0.8, w * 0.6],
  ] as const) {
    const glow = ctx.createRadialGradient(x, y, 0, x, y, size);
    glow.addColorStop(0, color(name, 0.95));
    glow.addColorStop(1, color(name, 0));
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, w, h);
  }
}
