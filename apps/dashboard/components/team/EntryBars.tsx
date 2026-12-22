"use client";

import { useEffect, useState } from "react";

/**
 * Entries over time. Every bar carries its own number, so nothing has to be
 * hovered to be read; pointing at one fades the rest. The latest stretch is
 * the only one in the live colour.
 */
export function EntryBars({
  data,
}: {
  data: { label: string; value: number }[];
}) {
  const max = Math.max(1, ...data.map((point) => point.value));
  const [grown, setGrown] = useState(false);
  useEffect(() => {
    const frame = requestAnimationFrame(() => setGrown(true));
    return () => cancelAnimationFrame(frame);
  }, []);
  return (
    <ul className="group/bars flex h-64 items-stretch gap-0.5 sm:h-72 sm:gap-2">
      {data.map((point, index) => {
        const latest = index === data.length - 1;
        return (
          <li
            key={index}
            className="flex min-w-0 flex-1 flex-col items-center text-center transition-opacity duration-200 hover:!opacity-100 group-hover/bars:opacity-40"
          >
            <div className="flex min-h-0 w-full flex-1 flex-col items-center justify-end">
              <span className="mb-1.5 text-[13px] font-medium tabular-nums">
                {point.value.toLocaleString("en-US")}
              </span>
              <span
                aria-hidden
                style={{
                  // Room above the tallest bar for its number.
                  height: `calc((100% - 1.75rem) * ${grown ? point.value / max : 0})`,
                  minHeight: 2,
                  transitionDelay: `${index * 35}ms`,
                  clipPath:
                    "polygon(0 0, calc(100% - 9px) 0, 100% min(9px, 100%), 100% 100%, 0 100%)",
                }}
                className={`w-full max-w-16 transition-[height] duration-700 ease-[cubic-bezier(0.2,0.85,0.2,1)] ${latest ? "bg-kos-hot" : "bg-kos-primary"}`}
              />
            </div>
            {/* Two lines for every label, so all bars stand on one line. */}
            <span className="mt-2 h-9 text-[13px] leading-[18px] text-kos-muted">
              {point.label}
            </span>
          </li>
        );
      })}
    </ul>
  );
}
