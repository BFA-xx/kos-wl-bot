import { lowerDay } from "./team-needs";
import { dayAndTime } from "./member-raffles";

export interface CalendarItem {
  id: string;
  kind: "raffle" | "raid" | "campaign";
  name: string;
  /** The raffle's title; empty for raids and campaigns. */
  detail: string;
  status: string;
  startAt: string;
  /** A campaign can run with no end. */
  endAt: string | null;
  bannerUrl: string | null;
  /** Path inside the team, without the leading slug. */
  path: string;
}

export const CALENDAR_DAYS = 14;

/** Local midnight. Dates are moved with setDate so clock changes don't drift. */
export function dayStart(time: number, offset = 0): number {
  const date = new Date(time);
  date.setHours(0, 0, 0, 0);
  date.setDate(date.getDate() + offset);
  return date.getTime();
}

/** The Monday of that week. */
export function weekStart(time: number): number {
  return dayStart(time, -((new Date(time).getDay() + 6) % 7));
}

/** Midnight on the first of that month, or of one that many months away. */
export function monthStart(time: number, offset = 0): number {
  const date = new Date(time);
  return new Date(date.getFullYear(), date.getMonth() + offset, 1).getTime();
}

/** The whole weeks that hold a month: four, five or six of them. */
export function monthWeeks(month: number): { from: number; weeks: number } {
  const from = weekStart(month);
  const end = monthStart(month, 1);
  let weeks = 4;
  while (dayStart(from, weeks * 7) < end) weeks++;
  return { from, weeks };
}

/** "December 2026" */
export function monthTitle(
  month: number,
  style: "long" | "short" = "long",
): string {
  return new Date(month).toLocaleDateString("en-GB", {
    month: style,
    year: "numeric",
  });
}

/** The first moment of each day shown. */
export function calendarDays(from: number, count = CALENDAR_DAYS): number[] {
  return Array.from({ length: count }, (_, i) => dayStart(from, i));
}

export interface CalendarBlock {
  from: number;
  to: number;
}

const WEEK = 7 * 86_400_000;
/** Any Monday will do, as long as it never changes. */
const anchor = () => new Date(2024, 0, 1).getTime();

/**
 * Weeks are fetched four at a time, always cut at the same Mondays. These are
 * the blocks around the weeks on screen, from at least `back` weeks earlier.
 * They reach far enough that the next step is there before it is asked for:
 * two weeks need two blocks, and a month needs five from five weeks back.
 */
export function calendarBlocks(
  from: number,
  back = 2,
  count = 2,
): CalendarBlock[] {
  // Rounded, because a week in which the clocks change is an hour off.
  const week = Math.round((from - anchor()) / WEEK);
  const first = Math.floor((week - back) / 4);
  return Array.from({ length: count }, (_, index) => ({
    from: dayStart(anchor(), (first + index) * 28),
    to: dayStart(anchor(), (first + index + 1) * 28),
  }));
}

/** Weeks between the week of `now` and the one a shared address names. */
export function weeksAway(day: string | null, now: number): number {
  const parts = /^(\d{4})-(\d{2})-(\d{2})$/u.exec(day ?? "");
  if (!parts) return 0;
  const [year, month, date] = parts.slice(1).map(Number);
  const time = new Date(year!, month! - 1, date!).getTime();
  const weeks = Math.round((weekStart(time) - weekStart(now)) / WEEK);
  return Math.abs(weeks) <= 520 ? weeks : 0;
}

/** Months between the month of `now` and the one an address names: "2026-12". */
export function monthsAway(text: string | null, now: number): number {
  const parts = /^(\d{4})-(0[1-9]|1[0-2])$/u.exec(text ?? "");
  if (!parts) return 0;
  const months = monthsBetween(
    now,
    new Date(Number(parts[1]), Number(parts[2]) - 1, 1).getTime(),
  );
  return Math.abs(months) <= 120 ? months : 0;
}

/** "2026-12", in local time, for the address. */
export const monthKey = (time: number) => dayKey(time).slice(0, 7);

export function monthsBetween(from: number, to: number): number {
  const [a, b] = [new Date(from), new Date(to)];
  return (b.getFullYear() - a.getFullYear()) * 12 + b.getMonth() - a.getMonth();
}

