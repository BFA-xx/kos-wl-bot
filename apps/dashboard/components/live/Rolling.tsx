"use client";

import { useEffect, useState } from "react";

const DIGITS = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9];

/**
 * A number that moves when it changes. Counts spin up to their value; a clock
 * slides in only the digits that changed. Screen readers get the plain text.
 */
export function Rolling({
  value,
  clock = false,
}: {
  value: string | number;
  clock?: boolean;
}) {
  const text =
    typeof value === "number" ? value.toLocaleString("en-US") : value;
  const [settled, setSettled] = useState(clock);
  useEffect(() => {
    const frame = requestAnimationFrame(() => setSettled(true));
    return () => cancelAnimationFrame(frame);
  }, []);
  const characters = [...text];
  return (
    <span className="relative inline-block whitespace-nowrap">
      <span className="sr-only">{text}</span>
      <span aria-hidden className="select-none">
        {characters.map((character, index) => {
          // Counted from the right, so 99 to 100 keeps its places.
          const place = characters.length - index;
          if (!/\d/u.test(character))
            return <span key={`${place}${character}`}>{character}</span>;
          return (
            <span key={place} className="kos-digit">
              <span className="invisible">{character}</span>
              {clock ? (
                <span key={character} className="kos-digit-in">
                  {character}
                </span>
              ) : (
                <span
                  className="kos-digit-reel"
                  style={{
                    transform: `translateY(-${(settled ? Number(character) : 0) * 10}%)`,
                  }}
                >
                  {DIGITS.map((digit) => (
                    <span key={digit} className="block">
                      {digit}
                    </span>
                  ))}
                </span>
              )}
            </span>
          );
        })}
      </span>
    </span>
  );
}
