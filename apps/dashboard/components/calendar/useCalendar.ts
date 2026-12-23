import { useEffect, useMemo, useState } from "react";
import useSWR from "swr";
import { useNow } from "@/components/member/useMemberRaffles";
import {
  calendarBlocks,
  dayKey,
  dayStart,
  weeksAway,
  weekStart,
  type CalendarBlock,
  type CalendarItem,
} from "@/lib/team-calendar";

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
  const [weeks, setWeeks] = useState<number | null>(null);
  useEffect(() => {
    // A shared address opens on the week it was shared from.
    const query = new URLSearchParams(window.location.search);
    setWeeks(weeksAway(query.get("week"), Date.now()));
  }, []);

  const from =
    now === null || weeks === null ? null : dayStart(weekStart(now), weeks * 7);
  const [first, second] = from === null ? [null, null] : calendarBlocks(from);
  const address = (block: CalendarBlock | null) =>
    block &&
    `${source}?from=${new Date(block.from).toISOString()}&to=${new Date(block.to).toISOString()}`;
  const refresh = { refreshInterval: 60_000 };
  const early = useSWR(address(first), load, refresh);
  const late = useSWR(address(second), load, refresh);

  const items = useMemo(() => {
    const all = new Map<string, CalendarItem>();
    // Something that runs across both blocks comes back twice.
    for (const item of [...(early.data ?? []), ...(late.data ?? [])])
      all.set(item.id, item);
    return [...all.values()];
  }, [early.data, late.data]);

  function step(by: number) {
    if (now === null || weeks === null) return;
    const next = by === 0 ? 0 : weeks + by;
    setWeeks(next);
    const url = new URL(window.location.href);
    if (next === 0) url.searchParams.delete("week");
    else
      url.searchParams.set("week", dayKey(dayStart(weekStart(now), next * 7)));
    window.history.replaceState(null, "", url);
  }

  /** Whether everything on that day is here yet. */
  const ready = (day: number) =>
    Boolean(first && second && (day < second.from ? early.data : late.data));
  return {
    now,
    from,
    away: weeks !== 0,
    items,
    ready,
    failed: Boolean(early.error || late.error),
    step,
  };
}