/** "2026-12-21", in local time, for the address. */
export function dayKey(time: number): string {
  const date = new Date(time);
  const pad = (value: number) => String(value).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

/** Anything with a name that is on from one time to another. */
export type Span = Pick<CalendarItem, "name" | "startAt" | "endAt">;

export interface CalendarBar<T extends Span = CalendarItem> {
  item: T;
  /** First day column, from 0, and the column after the last one. */
  from: number;
  to: number;
  row: number;
}

/**
 * Place each item on the grid, in the first row that is free. The earliest
 * goes first, unless `rank` says some matter more (a lower number wins).
 */
export function calendarBars<T extends Span>(
  items: T[],
  from: number,
  count = CALENDAR_DAYS,
  rank: (item: T) => number = () => 0,
): CalendarBar<T>[] {
  const days = calendarDays(from, count);
  const end = dayStart(from, count);
  const rows: boolean[][] = [];
  return [...items]
    .sort(
      (a, b) =>
        rank(a) - rank(b) ||
        Date.parse(a.startAt) - Date.parse(b.startAt) ||
        a.name.localeCompare(b.name),
    )
    .flatMap((item) => {
      const starts = Date.parse(item.startAt);
      const ends = item.endAt ? Date.parse(item.endAt) : Infinity;
      if (starts >= end || ends <= from) return [];
      const first = days.filter((day) => day <= starts).length - 1;
      // Ending exactly at midnight belongs to the day before.
      const last = days.filter((day) => day < ends).length - 1;
      const left = Math.max(0, first);
      const right = Math.max(left, last) + 1;
      let row = rows.findIndex(
        (busy) => !busy.slice(left, right).some(Boolean),
      );
      if (row === -1) row = rows.push(Array(count).fill(false)) - 1;
      rows[row]!.fill(true, left, right);
      return [{ item, from: left, to: right, row }];
    });
}

/** What a week shows with room for so many rows, and how many a day hides. */
export function weekThatFits<T extends Span>(
  bars: CalendarBar<T>[],
  rows: number,
): { shown: CalendarBar<T>[]; more: number[] } {
  const hidden = bars.filter((bar) => bar.row >= rows);
  return {
    shown: bars.filter((bar) => bar.row < rows),
    more: Array.from(
      { length: 7 },
      (_, day) =>
        hidden.filter((bar) => bar.from <= day && day < bar.to).length,
    ),
  };
}

/** The line under a bar's name: what happens next. */
export function itemNote(item: CalendarItem, now: number): string {
  if (item.status === "DRAFT")
    return item.kind === "raffle" ? "Being posted" : "Draft, not published";
  const starts = Date.parse(item.startAt);
  const ends = item.endAt ? Date.parse(item.endAt) : null;
  const at = (value: string) => lowerDay(dayAndTime(value, now));
  if (item.status !== "ENDED" && starts > now)
    return `${item.kind === "raffle" ? "Opens" : "Starts"} ${at(item.startAt)}`;
  if (ends === null) return "No end date";
  const over = item.status === "ENDED" || ends <= now;
  const verb =
    item.kind === "raffle" ? ["Closes", "Closed"] : ["Ends", "Ended"];
  return `${verb[over ? 1 : 0]} ${at(item.endAt!)}`;
}

export interface CalendarMoment {
  time: number;
  item: CalendarItem;
  text: string;
}

/** Everything that opens or closes on one day, in order. */
export function dayMoments(
  items: CalendarItem[],
  day: number,
): CalendarMoment[] {
  const next = dayStart(day, 1);
  const on = (time: number) => time >= day && time < next;
  return items
    .flatMap((item) => {
      if (item.status === "DRAFT") return [];
      const raffle = item.kind === "raffle";
      const moments: CalendarMoment[] = [];
      const starts = Date.parse(item.startAt);
      const ends = item.endAt ? Date.parse(item.endAt) : NaN;
      if (on(starts))
        moments.push({
          time: starts,
          item,
          text: `${item.name} ${raffle ? "opens" : "starts"}`,
        });
      if (on(ends))
        moments.push({
          time: ends,
          item,
          text: `${item.name} ${raffle ? "closes and draws" : "ends"}`,
        });
      return moments;
    })
    .sort((a, b) => a.time - b.time);
}

/** What is on all day: open, but neither opening nor closing on it. */
export function dayRunning(items: CalendarItem[], day: number): CalendarItem[] {
  const next = dayStart(day, 1);
  return items
    .filter(
      (item) =>
        item.status !== "DRAFT" &&
        Date.parse(item.startAt) < day &&
        (item.endAt === null || Date.parse(item.endAt) >= next),
    )
    .sort(
      (a, b) =>
        (a.endAt ? Date.parse(a.endAt) : Infinity) -
          (b.endAt ? Date.parse(b.endAt) : Infinity) ||
        a.name.localeCompare(b.name),
    );
}

/** "21 December to 3 January". The year shows once neither end is in this one. */
export function rangeTitle(
  from: number,
  now: number,
  count = CALENDAR_DAYS,
  month: "long" | "short" = "long",
): string {
  const last = dayStart(from, count - 1);
  const thisYear = new Date(now).getFullYear();
  const far = [from, last].every(
    (time) => new Date(time).getFullYear() !== thisYear,
  );
  const text = (time: number, year: boolean) =>
    new Date(time).toLocaleDateString("en-GB", {
      day: "numeric",
      month,
      ...(year ? { year: "numeric" } : {}),
    });
  return `${text(from, false)} to ${text(last, far)}`;
}
