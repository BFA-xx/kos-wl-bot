"use client";

import { useMemo, useState, type ReactNode } from "react";
import { IconBack, IconShare } from "@/components/icons";
import { ShareSheet, type Shareable } from "@/components/live/ShareSheet";
import { Segmented } from "@/components/Segmented";
import {
  calendarImageSize,
  drawCalendarImage,
  shareableItems,
} from "@/lib/calendar-image";
import { plural } from "@/lib/format";
import { drawMonthImage, monthImageSize } from "@/lib/month-image";
import {
  calendarBars,
  dayKey,
  dayMoments,
  dayStart,
  itemNote,
  monthKey,
  monthTitle,
  rangeTitle,
  type CalendarItem,
} from "@/lib/team-calendar";
import { CalendarGrid } from "./CalendarGrid";
import { DayList } from "./DayList";
import { MonthGrid, type MonthEntry } from "./MonthGrid";
import { PhoneCalendar } from "./PhoneCalendar";
import { placeQuery, useCalendar, type CalendarView } from "./useCalendar";
import { useRoom } from "./useRoom";
import { useSideways } from "./useSideways";

/** Any lower and it can't be read, so then the page may scroll. */
const LEAST = 240;

const VIEWS: { key: CalendarView; label: string }[] = [
  { key: "weeks", label: "Week" },
  { key: "month", label: "Month" },
];

export interface CalendarProps {
  /** Where the items come from. */
  source: string;
  /** What an item's path hangs off: "/kos/" for the team, "/" for everyone. */
  base: string;
  /** The community, for its picture and link. */
  name: string;
  slug: string;
  shareNote: string;
  children?: ReactNode;
}

type Calendar = ReturnType<typeof useCalendar>;
type Loaded = Calendar & {
  [key in "now" | "at" | "place"]: NonNullable<Calendar[key]>;
};

/** Weeks or a month of raffles, always fitted to the window. */
export function Calendar(props: CalendarProps) {
  const calendar = useCalendar(props.source);
  const { now, at, place } = calendar;
  if (now === null || !at || !place) return null;
  return <Dates {...props} calendar={{ ...calendar, now, at, place }} />;
}

function entryOf(item: CalendarItem, now: number, base: string): MonthEntry {
  const over =
    item.status === "ENDED" ||
    (item.endAt !== null && Date.parse(item.endAt) <= now);
  const solid = item.kind === "raffle" && !over && item.status !== "DRAFT";
  return {
    id: item.id,
    name: item.name,
    startAt: item.startAt,
    endAt: item.endAt,
    href: `${base}${item.path}`,
    title: `${item.name}. ${itemNote(item, now)}`,
    look: solid ? "solid" : "soft",
    rank: solid ? 0 : item.kind === "raffle" ? 1 : 2,
  };
}

