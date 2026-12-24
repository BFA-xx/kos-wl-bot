import { PUBLIC_RAFFLE_HOST } from "./raffle-share";
import {
  drawGround,
  drawLogo,
  cutPath,
  fitFontSize,
  startSheet,
} from "./share-image";

const WIDTH = 1600;
const HEIGHT = 900;
const EDGE = 64;

export interface StatsPicture {
  /** The community. */
  name: string;
  /** "23 Nov to 23 Dec": a picture is seen later, so never "last 30 days". */
  span: string;
  entries: number;
  /** The smaller numbers beside it, at most three. */
  figures: { label: string; value: number }[];
  bars: { label: string; value: number }[];
  /** The most entered raffles ever, at most three. Leave out hidden counts. */
  top?: { name: string; entries: number }[];
}

/**
 * The dates that so many days up to now cover: "16 Dec to 23 Dec". The counts
 * run from this time of day, so the first date is only partly in them.
 */
export function datesBack(days: number, now: number): string {
  const text = (time: number) =>
    new Date(time).toLocaleDateString("en-GB", {
      day: "numeric",
      month: "short",
    });
  return `${text(now - days * 86_400_000)} to ${text(now)}`;
}

/** Which bars carry their number: all when few, else the tallest and last. */
export function labelledBars(values: number[]): boolean[] {
  if (values.length <= 8) return values.map(() => true);
  const tallest = values.indexOf(Math.max(...values));
  return values.map(
    (value, index) =>
      value > 0 && (index === tallest || index === values.length - 1),
  );
}

/** The numbers as words, for places that take no pictures. */
export function statsText(stats: StatsPicture): string {
  const line = (label: string, value: number) =>
    `${label}: ${value.toLocaleString("en-US")}`;
  return [
    `${stats.name} raffles, ${stats.span}`,
    line("Entries", stats.entries),
    ...stats.figures.map((figure) => line(figure.label, figure.value)),
    ...(stats.top?.length
      ? [
          `Most entered so far: ${stats.top
            .map((raffle) => `${raffle.name} (${raffle.entries})`)
            .join(", ")}`,
        ]
      : []),
  ].join("\n");
}

/** Raffle numbers as a picture, in the colours of the theme. */
export async function drawStatsImage(
  stats: StatsPicture,
): Promise<Blob | null> {
  const sheet = await startSheet(WIDTH, HEIGHT);
  if (!sheet) return null;
  const { ctx, color, font, text } = sheet;
  const wide = WIDTH - EDGE * 2;
  drawGround(sheet, WIDTH, HEIGHT);

  ctx.textBaseline = "alphabetic";
  ctx.fillStyle = color("--kos-fg");
  drawLogo(ctx, WIDTH - EDGE, 104, 210, color("--kos-primary"));
  ctx.font = font(34, 500);
  ctx.fillStyle = color("--kos-muted");
  text(`${stats.name} raffles, ${stats.span}`, EDGE, 100, wide - 280);

  const total = stats.entries.toLocaleString("en-US");
  ctx.fillStyle = color("--kos-fg");
  ctx.letterSpacing = "-10px";
  ctx.font = font(
    fitFontSize(
      (px) => {
        ctx.font = font(px);
        return ctx.measureText(total).width;
      },
      760,
      250,
      120,
    ),
  );
  ctx.fillText(total, EDGE - 10, 330);
  ctx.letterSpacing = "0px";
  ctx.font = font(34, 500);
  ctx.fillStyle = color("--kos-muted");
  ctx.fillText(stats.entries === 1 ? "entry" : "entries", EDGE, 390);

  stats.figures.slice(0, 3).forEach((figure, index) => {
    const x = 900 + index * 220;
    ctx.fillStyle = color("--kos-fg");
    ctx.letterSpacing = "-3px";
    ctx.font = font(84);
    text(figure.value.toLocaleString("en-US"), x, 330, 205);
    ctx.letterSpacing = "0px";
    ctx.fillStyle = color("--kos-muted");
    ctx.font = font(28, 500);
    text(figure.label, x, 384, 205);
  });

  const top = (stats.top ?? []).slice(0, 3);
  const chart = top.length > 0 ? 790 : wide;
  const [ceiling, floor] = [486, 780];
  const most = Math.max(1, ...stats.bars.map((bar) => bar.value));
  const slot = chart / Math.max(1, stats.bars.length);
  const width = Math.min(120, slot - 12);
  const named = labelledBars(stats.bars.map((bar) => bar.value));
  const few = stats.bars.length <= 8;
  stats.bars.forEach((bar, index) => {
    const x = EDGE + index * slot + (few ? (slot - width) / 2 : 0);
    const h = Math.max(4, (bar.value / most) * (floor - ceiling));
    ctx.fillStyle = color(bar.value ? "--kos-primary" : "--kos-border");
    cutPath(ctx, x, floor - h, width, h, Math.min(18, h), false);
    ctx.fill();
    ctx.textAlign = "center";
    if (named[index]) {
      ctx.fillStyle = color("--kos-fg");
      ctx.font = font(27);
      ctx.fillText(
        bar.value.toLocaleString("en-US"),
        x + width / 2,
        floor - h - 14,
      );
    }
    if (few || index === 0 || index === stats.bars.length - 1) {
      ctx.fillStyle = color("--kos-muted");
      ctx.font = font(24, 500);
      ctx.textAlign = few ? "center" : index === 0 ? "left" : "right";
      ctx.fillText(
        bar.label,
        few ? x + width / 2 : index === 0 ? x : x + width,
        floor + 40,
      );
    }
    ctx.textAlign = "left";
  });

  if (top.length > 0) {
    const x = 940;
    ctx.fillStyle = color("--kos-fg");
    ctx.font = font(32);
    ctx.fillText("Most entered so far", x, 500);
    top.forEach((raffle, index) => {
      const y = 528 + index * 84;
      ctx.fillStyle = color("--kos-border");
      ctx.fillRect(x, y, WIDTH - EDGE - x, 2);
      ctx.font = font(34);
      ctx.fillStyle = color("--kos-fg");
      const count = raffle.entries.toLocaleString("en-US");
      ctx.textAlign = "right";
      ctx.fillText(count, WIDTH - EDGE, y + 54);
      const taken = ctx.measureText(count).width;
      ctx.textAlign = "left";
      ctx.font = font(32, 500);
      text(raffle.name, x, y + 54, WIDTH - EDGE - x - taken - 30);
    });
  }

  ctx.fillStyle = color("--kos-muted");
  ctx.font = font(24, 500);
  ctx.textAlign = "right";
  ctx.fillText(PUBLIC_RAFFLE_HOST, WIDTH - EDGE, HEIGHT - 36);
  return sheet.done();
}
