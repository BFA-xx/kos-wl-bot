import {
  drawFoot,
  drawHead,
  EDGE,
  FOOT,
  pictureNotes,
  shareableItems,
  WIDTH,
} from "./calendar-image";
import { cutPath, drawGround, startSheet } from "./share-image";
import {
  calendarBars,
  calendarDays,
  dayStart,
  monthTitle,
  monthWeeks,
  weekThatFits,
  type CalendarBar,
  type CalendarItem,
} from "./team-calendar";

const TOP = 280;
const DATE = 46;
const LINE = 44;
/** More at once than this and the picture gets too long to post. */
const MOST = 8;

interface PictureWeek {
  from: number;
  /** Down from the top of the first week. */
  top: number;
  height: number;
  shown: CalendarBar[];
  more: number[];
}

/** A picture can be as tall as it needs, so its weeks don't share the room. */
export function monthImageSize(
  items: CalendarItem[],
  month: number,
): { height: number; weeks: PictureWeek[] } {
  const { from, weeks: count } = monthWeeks(month);
  const shared = shareableItems(items);
  let top = 0;
  const weeks = Array.from({ length: count }, (_, index): PictureWeek => {
    const start = dayStart(from, index * 7);
    const bars = calendarBars(shared, start, 7);
    const rows = Math.min(
      MOST,
      bars.reduce((most, bar) => Math.max(most, bar.row + 1), 0),
    );
    const height = DATE + Math.max(2, rows) * LINE + 8;
    const week = { from: start, top, height, ...weekThatFits(bars, MOST) };
    top += height;
    return week;
  });
  return { height: Math.max(900, TOP + top + FOOT), weeks };
}

/** The month on screen as a picture, in the colours of the theme. */
export async function drawMonthImage(input: {
  name: string;
  items: CalendarItem[];
  month: number;
  now: number;
}): Promise<Blob | null> {
  const { month, now } = input;
  const { height, weeks } = monthImageSize(input.items, month);
  const sheet = await startSheet(WIDTH, height);
  if (!sheet) return null;
  const { ctx, color, font, text } = sheet;
  drawGround(sheet, WIDTH, height);
  drawHead(sheet, `${input.name} raffles`, monthTitle(month));

  const wide = WIDTH - EDGE * 2;
  const column = wide / 7;
  const line = (x: number, y: number, w: number, h: number) => {
    ctx.fillStyle = color("--kos-border");
    ctx.fillRect(x, y, w, h);
  };
  calendarDays(weeks[0]!.from, 7).forEach((day, index) => {
    ctx.font = font(24, 500);
    ctx.fillStyle = color("--kos-muted");
    ctx.fillText(
      new Date(day).toLocaleDateString("en-GB", { weekday: "short" }),
      EDGE + index * column + 12,
      TOP - 16,
    );
  });

  for (const week of weeks) {
    const y = TOP + week.top;
    line(EDGE, y, wide, 1.5);
    calendarDays(week.from, 7).forEach((day, index) => {
      const x = EDGE + index * column;
      const current = day === dayStart(now);
      const inside = new Date(day).getMonth() === new Date(month).getMonth();
      if (current) {
        ctx.fillStyle = color("--kos-fg", 0.08);
        ctx.fillRect(x, y, column, week.height);
      }
      line(x, y, 1.5, week.height);
      ctx.font = font(27, inside ? 600 : 400);
      ctx.fillStyle = color(
        current ? "--kos-hot" : inside ? "--kos-fg" : "--kos-muted",
      );
      ctx.fillText(String(new Date(day).getDate()), x + 12, y + 33);
      if (week.more[index]) {
        ctx.font = font(21, 500);
        ctx.fillStyle = color("--kos-muted");
        ctx.textAlign = "right";
        ctx.fillText(`${week.more[index]} more`, x + column - 12, y + 32);
        ctx.textAlign = "left";
      }
    });
    for (const { item, from, to, row } of week.shown) {
      const x = EDGE + from * column + 4;
      const top = y + DATE + row * LINE;
      const w = (to - from) * column - 8;
      const h = LINE - 6;
      const over =
        item.status === "ENDED" ||
        (item.endAt !== null && Date.parse(item.endAt) <= now);
      const ends =
        item.endAt !== null &&
        Date.parse(item.endAt) <= dayStart(week.from, to);
      ctx.save();
      // The corner is cut in the week it really ends.
      if (ends) {
        cutPath(ctx, x, top, w, h, 12, false);
        ctx.clip();
      }
      ctx.fillStyle = color(over ? "--kos-border" : "--kos-primary");
      ctx.fillRect(x, top, w, h);
      ctx.fillStyle = color(over ? "--kos-fg" : "--kos-on");
      ctx.font = font(23);
      const named = ctx.measureText(item.name).width;
      text(item.name, x + 12, top + 27, w - 24);
      ctx.font = font(20, 400);
      const note = pictureNotes(item, now).find(
        (one) => named + ctx.measureText(one).width + 44 <= w,
      );
      if (note) ctx.fillText(note, x + 12 + named + 16, top + 27);
      ctx.restore();
    }
  }
  const end = weeks.at(-1)!;
  line(EDGE, TOP + end.top + end.height, wide, 1.5);
  line(WIDTH - EDGE, TOP, 1.5, end.top + end.height);
  drawFoot(sheet, height, month);
  return sheet.done();
}
