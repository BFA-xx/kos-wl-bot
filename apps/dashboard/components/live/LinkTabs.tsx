"use client";

import Link from "next/link";
import { useRef, type CSSProperties } from "react";
import { useSlidingMark } from "./useSlidingMark";

/** The gliding pill of `Segmented`, for choices that are their own address. */
export function LinkTabs({
  tabs,
  current,
  label,
}: {
  tabs: { key: string; label: string; count?: number; href: string }[];
  current: string;
  label: string;
}) {
  const { row, mark } = useSlidingMark<HTMLDivElement>(current);
  const last = useRef(0);
  const way = mark && mark.left < last.current ? "left" : "right";
  if (mark) last.current = mark.left;
  const words = (tab: (typeof tabs)[number]) => (
    <>
      {tab.label}
      {tab.count === undefined ? null : (
        <span className="ml-2 tabular-nums">{tab.count}</span>
      )}
    </>
  );
  return (
    <nav
      aria-label={label}
      className="kos-segs inline-flex max-w-full overflow-x-auto rounded-xl border border-kos-border bg-kos-card p-1"
    >
      <div ref={row} className="relative flex">
        {tabs.map((tab) => {
          const chosen = tab.key === current;
          return (
            <Link
              key={tab.key}
              href={tab.href}
              scroll={false}
              aria-current={chosen ? "page" : undefined}
              data-current={chosen || undefined}
              className={`kos-seg kos-focus inline-flex items-center ${chosen && !mark ? "kos-seg-active" : ""}`}
            >
              {words(tab)}
            </Link>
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
            {tabs.map((tab) => (
              <span
                key={tab.key}
                className="kos-seg inline-flex items-center !text-kos-on"
              >
                {words(tab)}
              </span>
            ))}
          </span>
        ) : null}
      </div>
    </nav>
  );
}
