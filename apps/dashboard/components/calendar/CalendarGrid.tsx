"use client";

import Link from "next/link";
import { useCallback, useRef, useState } from "react";
import { RaffleArt } from "@/components/member/RaffleArt";
import {
  calendarBars,
  calendarDays,
  dayMoments,
  itemNote,
  type CalendarBar,
  type CalendarItem,
} from "@/lib/team-calendar";
import { plural } from "@/lib/format";
import { DayCard } from "./DayCard";
import { DayList } from "./DayList";

/** The dates along the top. */
const HEAD = 64;
/** A row is never thinner than its text, and never fatter than looks right. */
const THIN = 30;
const FAT = 82;

/**
 * The weeks as columns, exactly as tall as the room there is: with more going
 * on at once the rows get thinner instead of the page getting longer.
 */
export function CalendarGrid({
  items,
  ready,
  from,
  days,
  today,
  now,
  base,
  height,
  way,
}: {
  items: CalendarItem[];
  /** Whether that day's items are here yet. */
  ready: (day: number) => boolean;
  from: number;
  days: number;
  today: number;
  now: number;
  base: string;
  height: number;
  /** Which way the last step went. */
  way: "back" | "on" | null;
}) {
  const [opened, setOpened] = useState<number | null>(null);
  const date = useRef<HTMLButtonElement | null>(null);
  const close = useCallback(() => setOpened(null), []);

  const dates = calendarDays(from, days);
  const bars = calendarBars(items, from, days);
  const rows = bars.reduce((most, bar) => Math.max(most, bar.row + 1), 1);
  const room = height - HEAD;
  const row = Math.max(THIN, Math.min(FAT, Math.floor(room / rows)));
  const waiting = dates.map((day) => !ready(day));
  const columns = { gridTemplateColumns: `repeat(${days}, minmax(0, 1fr))` };

  return (
    <div style={{ height }} className="relative">
      <div className="grid" style={{ ...columns, height: HEAD }}>
        {dates.map((day) => {
          const current = day === today;
          const count = dayMoments(items, day).length;
          return (
            <button
              key={day}
              type="button"
              aria-haspopup="dialog"
              aria-expanded={opened === day}
              aria-current={current ? "date" : undefined}
              aria-label={`${new Date(day).toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long" })}, ${plural(count, "thing")} opening or closing`}
              onClick={(event) => {
                date.current = event.currentTarget;
                setOpened((was) => (was === day ? null : day));
              }}
              className={`kos-focus mb-1.5 rounded-xl text-center transition-colors hover:bg-white/[0.08] ${opened === day ? "bg-white/[0.08]" : ""} ${current ? "text-kos-hot" : ""}`}
            >
              <span
                className={`block text-sm ${current ? "" : "text-kos-muted"}`}
              >
                {new Date(day).toLocaleDateString("en-GB", {
                  weekday: "short",
                })}
              </span>
              <span className="block text-[22px] font-semibold leading-tight tracking-[-0.03em]">
                {new Date(day).getDate()}
              </span>
            </button>
          );
        })}
      </div>
      <div
        className={`relative overflow-x-hidden ${row * rows > room ? "overflow-y-auto overscroll-contain" : "overflow-y-hidden"}`}
        style={{ height: room }}
        // Only when it scrolls does the keyboard need a way in.
        tabIndex={row * rows > room ? 0 : undefined}
      >
        <div
          aria-hidden
          className="absolute inset-x-0 top-0 grid"
          style={{ ...columns, height: Math.max(room, row * rows) }}
        >
          {dates.map((day, index) => (
            <span
              key={day}
              className={`border-l border-kos-border ${day === today ? "bg-kos-card" : ""}`}
            >
              {waiting[index]
                ? [0, 1, 2].map((bone) => (
                    <span
                      key={bone}
                      className="block"
                      style={{
                        height: Math.min(FAT, room / 3),
                        padding: "5px 0",
                      }}
                    >
                      <span className="kos-bone block h-full w-full !rounded-none" />
                    </span>
                  ))
                : null}
            </span>
          ))}
        </div>
        <div
          key={from}
          data-way={way ?? undefined}
          className="kos-weeks relative grid"
          style={{
            ...columns,
            gridTemplateRows: `repeat(${rows}, ${row}px)`,
          }}
        >
          {bars.map((bar) => (
            <Bar key={bar.item.id} bar={bar} now={now} base={base} row={row} />
          ))}
        </div>
        {bars.length === 0 && !waiting.includes(true) ? (
          <p className="absolute inset-x-0 top-1/3 text-center text-[17px] text-kos-muted">
            Nothing is planned for{" "}
            {days === 7 ? "this week" : "these two weeks"}.
          </p>
        ) : null}
      </div>
      <DayCard day={opened} from={date} today={today} onClose={close}>
        {(day) => <DayList items={items} day={day} now={now} base={base} />}
      </DayCard>
    </div>
  );
}

