"use client";

import { useState, type ReactNode } from "react";
import { IconBack, IconShare } from "@/components/icons";
import { ShareSheet } from "@/components/live/ShareSheet";
import {
  calendarImageSize,
  drawCalendarImage,
  shareableItems,
} from "@/lib/calendar-image";
import {
  calendarBars,
  CALENDAR_DAYS,
  dayKey,
  dayStart,
  rangeTitle,
} from "@/lib/team-calendar";
import { CalendarGrid } from "./CalendarGrid";
import { PhoneCalendar } from "./PhoneCalendar";
import { useCalendar } from "./useCalendar";
import { useRoom } from "./useRoom";
import { useSideways } from "./useSideways";

/** Any lower and the bars can't be read, so then the page may scroll. */
const LEAST = 240;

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

/** Weeks of raffles that always fit the window they are looked at in. */
export function Calendar(props: CalendarProps) {
  const calendar = useCalendar(props.source);
  if (calendar.now === null || calendar.from === null) return null;
  return (
    <Weeks
      {...props}
      calendar={{ ...calendar, now: calendar.now, from: calendar.from }}
    />
  );
}

function Weeks({
  base,
  name,
  slug,
  shareNote,
  children,
  calendar,
}: CalendarProps & {
  calendar: ReturnType<typeof useCalendar> & { now: number; from: number };
}) {
  const { now, from, items, ready, failed, away } = calendar;
  const { ref, room } = useRoom<HTMLDivElement>(LEAST);
  const [way, setWay] = useState<"back" | "on" | null>(null);
  const [sharing, setSharing] = useState(false);
  const today = dayStart(now);
  const phone = room !== null && room.width < 600;
  // Under this, fourteen columns are too narrow to read.
  const days = room && !phone && room.width < 840 ? 7 : CALENDAR_DAYS;

  function step(by: 1 | -1 | 0) {
    setWay(by === 0 ? (from > now ? "back" : "on") : by > 0 ? "on" : "back");
    calendar.step(by);
  }
  const sideways = useSideways<HTMLDivElement>(step);
  const loaded =
    ready(from) && ready(dayStart(from, days - 1)) && room !== null;
  const rows = calendarBars(shareableItems(items), from, days).reduce(
    (most, bar) => Math.max(most, bar.row + 1),
    0,
  );
  const button =
    "kos-focus flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-kos-border transition-colors hover:bg-white/[0.06]";

  return (
    <>
      <header className="flex flex-wrap items-center gap-x-3 gap-y-3">
        <h1 className="min-w-0 flex-1 basis-40 text-[26px] font-semibold tracking-[-0.04em] sm:text-4xl">
          <span className="sm:hidden">
            {rangeTitle(from, now, days, "short")}
          </span>
          <span className="max-sm:hidden">{rangeTitle(from, now, days)}</span>
        </h1>
        <div className="flex items-center gap-2 sm:gap-3">
          {away ? (
            <button
              type="button"
              className="kos-btn kos-focus min-h-11 max-sm:px-3"
              onClick={() => step(0)}
            >
              This week
            </button>
          ) : null}
          <button
            type="button"
            aria-label="One week earlier"
            className={button}
            onClick={() => step(-1)}
          >
            <IconBack width={20} height={20} />
          </button>
          <button
            type="button"
            aria-label="One week later"
            className={button}
            onClick={() => step(1)}
          >
            <IconBack width={20} height={20} className="rotate-180" />
          </button>
        </div>
        <div className="flex items-center gap-2 max-sm:w-full sm:gap-3 max-sm:[&>*]:flex-1">
          <button
            type="button"
            disabled={!loaded}
            aria-haspopup="dialog"
            className="kos-btn kos-focus min-h-11"
            onClick={() => setSharing(true)}
          >
            <IconShare width={18} height={18} strokeWidth={2} /> Share
          </button>
          {children}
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
              items={items}
              ready={ready}
              from={from}
              today={today}
              now={now}
              base={base}
              way={way}
            />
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
        share={
          sharing
            ? {
                title: "Share the calendar",
                note: shareNote,
                alt: `${name} raffles, ${rangeTitle(from, now, days)}`,
                file: `${slug}-raffles-${dayKey(from)}`,
                shape: 1600 / calendarImageSize(rows).height,
                draw: () => drawCalendarImage({ name, items, from, days, now }),
                link: `${window.location.origin}/c/${slug}/calendar${away ? `?week=${dayKey(from)}` : ""}`,
              }
            : null
        }
      />
    </>
  );
}
