"use client";

import {
  useEffect,
  useRef,
  useState,
  type KeyboardEvent,
  type PointerEvent,
} from "react";
import { Rolling } from "@/components/live/Rolling";
import { plural } from "@/lib/format";

export interface TrendPoint {
  value: number;
  from: string;
  to: string;
}

const day = (time: number) =>
  new Date(time).toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
  });

/** "21 Dec", or "19 to 21 Dec" when a bar covers more than a day. */
function stretch(point: TrendPoint): string {
  const from = Date.parse(point.from);
  // The end belongs to the next bar.
  const to = Date.parse(point.to) - 1;
  if (to - from < 86_400_000) return day(to);
  const [first, last] = [day(from), day(to)];
  const [date, month] = first.split(" ");
  return last.endsWith(` ${month}`)
    ? `${date} to ${last}`
    : `${first} to ${last}`;
}

/**
 * Entries and new raffles over the same days, one above the other. Point at,
 * drag over or arrow through the bars and the large numbers read that stretch.
 */
export function TrendBars({
  entries,
  raffles,
  span,
}: {
  entries: TrendPoint[];
  raffles: TrendPoint[];
  /** "last 30 days" */
  span: string;
}) {
  const [at, setAt] = useState<number | null>(null);
  const plot = useRef<HTMLDivElement>(null);
  const [grown, setGrown] = useState(false);
  useEffect(() => {
    const frame = requestAnimationFrame(() => setGrown(true));
    return () => cancelAnimationFrame(frame);
  }, []);
  useEffect(() => setAt(null), [span]);

  const sum = (points: TrendPoint[]) =>
    points.reduce((total, point) => total + point.value, 0);
  const picked = at === null ? null : entries[at];
  const when = picked ? stretch(picked) : span;
  const shownEntries = picked ? picked.value : sum(entries);
  const shownRaffles = at === null ? sum(raffles) : (raffles[at]?.value ?? 0);

  function point(event: PointerEvent) {
    const box = plot.current?.getBoundingClientRect();
    if (!box) return;
    const share = (event.clientX - box.left) / box.width;
    setAt(
      Math.max(
        0,
        Math.min(entries.length - 1, Math.floor(share * entries.length)),
      ),
    );
  }
  function keys(event: KeyboardEvent) {
    const last = entries.length - 1;
    const next = {
      ArrowLeft: at === null ? last : Math.max(0, at - 1),
      ArrowRight: at === null ? 0 : Math.min(last, at + 1),
      Home: 0,
      End: last,
      Escape: null,
    }[event.key];
    if (next === undefined) return;
    event.preventDefault();
    setAt(next);
  }

  const strip = (points: TrendPoint[], fill: string, height: string) => {
    const max = Math.max(1, ...points.map((item) => item.value));
    return (
      <div
        aria-hidden
        className={`flex items-end gap-0.5 sm:gap-1.5 ${height}`}
      >
        {points.map((item, index) => (
          <span
            key={index}
            className={`flex-1 transition-[height,opacity] duration-500 ease-[cubic-bezier(0.2,0.85,0.2,1)] ${item.value ? fill : "bg-kos-border"} ${at === null || at === index ? "" : "opacity-35"}`}
            style={{
              height: `${grown ? (item.value / max) * 100 : 0}%`,
              minHeight: 2,
              clipPath:
                "polygon(0 0, calc(100% - 8px) 0, 100% min(8px, 100%), 100% 100%, 0 100%)",
            }}
          />
        ))}
      </div>
    );
  };

  return (
    <figure className="mb-12">
      <figcaption className="flex flex-wrap items-end gap-x-12 gap-y-3">
        <span>
          <span className="block text-6xl font-semibold leading-none tracking-[-0.05em] tabular-nums sm:text-7xl">
            <Rolling value={shownEntries} />
          </span>
          <span className="mt-2 block text-[15px] text-kos-muted">
            {shownEntries === 1 ? "entry" : "entries"}, {when}
          </span>
        </span>
        <span>
          <span className="block text-3xl font-semibold leading-none tracking-[-0.04em] tabular-nums">
            <Rolling value={shownRaffles} />
          </span>
          <span className="mt-2 block text-[15px] text-kos-muted">
            new {shownRaffles === 1 ? "raffle" : "raffles"}
          </span>
        </span>
      </figcaption>
      <div
        ref={plot}
        role="slider"
        tabIndex={0}
        aria-label="Entries and new raffles over time"
        aria-valuemin={0}
        aria-valuemax={entries.length}
        aria-valuenow={at === null ? 0 : at + 1}
        aria-valuetext={`${when}: ${plural(shownEntries, "entry", "entries")}, ${plural(shownRaffles, "new raffle")}`}
        onKeyDown={keys}
        onBlur={() => setAt(null)}
        onPointerMove={point}
        onPointerDown={point}
        onPointerLeave={(event) => {
          if (event.pointerType === "mouse") setAt(null);
        }}
        className="kos-focus relative mt-7 touch-pan-y select-none rounded-lg"
      >
        {strip(entries, "bg-kos-primary", "h-52 sm:h-64")}
        <div className="mt-1.5 border-t border-kos-border pt-1.5">
          {strip(raffles, "bg-kos-muted", "h-14")}
        </div>
        <div className="mt-2 flex justify-between text-sm text-kos-muted">
          {entries[0] ? <span>{day(Date.parse(entries[0].from))}</span> : null}
          <span className="hidden gap-5 sm:flex">
            <span className="inline-flex items-center gap-2">
              <span className="h-2.5 w-2.5 rounded-sm bg-kos-primary" />
              Entries
            </span>
            <span className="inline-flex items-center gap-2">
              <span className="h-2.5 w-2.5 rounded-sm bg-kos-muted" />
              New raffles
            </span>
          </span>
          <span>Today</span>
        </div>
      </div>
      <details className="mt-3 text-[15px]">
        <summary className="kos-focus inline-flex min-h-11 cursor-pointer items-center rounded-lg font-medium text-kos-muted hover:text-kos-fg">
          See the numbers
        </summary>
        <table className="kos-table mt-1 max-w-md">
          <thead>
            <tr>
              <th className="!pl-0">Days</th>
              <th className="text-right">Entries</th>
              <th className="text-right">New raffles</th>
            </tr>
          </thead>
          <tbody>
            {entries.map((item, index) => (
              <tr key={item.from}>
                <td className="!py-2 !pl-0">{stretch(item)}</td>
                <td className="!py-2 text-right tabular-nums">{item.value}</td>
                <td className="!py-2 text-right tabular-nums">
                  {raffles[index]?.value ?? 0}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </figure>
  );
}
