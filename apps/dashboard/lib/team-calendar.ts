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
export function calendarDays(from: number): number[] {
  return Array.from({ length: CALENDAR_DAYS }, (_, i) => dayStart(from, i));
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
): CalendarBar[] {
  const days = calendarDays(from);
  const end = dayStart(from, CALENDAR_DAYS);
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

/** "21 December to 3 January". The year shows once neither end is in this one. */
export function rangeTitle(from: number, now: number): string {
  const last = dayStart(from, CALENDAR_DAYS - 1);
  const thisYear = new Date(now).getFullYear();
  const far = [from, last].every(
    (time) => new Date(time).getFullYear() !== thisYear,
  );
  const text = (time: number, year: boolean) =>
    new Date(time).toLocaleDateString("en-GB", {
      day: "numeric",
      month: "long",
      ...(year ? { year: "numeric" } : {}),
    });
  return `${text(from, false)} to ${text(last, far)}`;
}
