"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";

const useBrowserLayoutEffect =
  typeof window === "undefined" ? useEffect : useLayoutEffect;

/** Where the last press landed; menus and dialogs grow out of it. */
let pressed: { x: number; y: number; at: number } | null = null;
if (typeof window !== "undefined")
  window.addEventListener(
    "pointerdown",
    (event) => {
      pressed = { x: event.clientX, y: event.clientY, at: performance.now() };
    },
    { capture: true, passive: true },
  );

function middle(element: Element) {
  const box = element.getBoundingClientRect();
  return { x: box.left + box.width / 2, y: box.top + box.height / 2 };
}

/**
 * Keeps a menu or dialog on the page while it shrinks back, and makes it grow
 * from what opened it: `from` if given, else the last press, else the focused
 * button. Put `ref` and `data-leaving` on an element with the class `kos-menu`.
 */
export function usePop<T extends HTMLElement>(
  open: boolean,
  from?: { readonly current: Element | null },
) {
  const ref = useRef<T>(null);
  const [mounted, setMounted] = useState(open);
  if (open && !mounted) setMounted(true);

  useEffect(() => {
    if (open || !mounted) return;
    const timer = window.setTimeout(() => setMounted(false), 150);
    return () => window.clearTimeout(timer);
  }, [open, mounted]);

  useBrowserLayoutEffect(() => {
    const element = ref.current;
    if (!open || !element) return;
    const recent = pressed && performance.now() - pressed.at < 700;
    const focused = document.activeElement;
    const start = from?.current
      ? middle(from.current)
      : recent
        ? pressed!
        : focused && focused !== document.body && !element.contains(focused)
          ? middle(focused)
          : null;
    if (!start) return;
    // It is already scaled down, but around its own middle, which stays put.
    const now = middle(element);
    element.style.transformOrigin = `${start.x - now.x + element.offsetWidth / 2}px ${start.y - now.y + element.offsetHeight / 2}px`;
  }, [open, mounted, from]);

  return { ref, mounted, leaving: mounted && !open };
}