function Bar({
  bar: { item, from, to, row },
  now,
  base,
  row: height,
}: {
  bar: CalendarBar;
  now: number;
  base: string;
  row: number;
}) {
  const over =
    item.status === "ENDED" ||
    (item.endAt !== null && Date.parse(item.endAt) <= now);
  // Raffles still to finish carry the solid colour; the rest sit back.
  const solid = item.kind === "raffle" && !over && item.status !== "DRAFT";
  const days = to - from;
  const art = item.bannerUrl && days > 2;
  const gap = height >= 60 ? 5 : height >= 42 ? 3 : 2;
  const inner = height - gap * 2;
  const cut = Math.min(12, Math.round(inner / 4));
  const note = itemNote(item, now);
  return (
    <Link
      href={`${base}${item.path}`}
      title={`${item.name}. ${note}`}
      style={{
        gridColumn: `${from + 1} / ${to + 1}`,
        gridRow: row + 1,
        marginBlock: gap,
        clipPath: `polygon(0 0, calc(100% - ${cut}px) 0, 100% ${cut}px, 100% 100%, 0 100%)`,
      }}
      className={`kos-focus group mx-0.5 flex min-w-0 items-center gap-2.5 overflow-hidden focus-visible:ring-inset ${
        solid ? "bg-kos-primary text-kos-on" : "bg-kos-border text-kos-fg"
      }`}
    >
      {art ? (
        <span
          className="h-full shrink-0"
          style={{ width: Math.min(48, inner) }}
        >
          <RaffleArt
            src={item.bannerUrl}
            name={item.name}
            className="h-full w-full"
          />
        </span>
      ) : null}
      {days === 1 ? (
        // One day is too narrow for a line of text, so the name takes them all.
        <strong
          className={`px-1 text-xs font-semibold leading-tight underline-offset-2 group-hover:underline ${
            inner >= 52
              ? "line-clamp-3 [overflow-wrap:anywhere]"
              : inner >= 34
                ? "line-clamp-2 [overflow-wrap:anywhere]"
                : "truncate"
          }`}
        >
          {item.name}
        </strong>
      ) : inner >= 42 ? (
        <span
          className={`min-w-0 pr-2 text-[13px] leading-snug ${art ? "" : "pl-2.5"}`}
        >
          <strong className="block truncate text-[15px] font-semibold underline-offset-4 group-hover:underline">
            {item.name}
          </strong>
          <span className="block truncate">{note}</span>
        </span>
      ) : (
        <span
          className={`flex min-w-0 items-baseline gap-2 pr-3 text-[13px] ${art ? "" : "pl-2"}`}
        >
          <strong className="min-w-0 truncate font-semibold underline-offset-4 group-hover:underline">
            {item.name}
          </strong>
          {days > 3 ? (
            <span className="min-w-0 shrink-[3] truncate">{note}</span>
          ) : null}
        </span>
      )}
    </Link>
  );
}