function Dates({
  base,
  name,
  slug,
  shareNote,
  children,
  calendar,
}: CalendarProps & { calendar: Loaded }) {
  const { now, at, place, items, ready, failed } = calendar;
  const { from, month } = at;
  const { ref, room } = useRoom<HTMLDivElement>(LEAST);
  const [way, setWay] = useState<"back" | "on" | null>(null);
  const [sharing, setSharing] = useState(false);
  const today = dayStart(now);
  const phone = room !== null && room.width < 600;
  // Under this, fourteen columns are too narrow to read.
  const days =
    month === null && room && !phone && room.width < 840 ? 7 : at.days;
  const unit = month === null ? "week" : "month";

  function step(by: 1 | -1 | 0) {
    setWay(
      by === 0 ? (place.away > 0 ? "back" : "on") : by > 0 ? "on" : "back",
    );
    calendar.step(by);
  }
  const sideways = useSideways<HTMLDivElement>(step);
  const loaded =
    ready(from) && ready(dayStart(from, days - 1)) && room !== null;
  // Only this month's: writing out dates for everything loaded is slow.
  const entries = useMemo(() => {
    if (month === null) return [];
    const end = dayStart(from, days);
    return items
      .filter(
        (item) =>
          Date.parse(item.startAt) < end &&
          (item.endAt === null || Date.parse(item.endAt) > from),
      )
      .map((item) => entryOf(item, now, base));
  }, [items, month, from, days, now, base]);

  const count = (day: number) => dayMoments(items, day).length;
  const describe = (day: number) =>
    `${plural(count(day), "thing")} opening or closing`;
  const list = (day: number) => (
    <DayList items={items} day={day} now={now} base={base} />
  );
  const title = (style: "long" | "short") =>
    month === null
      ? rangeTitle(from, now, days, style)
      : monthTitle(month, style);

  function share(): Shareable {
    const same = {
      title: "Share the calendar",
      note: shareNote,
      alt: `${name} raffles, ${title("long")}`,
      link: `${window.location.origin}/c/${slug}/calendar${placeQuery(place, now)}`,
    };
    if (month !== null)
      return {
        ...same,
        file: `${slug}-raffles-${monthKey(month)}`,
        shape: 1600 / monthImageSize(items, month).height,
        draw: () => drawMonthImage({ name, items, month, now }),
      };
    const rows = calendarBars(shareableItems(items), from, days).reduce(
      (most, bar) => Math.max(most, bar.row + 1),
      0,
    );
    return {
      ...same,
      file: `${slug}-raffles-${dayKey(from)}`,
      shape: 1600 / calendarImageSize(rows).height,
      draw: () => drawCalendarImage({ name, items, from, days, now }),
    };
  }

  const button =
    "kos-focus flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-kos-border transition-colors hover:bg-white/[0.06]";
  return (
    <>
      <header className="flex flex-wrap items-center gap-x-3 gap-y-3">
        <h1 className="min-w-0 flex-1 basis-32 text-[26px] font-semibold tracking-[-0.04em] sm:basis-56 sm:text-4xl">
          <span className="sm:hidden">{title("short")}</span>
          <span className="max-sm:hidden">{title("long")}</span>
        </h1>
        <div className="flex items-center gap-2 sm:gap-3">
          {place.away !== 0 ? (
            <button
              type="button"
              className="kos-btn kos-focus min-h-11 max-sm:px-3"
              onClick={() => step(0)}
            >
              This {unit}
            </button>
          ) : null}
          <button
            type="button"
            aria-label={`One ${unit} earlier`}
            className={button}
            onClick={() => step(-1)}
          >
            <IconBack width={20} height={20} />
          </button>
          <button
            type="button"
            aria-label={`One ${unit} later`}
            className={button}
            onClick={() => step(1)}
          >
            <IconBack width={20} height={20} className="rotate-180" />
          </button>
        </div>
        <div className="flex items-center gap-2 max-sm:w-full sm:gap-3">
          <Segmented
            options={VIEWS}
            value={place.view}
            onChange={(view) => {
              setWay(null);
              calendar.show(view);
            }}
          />
          <button
            type="button"
            disabled={!loaded}
            aria-haspopup="dialog"
            aria-label="Share"
            className="kos-btn kos-focus min-h-11 max-sm:px-3"
            onClick={() => setSharing(true)}
          >
            <IconShare width={18} height={18} strokeWidth={2} />
            <span className="max-sm:hidden">Share</span>
          </button>
          <div className="max-sm:flex-1 max-sm:[&>*]:w-full">{children}</div>
        </div>
      </header>

      {failed ? (
        <p role="alert" className="mt-3 text-[15px] text-kos-warn">
          Couldn’t load all of the calendar. Trying again.
        </p>
      ) : null}
      <div
        ref={ref}
        className="mt-5 sm:mt-6"
        style={{ minHeight: phone ? undefined : LEAST }}
      >
        <div ref={sideways.ref} {...sideways.swipe} className="touch-pan-y">
          {room === null ? null : phone ? (
            <PhoneCalendar
              from={from}
              days={days}
              month={month}
              today={today}
              way={way}
              ready={ready}
              count={count}
              describe={describe}
            >
              {list}
            </PhoneCalendar>
          ) : month !== null ? (
            <MonthGrid
              entries={entries}
              from={from}
              weeks={days / 7}
              month={month}
              today={today}
              height={room.height}
              way={way}
              ready={ready}
              describe={describe}
              empty="Nothing is planned for this month."
            >
              {list}
            </MonthGrid>
          ) : (
            <CalendarGrid
              items={items}
              ready={ready}
              from={from}
              days={days}
              today={today}
              now={now}
              base={base}
              height={room.height}
              way={way}
            />
          )}
        </div>
      </div>
      <ShareSheet
        open={sharing}
        onClose={() => setSharing(false)}
        share={sharing ? share() : null}
      />
    </>
  );
}
