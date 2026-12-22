"use client";

import { Children, type ReactNode } from "react";
import { useMore } from "./useMore";

/** A list with lines between its rows that shows a part at a time. */
export function MoreList({
  step = 8,
  children,
  className = "",
}: {
  step?: number;
  children: ReactNode;
  className?: string;
}) {
  const { shown, more } = useMore(Children.toArray(children), step);
  return (
    <>
      <ul
        className={`divide-y divide-kos-border border-t border-kos-border ${className}`}
      >
        {shown}
      </ul>
      {more}
    </>
  );
}
