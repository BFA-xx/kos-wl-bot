"use client";

import { useEffect, useRef, useState } from "react";

/** True once `value` goes from false to true while the page is open. */
export function useJustTurned(value: boolean | undefined): boolean {
  const before = useRef<boolean | undefined>(undefined);
  const [turned, setTurned] = useState(false);
  useEffect(() => {
    if (value === undefined) return;
    if (before.current === false && value) setTurned(true);
    if (!value) setTurned(false);
    before.current = value;
  }, [value]);
  return turned;
}
