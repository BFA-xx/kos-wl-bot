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
 * the two blocks that hold the weeks on screen. They reach at least two weeks
 * further back and one further on, so the next step is there before it is
 * asked for.
 */
export function calendarBlocks(from: number): [CalendarBlock, CalendarBlock] {
  // Rounded, because a week in which the clocks change is an hour off.
  const week = Math.round((from - anchor()) / WEEK);
  const first = Math.floor((week - 2) / 4);
  const block = (index: number) => ({
    from: dayStart(anchor(), index * 28),
    to: dayStart(anchor(), (index + 1) * 28),
  });
  return [block(first), block(first + 1)];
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

/** "2026-12-21", in local time, for the address. */
export function dayKey(time: number): string {
  const date = new Date(time);
  const pad = (value: number) => String(value).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

export interface CalendarBar {
  item: CalendarItem;
  /** First day column, from 0, and the column after the last one. */
  from: number;
  to: number;
  row: number;
}

/** Place each item on the grid, in the first row that is free. */
export function calendarBars(
  items: CalendarItem[],
  from: number,
  count = CALENDAR_DAYS,
): CalendarBar[] {
  const days = calendarDays(from, count);
  const end = dayStart(from, count);
  const rows: number[] = [];
  return [...items]
    .sort(
      (a, b) =>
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
      let row = rows.findIndex((busyUntil) => busyUntil <= left);
      if (row === -1) row = rows.length;
      rows[row] = right;
      return [{ item, from: left, to: right, row }];
    });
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
