"use client";

import { useEffect, useState, type ReactNode } from "react";

/**
 * The first part of a long list and a button for the next part. Starts over
 * when `about` changes, such as another search.
 */
export function useMore<T>(
  list: T[],
  step: number,
  about = "",
): { shown: T[]; more: ReactNode } {
  const [count, setCount] = useState(step);
  useEffect(() => setCount(step), [about, step]);
  const left = list.length - count;
  return {
    shown: left > 0 ? list.slice(0, count) : list,
    more:
      left > 0 ? (
        <button
          type="button"
          onClick={() => setCount(count + step)}
          className="kos-btn mt-4 min-h-11"
        >
          Show {Math.min(step, left)} more
          <span className="font-normal text-kos-muted">
            {list.length.toLocaleString("en-US")} in all
          </span>
        </button>
      ) : null,
  };
}
