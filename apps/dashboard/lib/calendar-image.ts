import { PUBLIC_RAFFLE_HOST } from "./raffle-share";
import {
  cutPath,
  drawCover,
  drawGround,
  drawLogo,
  fitFontSize,
  loadPicture,
  startSheet,
  wrapText,
} from "./share-image";
import {
  calendarBars,
  calendarDays,
  dayStart,
  rangeTitle,
  type CalendarItem,
} from "./team-calendar";

export const WIDTH = 1600;
export const EDGE = 64;
const TOP = 312;
export const FOOT = 104;

/** What others may see: raffles that are out. Raids and drafts stay inside. */
export function shareableItems(items: CalendarItem[]): CalendarItem[] {
  return items.filter(
    (item) => item.kind === "raffle" && item.status !== "DRAFT",
  );
}

/**
 * The line under a name, the full one first and a shorter one for bars it
 * doesn't fit in. A picture is looked at later and elsewhere, so it carries
 * dates, never "today".
 */
export function pictureNotes(item: CalendarItem, now: number): string[] {
  const over =
    item.status === "ENDED" ||
    (item.endAt !== null && Date.parse(item.endAt) <= now);
  const opens = !over && Date.parse(item.startAt) > now;
  const value = opens ? item.startAt : item.endAt;
  if (!value) return [];
  const date = new Date(value);
  const day = date.toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
  });
  const time = date.toLocaleTimeString("en-GB", {
    hour: "2-digit",
    minute: "2-digit",
  });
  const short = `${opens ? "Opens" : over ? "Closed" : "Closes"} ${day}`;
  return [`${short}, ${time}`, short];
}

/** Tall enough for every row to be read, and never flatter than 16 by 9. */
export function calendarImageSize(rows: number): {
  height: number;
  row: number;
} {
  const room = 900 - TOP - FOOT;
  const row = Math.max(72, Math.min(112, Math.floor(room / Math.max(1, rows))));
  return { row, height: Math.max(900, TOP + rows * row + FOOT) };
}

