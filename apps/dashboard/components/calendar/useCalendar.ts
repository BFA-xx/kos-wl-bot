import { useEffect, useMemo, useState } from "react";
import useSWR from "swr";
import { useNow } from "@/components/member/useMemberRaffles";
import {
  CALENDAR_DAYS,
  calendarBlocks,
  dayKey,
  dayStart,
  monthKey,
  monthsAway,
  monthsBetween,
  monthStart,
  monthWeeks,
  weeksAway,
  weekStart,
  type CalendarBlock,
  type CalendarItem,
} from "@/lib/team-calendar";

export type CalendarView = "weeks" | "month";

/** What is on screen: the kind of view, and how many steps from now it is. */
interface Place {
  view: CalendarView;
  away: number;
}

const REMEMBER = "kos-calendar-view";

function remembered(): CalendarView {
  try {
    return localStorage.getItem(REMEMBER) === "month" ? "month" : "weeks";
  } catch {
    return "weeks";
  }
}

/** A shared address opens on what it was shared from. */
function placeFrom(address: string, now: number): Place {
  const query = new URLSearchParams(address);
  if (query.has("month"))
    return { view: "month", away: monthsAway(query.get("month"), now) };
  if (query.has("week"))
    return { view: "weeks", away: weeksAway(query.get("week"), now) };
  const view = query.get("view");
  return {
    view: view === "month" || view === "weeks" ? view : remembered(),
    away: 0,
  };
}

/** Now has no date in it, so a link to it never goes stale. */
export function placeQuery({ view, away }: Place, now: number): string {
  if (away === 0) return `?view=${view}`;
  return view === "month"
    ? `?month=${monthKey(monthStart(now, away))}`
    : `?week=${dayKey(dayStart(weekStart(now), away * 7))}`;
}

/** Throws on a refusal, so a hiccup never replaces weeks already on screen. */
async function load(url: string): Promise<CalendarItem[]> {
  const response = await fetch(url);
  const body = (await response.json().catch(() => null)) as {
    items?: CalendarItem[];
  } | null;
  if (!response.ok || !body?.items) throw new Error("calendar not loaded");
  return body.items;
}

/** The weeks on screen and what is in them, with the next steps ready. */
export function useCalendar(source: string) {
  const now = useNow(60_000);
  const [place, setPlace] = useState<Place | null>(null);
  useEffect(() => {
    setPlace(placeFrom(window.location.search, Date.now()));
  }, []);

  const at = useMemo(() => {
    if (now === null || place === null) return null;
    if (place.view === "weeks")
      return {
        from: dayStart(weekStart(now), place.away * 7),
        days: CALENDAR_DAYS,
        month: null,
      };
    const month = monthStart(now, place.away);
    const { from, weeks } = monthWeeks(month);
    return { from, days: weeks * 7, month };
  }, [now, place]);

  const blocks = !at
    ? []
    : at.month === null
      ? calendarBlocks(at.from)
      : calendarBlocks(at.from, 5, 5);
  const loads = [
    useBlock(source, blocks[0], at),
    useBlock(source, blocks[1], at),
    useBlock(source, blocks[2], at),
    useBlock(source, blocks[3], at),
    useBlock(source, blocks[4], at),
  ];

  const [a, b, c, d, e] = loads.map((block) => block.data);
  const items = useMemo(() => {
    const all = new Map<string, CalendarItem>();
    // Something that runs across two blocks comes back twice.
    for (const block of [a, b, c, d, e])
      for (const item of block ?? []) all.set(item.id, item);
    return [...all.values()];
  }, [a, b, c, d, e]);

  function go(next: Place) {
    if (now === null) return;
    setPlace(next);
    const plain = next.away === 0 && next.view === remembered();
    window.history.replaceState(
      null,
      "",
      window.location.pathname + (plain ? "" : placeQuery(next, now)),
    );
  }

  return {
    now,
    at,
    place,
    items,
    /** Whether everything on that day is here yet. */
    ready: (day: number) =>
      blocks.some(
        (block, index) =>
          day >= block.from && day < block.to && loads[index]!.data,
      ),
    failed: loads.some((block) => block.error),
    step(by: number) {
      if (place) go({ ...place, away: by === 0 ? 0 : place.away + by });
    },
    /** The other view of the same time. */
    show(view: CalendarView) {
      if (now === null || !place || !at || view === place.view) return;
      try {
        localStorage.setItem(REMEMBER, view);
      } catch {
        // Then it opens on the weeks next time.
      }
      if (place.away === 0) return go({ view, away: 0 });
      go({
        view,
        away:
          view === "month"
            ? // The month its first week ends in.
              monthsBetween(now, dayStart(at.from, 6))
            : weeksAway(dayKey(at.month ?? now), now),
      });
    },
  };
}

function useBlock(
  source: string,
  block: CalendarBlock | undefined,
  at: { from: number; days: number } | null,
) {
  const seen =
    block &&
    at &&
    block.from < dayStart(at.from, at.days) &&
    block.to > at.from;
  return useSWR(
    block
      ? `${source}?from=${new Date(block.from).toISOString()}&to=${new Date(block.to).toISOString()}`
      : null,
    load,
    // What is only loaded ahead can wait until it is looked at.
    { refreshInterval: seen ? 60_000 : 0 },
  );
}
