"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";

/**
 * Folds its content out in place and back again. What is inside stays, so a
 * half-filled form survives being closed; while closed nothing in it can be
 * reached. With `focus`, opening it puts the cursor in the first field.
 */
export function Reveal({
  open,
  children,
  className = "",
  focus = false,
  id,
}: {
  open: boolean;
  children: ReactNode;
  className?: string;
  focus?: boolean;
  id?: string;
}) {
  const root = useRef<HTMLDivElement>(null);
  const [settled, setSettled] = useState(open);
  const was = useRef(open);
  useEffect(() => {
    if (open === was.current) return;
    was.current = open;
    if (!open) {
      setSettled(false);
      return;
    }
    if (focus)
      root.current
        ?.querySelector<HTMLElement>("input, select, textarea")
        ?.focus({ preventScroll: true });
    root.current?.scrollIntoView({ block: "nearest", behavior: "smooth" });
    const timer = window.setTimeout(() => setSettled(true), 400);
    return () => window.clearTimeout(timer);
  }, [open, focus]);
  return (
    <div
      ref={root}
      id={id}
      className={`kos-reveal ${className}`}
      data-open={open ? (settled ? "settled" : "") : undefined}
    >
      <div>{children}</div>
    </div>
  );
}
