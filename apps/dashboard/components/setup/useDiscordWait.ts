"use client";

import { useCallback, useEffect, useRef, useState } from "react";

/**
 * Opens Discord in its own window and waits for `ready` to turn true, so
 * nobody has to come back and press a second button. The window has to open
 * inside the click, or the browser blocks it.
 */
export function useDiscordWait(ready: boolean, onReady: () => void) {
  const [waiting, setWaiting] = useState(false);
  const [slow, setSlow] = useState(false);
  const popup = useRef<Window | null>(null);
  const done = useRef(onReady);
  done.current = onReady;

  const open = useCallback((url: string) => {
    popup.current = window.open(url, "kos-discord", "width=540,height=840");
    setSlow(!popup.current);
    setWaiting(true);
  }, []);
  const stop = useCallback(() => setWaiting(false), []);

  useEffect(() => {
    if (!waiting) return;
    const timer = window.setTimeout(() => setSlow(true), 25_000);
    return () => window.clearTimeout(timer);
  }, [waiting]);

  useEffect(() => {
    if (!waiting || !ready) return;
    setWaiting(false);
    popup.current?.close();
    done.current();
  }, [waiting, ready]);

  /** `slow` means it is worth showing the link again. */
  return { waiting, slow: waiting && slow, open, stop };
}
