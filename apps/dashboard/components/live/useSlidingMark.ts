"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";

const useBrowserLayoutEffect =
  typeof window === "undefined" ? useEffect : useLayoutEffect;

/**
 * Where to draw one highlight behind the chosen item of a row, so it can slide
 * from the last choice to the next. Mark the chosen item with `data-current`.
 * Null until measured; the item should look chosen on its own until then.
 */
export function useSlidingMark<T extends HTMLElement>(chosen: string) {
  const row = useRef<T>(null);
  const [mark, setMark] = useState<{ left: number; width: number } | null>(
    null,
  );
  useBrowserLayoutEffect(() => {
    const element = row.current;
    if (!element) return;
    const measure = () => {
      const item = element.querySelector<HTMLElement>("[data-current]");
      setMark((last) => {
        if (!item || item.offsetWidth === 0) return null;
        const next = { left: item.offsetLeft, width: item.offsetWidth };
        return last?.left === next.left && last.width === next.width
          ? last
          : next;
      });
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    for (const child of element.children) observer.observe(child);
    return () => observer.disconnect();
  }, [chosen]);
  return { row, mark };
}
