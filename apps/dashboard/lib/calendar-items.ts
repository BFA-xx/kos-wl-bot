import type { Prisma } from "@prisma/client";
import type { CalendarItem } from "./team-calendar";

const MAX_SPAN = 62 * 86_400_000;

/** The two times a calendar asks for, or null when they make no sense. */
export function calendarRange(
  query: URLSearchParams,
): { from: Date; to: Date } | null {
  const from = new Date(query.get("from") ?? "");
  const to = new Date(query.get("to") ?? "");
  const span = to.getTime() - from.getTime();
  return span > 0 && span <= MAX_SPAN ? { from, to } : null;
}

/** Something ended early stops on the day it really ended. */
export function reallyEnded(row: {
  endAt: Date;
  endedAt: Date | null;
}): string {
  return (
    row.endedAt && row.endedAt < row.endAt ? row.endedAt : row.endAt
  ).toISOString();
}

export const CALENDAR_RAFFLE = {
  id: true,
  projectName: true,
  title: true,
  status: true,
  startAt: true,
  endAt: true,
  endedAt: true,
  bannerUrl: true,
} satisfies Prisma.RaffleSelect;

type CalendarRaffle = Prisma.RaffleGetPayload<{
  select: typeof CALENDAR_RAFFLE;
}>;

export function raffleItem(raffle: CalendarRaffle, path: string): CalendarItem {
  return {
    id: `raffle-${raffle.id}`,
    kind: "raffle",
    name: raffle.projectName,
    detail: raffle.title,
    status: raffle.status,
    startAt: raffle.startAt.toISOString(),
    endAt: reallyEnded(raffle),
    bannerUrl: raffle.bannerUrl,
    path,
  };
}

/** Leaves out what was over before the first moment asked for. */
export function stillOn(item: CalendarItem, from: Date): boolean {
  return !item.endAt || Date.parse(item.endAt) > from.getTime();
}