/** The weeks on screen as a picture, in the colours of the theme. */
export async function drawCalendarImage(input: {
  name: string;
  items: CalendarItem[];
  from: number;
  days: number;
  now: number;
}): Promise<Blob | null> {
  const { from, days, now } = input;
  const bars = calendarBars(shareableItems(input.items), from, days);
  const rows = bars.reduce((most, bar) => Math.max(most, bar.row + 1), 0);
  const { row, height } = calendarImageSize(rows);
  const [sheet, pictures] = await Promise.all([
    startSheet(WIDTH, height),
    Promise.all(
      bars.map((bar) =>
        bar.to - bar.from > 2 ? loadPicture(bar.item.bannerUrl) : null,
      ),
    ),
  ]);
  if (!sheet) return null;
  const { ctx, color, font, text } = sheet;
  const wide = WIDTH - EDGE * 2;
  drawGround(sheet, WIDTH, height);

  drawHead(sheet, `${input.name} raffles`, rangeTitle(from, now, days));

  const column = wide / days;
  const bottom = height - FOOT;
  calendarDays(from, days).forEach((day, index) => {
    const x = EDGE + index * column;
    const current = day === dayStart(now);
    if (current) {
      ctx.fillStyle = color("--kos-fg", 0.08);
      ctx.fillRect(x, TOP, column, bottom - TOP);
    }
    ctx.fillStyle = color("--kos-border");
    ctx.fillRect(x, TOP, 1.5, bottom - TOP);
    ctx.textAlign = "center";
    ctx.fillStyle = color(current ? "--kos-hot" : "--kos-muted");
    ctx.font = font(23, 500);
    const date = new Date(day);
    ctx.fillText(
      date.toLocaleDateString("en-GB", { weekday: "short" }),
      x + column / 2,
      TOP - 56,
    );
    ctx.fillStyle = color(current ? "--kos-hot" : "--kos-fg");
    ctx.font = font(36);
    ctx.fillText(String(date.getDate()), x + column / 2, TOP - 16);
  });
  ctx.textAlign = "left";

  bars.forEach(({ item, from: left, to, row: line }, index) => {
    const x = EDGE + left * column + 4;
    const y = TOP + line * row + 5;
    const w = (to - left) * column - 8;
    const h = row - 10;
    const over =
      item.status === "ENDED" ||
      (item.endAt !== null && Date.parse(item.endAt) <= now);
    ctx.save();
    cutPath(ctx, x, y, w, h, 18, false);
    ctx.clip();
    ctx.fillStyle = color(over ? "--kos-border" : "--kos-primary");
    ctx.fillRect(x, y, w, h);
    const picture = pictures[index];
    if (picture) drawCover(ctx, picture, x, y, h, h);
    const inset = picture ? h + 16 : 14;
    const room = w - inset - 12;
    ctx.fillStyle = color(over ? "--kos-fg" : "--kos-on");
    ctx.font = font(to - left === 1 ? 19 : 27);
    if (to - left === 1) {
      // One day is too narrow for a date as well, so the name takes it all.
      const lines = wrapText(
        (part) => ctx.measureText(part).width,
        item.name,
        w - 16,
        h >= 80 ? 3 : 2,
      );
      lines.forEach((line, at) =>
        ctx.fillText(
          line,
          x + 9,
          y + h / 2 + 7 + (at - (lines.length - 1) / 2) * 23,
        ),
      );
    } else {
      // Shrink a little before cutting letters off.
      ctx.font = font(
        fitFontSize(() => ctx.measureText(item.name).width, room, 27, 22),
      );
      text(item.name, x + inset, y + h / 2 - 4, room);
      ctx.font = font(21, 400);
      const notes = pictureNotes(item, now);
      const fits = notes.find((note) => ctx.measureText(note).width <= room);
      text(fits ?? notes.at(-1) ?? "", x + inset, y + h / 2 + 25, room);
    }
    ctx.restore();
  });
  if (bars.length === 0) {
    ctx.textAlign = "center";
    ctx.fillStyle = color("--kos-muted");
    ctx.font = font(34, 500);
    ctx.fillText(
      "No raffles in these weeks.",
      WIDTH / 2,
      (TOP + bottom) / 2 + 10,
    );
    ctx.textAlign = "left";
  }

  drawFoot(sheet, height, from);
  return sheet.done();
}

type Sheet = NonNullable<Awaited<ReturnType<typeof startSheet>>>;

/** Whose raffles, and when, over the calendar. */
export function drawHead(sheet: Sheet, whose: string, title: string) {
  const { ctx, color, font, text } = sheet;
  const wide = WIDTH - EDGE * 2;
  ctx.fillStyle = color("--kos-fg");
  drawLogo(ctx, WIDTH - EDGE, 104, 210, color("--kos-primary"));
  ctx.textBaseline = "alphabetic";
  ctx.font = font(34, 500);
  ctx.fillStyle = color("--kos-muted");
  text(whose, EDGE, 100, wide - 280);
  ctx.fillStyle = color("--kos-fg");
  ctx.letterSpacing = "-3px";
  const size = fitFontSize(
    (px) => {
      ctx.font = font(px);
      return ctx.measureText(title).width;
    },
    wide,
    84,
    48,
  );
  ctx.font = font(size);
  ctx.fillText(title, EDGE - 3, 186);
  ctx.letterSpacing = "0px";
}

/** The time zone the times are in, and where to find KOS. */
export function drawFoot(sheet: Sheet, height: number, day: number) {
  const { ctx, color, font } = sheet;
  ctx.fillStyle = color("--kos-muted");
  ctx.font = font(24, 500);
  const zone = new Intl.DateTimeFormat("en-GB", { timeZoneName: "short" })
    .formatToParts(new Date(day))
    .find((part) => part.type === "timeZoneName")?.value;
  ctx.fillText(zone ? `Times are in ${zone}` : "", EDGE, height - 44);
  ctx.textAlign = "right";
  ctx.fillText(PUBLIC_RAFFLE_HOST, WIDTH - EDGE, height - 44);
  ctx.textAlign = "left";
}
