"use client";

import { useEffect, useLayoutEffect, useState, type RefObject } from "react";
import { createPortal } from "react-dom";
import { usePop } from "@/components/live/usePop";
import { useWindowKeys } from "@/components/live/useWindowKeys";
import type { CalendarItem } from "@/lib/team-calendar";
import { DayList, dayName } from "./DayList";

const WIDTH = 360;

/** One day's list, growing out of its date at the top of the calendar. */
export function DayCard({
  day,
  from,
  onClose,
  ...rest
}: {
  /** Null while closed. */
  day: number | null;
  /** The date it belongs to. */
  from: RefObject<HTMLElement>;
  onClose: () => void;
  items: CalendarItem[];
  today: number;
  now: number;
  base: string;
}) {
  const open = day !== null;
  // The day it showed stays readable while it leaves.
  const [last, setLast] = useState(day);
  if (day !== null && day !== last) setLast(day);
  const pop = usePop<HTMLDivElement>(open, from);
  const keys = useWindowKeys<HTMLDivElement>(open, onClose);
  const [place, setPlace] = useState({ left: 0, top: 0, height: 0 });

  useLayoutEffect(() => {
    if (!open || !from.current) return;
    const at = from.current.getBoundingClientRect();
    const top = at.bottom + 6;
    setPlace({
      left: Math.max(
        12,
        Math.min(
          at.left + at.width / 2 - WIDTH / 2,
          window.innerWidth - WIDTH - 12,
        ),
      ),
      top,
      height: Math.max(200, window.innerHeight - top - 16),
    });
  }, [open, day, from]);

  useEffect(() => {
    if (!open) return;
    const away = (event: Event) => {
      const target = event.target as Node;
      if (!pop.ref.current?.contains(target) && !from.current?.contains(target))
        onClose();
    };
    document.addEventListener("pointerdown", away);
    window.addEventListener("resize", onClose);
    return () => {
      document.removeEventListener("pointerdown", away);
      window.removeEventListener("resize", onClose);
    };
  }, [open, onClose, from, pop.ref]);

  if (!pop.mounted || last === null) return null;
  return createPortal(
    <div
      ref={pop.ref}
      data-leaving={pop.leaving || undefined}
      className="kos-menu fixed z-[90]"
      style={{ left: place.left, top: place.top, width: WIDTH }}
    >
      <div
        ref={keys}
        role="dialog"
        aria-label={dayName(last, rest.today)}
        tabIndex={-1}
        className="overflow-y-auto overscroll-contain rounded-2xl border border-kos-border bg-kos-card px-4 pb-2 pt-4 text-kos-fg outline-none"
        style={{ maxHeight: place.height || undefined }}
      >
        <h2 className="mb-3 text-xl font-semibold tracking-[-0.02em]">
          {dayName(last, rest.today)}
        </h2>
        <DayList
          items={rest.items}
          day={last}
          now={rest.now}
          base={rest.base}
        />
      </div>
    </div>,
    document.body,
  );
}
