"use client";

import { useRef, type CSSProperties } from "react";
import { useSlidingMark } from "./live/useSlidingMark";

/**
 * A row of choices with one pill that glides to the chosen one. The pill is a
 * window onto a second copy of the row in the chosen colours, so each word
 * changes colour exactly where the pill passes over it.
 */
export function Segmented<T extends string>({
  options,
  value,
  onChange,
}: {
  options: { key: T; label: string }[];
  value: T;
  onChange: (key: T) => void;
}) {
  const { row, mark } = useSlidingMark<HTMLDivElement>(value);
  const last = useRef(0);
  const way = mark && mark.left < last.current ? "left" : "right";
  if (mark) last.current = mark.left;
  return (
    <div className="kos-segs inline-flex max-w-full overflow-x-auto rounded-xl border border-kos-border bg-kos-card p-1">
      <div ref={row} className="relative flex">
        {options.map((option) => {
          const chosen = value === option.key;
          return (
            <button
              key={option.key}
              type="button"
              aria-pressed={chosen}
              data-current={chosen || undefined}
              onClick={() => onChange(option.key)}
              className={`kos-seg kos-focus ${chosen && !mark ? "kos-seg-active" : ""}`}
            >
              {option.label}
            </button>
          );
        })}
        {mark ? (
          <span
            aria-hidden
            data-way={way}
            className="kos-glide pointer-events-none absolute inset-0 flex bg-kos-primary text-kos-on"
            style={
              {
                "--from": `${mark.left}px`,
                "--to": `${mark.left + mark.width}px`,
              } as CSSProperties
            }
          >
            {options.map((option) => (
              <span key={option.key} className="kos-seg !text-kos-on">
                {option.label}
              </span>
            ))}
          </span>
        ) : null}
      </div>
    </div>
  );
}
