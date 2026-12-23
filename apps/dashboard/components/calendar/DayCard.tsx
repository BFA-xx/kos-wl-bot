"use client";

import {
  useEffect,
  useLayoutEffect,
  useState,
  type CSSProperties,
  type ReactNode,
  type RefObject,
} from "react";
import { createPortal } from "react-dom";
import { usePop } from "@/components/live/usePop";
import { useWindowKeys } from "@/components/live/useWindowKeys";
import { dayName } from "./DayList";

const WIDTH = 360;

/** One day's list, growing out of its date. */
export function DayCard({
  day,
  from,
  today,
  beside = false,
  onClose,
  children,
}: {
  /** Null while closed. */
  day: number | null;
  /** The date it belongs to. */
  from: RefObject<HTMLElement>;
  today: number;
  /** Next to the date, for dates that can be low on the screen. */
  beside?: boolean;
  onClose: () => void;
  children: (day: number) => ReactNode;
}) {
  const open = day !== null;
  // The day it showed stays readable while it leaves.
  const [last, setLast] = useState(day);
  if (day !== null && day !== last) setLast(day);
  const pop = usePop<HTMLDivElement>(open, from);
  const keys = useWindowKeys<HTMLDivElement>(open, onClose);
  const [place, setPlace] = useState<CSSProperties>({});

  useLayoutEffect(() => {
    if (!open || !from.current) return;
    const at = from.current.getBoundingClientRect();
    const inside = (left: number) =>
      Math.max(12, Math.min(left, window.innerWidth - WIDTH - 12));
    if (!beside) {
      const top = at.bottom + 6;
      return setPlace({
        left: inside(at.left + at.width / 2 - WIDTH / 2),
        top,
        maxHeight: Math.max(200, window.innerHeight - top - 16),
      });
    }
    const left = inside(
      at.right + 8 + WIDTH + 12 <= window.innerWidth
        ? at.right + 8
        : at.left - 8 - WIDTH,
    );
    // Low down it grows up from the bottom of its day instead.
    const low = at.top + at.height / 2 > window.innerHeight / 2;
    setPlace(
      low
        ? {
            left,
            bottom: Math.max(12, window.innerHeight - at.bottom),
            maxHeight: Math.min(at.bottom, window.innerHeight - 12) - 12,
          }
        : {
            left,
            top: Math.max(12, at.top),
            maxHeight: window.innerHeight - Math.max(12, at.top) - 12,
          },
    );
  }, [open, day, from, beside]);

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
      style={{ ...place, maxHeight: undefined, width: WIDTH }}
    >
      <div
        ref={keys}
        role="dialog"
        aria-label={dayName(last, today)}
        tabIndex={-1}
        className="overflow-y-auto overscroll-contain rounded-2xl border border-kos-border bg-kos-card px-4 pb-2 pt-4 text-kos-fg outline-none"
        style={{ maxHeight: place.maxHeight }}
      >
        <h2 className="mb-3 text-xl font-semibold tracking-[-0.02em]">
          {dayName(last, today)}
        </h2>
        {children(last)}
      </div>
    </div>,
    document.body,
  );
}
