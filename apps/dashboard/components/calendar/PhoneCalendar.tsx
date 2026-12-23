"use client";

import { useState } from "react";
import {
  calendarDays,
  dayMoments,
  type CalendarItem,
} from "@/lib/team-calendar";
import { plural } from "@/lib/format";
import { DayList, dayName } from "./DayList";
import { RowBones } from "@/components/live/Handoff";

/** Two weeks as two rows of dates; the one you tap opens underneath. */
export function PhoneCalendar({
  items,
  ready,
  from,
  today,
  now,
  base,
  way,
}: {
  items: CalendarItem[];
  ready: (day: number) => boolean;
  from: number;
  today: number;
  now: number;
  base: string;
  way: "back" | "on" | null;
}) {
  const days = calendarDays(from);
  const [picked, setPicked] = useState<number | null>(null);
  const chosen =
    picked !== null && days.includes(picked)
      ? picked
      : days.includes(today)
        ? today
        : (days.find((day) => dayMoments(items, day).length > 0) ?? days[0]!);
  return (
    <>
      <div
        key={from}
        data-way={way ?? undefined}
        className="kos-weeks grid grid-cols-7 gap-1"
      >
        {days.slice(0, 7).map((day) => (
          <span
            key={`name-${day}`}
            aria-hidden
            className="pb-1 text-center text-[13px] text-kos-muted"
          >
            {new Date(day).toLocaleDateString("en-GB", { weekday: "short" })}
          </span>
        ))}
        {days.map((day) => {
          const count = dayMoments(items, day).length;
          const on = day === chosen;
          return (
            <button
              key={day}
              type="button"
              aria-pressed={on}
              aria-current={day === today ? "date" : undefined}
              aria-label={`${new Date(day).toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long" })}, ${plural(count, "thing")} opening or closing`}
              onClick={() => setPicked(day)}
              className={`kos-focus flex h-[52px] flex-col items-center justify-center gap-1 rounded-xl transition-colors ${
                on
                  ? "bg-kos-primary text-kos-on"
                  : day === today
                    ? "bg-white/[0.05] text-kos-hot"
                    : "bg-white/[0.05]"
              }`}
            >
              <span className="text-lg font-semibold leading-none tabular-nums tracking-[-0.03em]">
                {new Date(day).getDate()}
              </span>
              <span aria-hidden className="flex h-1.5 gap-0.5">
                {ready(day) ? (
                  Array.from({ length: Math.min(3, count) }, (_, dot) => (
                    <span
                      key={dot}
                      className="h-1.5 w-1.5 rounded-full bg-current"
                    />
                  ))
                ) : (
                  <span className="kos-bone h-1.5 w-4" />
                )}
              </span>
            </button>
          );
        })}
      </div>
      <section aria-live="polite" className="mt-5">
        <h2
          className={`mb-2 text-xl font-semibold tracking-[-0.02em] ${chosen === today ? "text-kos-hot" : ""}`}
        >
          {dayName(chosen, today)}
        </h2>
        {ready(chosen) ? (
          <DayList items={items} day={chosen} now={now} base={base} />
        ) : (
          <div aria-hidden className="kos-outline">
            <RowBones rows={3} art />
          </div>
        )}
      </section>
    </>
  );
}
