"use client";

import type { ReactNode } from "react";
import { useThrow } from "./useThrow";

/**
 * A stack of cards. The top one can be thrown aside, and the next takes its
 * place. Give it a height, `--peek` for how far the cards behind stick out,
 * and room for them on the right.
 */
export function CardStack<T>({
  items,
  keyOf,
  index,
  onIndex,
  children,
  className = "",
}: {
  items: T[];
  keyOf: (item: T) => string | number;
  index: number;
  onIndex: (index: number) => void;
  children: (item: T, top: boolean) => ReactNode;
  className?: string;
}) {
  const count = items.length;
  // Thrown left, the card makes way for the next one.
  const { card, area } = useThrow({
    enabled: count > 1,
    onThrow: (direction) => onIndex((index - direction + count) % count),
  });
  return (
    <div
      {...area}
      className={`relative touch-pan-y select-none ${count > 1 ? "cursor-grab active:cursor-grabbing" : ""} ${className}`}
    >
      {items.map((item, place) => {
        const depth = (place - index + count) % count;
        const top = depth === 0;
        // The last one has just been thrown off to the left.
        const thrown = !top && count > 3 && depth === count - 1;
        const back = Math.min(depth, 2);
        return (
          <div
            key={keyOf(item)}
            ref={top ? card : undefined}
            aria-hidden={!top}
            className={`absolute inset-0 origin-bottom transition-[transform,opacity] duration-500 ease-[cubic-bezier(0.2,0.85,0.2,1)] ${top ? "" : "pointer-events-none"}`}
            style={{
              zIndex: thrown ? count + 1 : count - depth,
              opacity: thrown || depth > 2 ? 0 : 1,
              transform: top
                ? undefined
                : thrown
                  ? "translateX(-70%) rotate(-9deg)"
                  : `translateX(calc(var(--peek) * ${back})) scale(${1 - back * 0.07}) rotate(${back * 1.4}deg)`,
            }}
          >
            {children(item, top)}
          </div>
        );
      })}
    </div>
  );
}
