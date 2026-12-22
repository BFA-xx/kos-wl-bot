"use client";

import {
  useEffect,
  useRef,
  useState,
  type KeyboardEvent,
  type MouseEvent,
  type PointerEvent,
  type ReactNode,
} from "react";

/** How long to hold, in milliseconds. */
export const HOLD_MS = 850;

/**
 * For things that can't be taken back. The button fills while it is held and
 * acts when it is full; letting go early does nothing. Enter and Space can be
 * held the same way. A screen reader can only press, so it asks twice.
 */
export function HoldButton({
  onConfirm,
  children,
  busy = false,
  busyLabel = "Working…",
  disabled = false,
  danger = false,
  className = "",
  autoFocus,
}: {
  onConfirm: () => void;
  /** Say what holding does: "Hold to delete". */
  children: ReactNode;
  busy?: boolean;
  busyLabel?: string;
  disabled?: boolean;
  danger?: boolean;
  className?: string;
  autoFocus?: boolean;
}) {
  const [holding, setHolding] = useState(false);
  const [hint, setHint] = useState<"hold" | "again" | null>(null);
  const timer = useRef<number>();
  const clear = useRef<number>();
  const act = useRef(onConfirm);
  act.current = onConfirm;

  useEffect(
    () => () => {
      window.clearTimeout(timer.current);
      window.clearTimeout(clear.current);
    },
    [],
  );

  function say(next: "hold" | "again", ms: number) {
    setHint(next);
    window.clearTimeout(clear.current);
    clear.current = window.setTimeout(() => setHint(null), ms);
  }
  function start() {
    if (disabled || busy) return;
    window.clearTimeout(timer.current);
    setHint(null);
    setHolding(true);
    timer.current = window.setTimeout(() => {
      timer.current = undefined;
      setHolding(false);
      navigator.vibrate?.(18);
      act.current();
    }, HOLD_MS);
  }
  function stop() {
    if (timer.current === undefined) return;
    window.clearTimeout(timer.current);
    timer.current = undefined;
    setHolding(false);
    say("hold", 1800);
  }
  const isPress = (event: KeyboardEvent) =>
    event.key === "Enter" || event.key === " ";

  const label = busy
    ? busyLabel
    : hint === "again"
      ? "Press again to confirm"
      : hint === "hold"
        ? "Keep holding"
        : children;

  return (
    <>
      <button
        type="button"
        autoFocus={autoFocus}
        disabled={disabled || busy}
        aria-busy={busy || undefined}
        data-hold={holding ? "on" : hint === "hold" ? "short" : undefined}
        onPointerDown={(event: PointerEvent<HTMLButtonElement>) => {
          if (event.button === 0) start();
        }}
        onPointerUp={stop}
        onPointerLeave={stop}
        onPointerCancel={stop}
        onContextMenu={(event) => event.preventDefault()}
        onKeyDown={(event) => {
          if (!isPress(event)) return;
          event.preventDefault();
          if (!event.repeat) start();
        }}
        onKeyUp={(event) => {
          if (!isPress(event)) return;
          event.preventDefault();
          stop();
        }}
        onBlur={stop}
        onClick={(event: MouseEvent) => {
          // A press with no pointer or key behind it comes from a screen reader.
          if (event.detail !== 0) return;
          if (hint === "again") {
            setHint(null);
            act.current();
          } else say("again", 6000);
        }}
        className={`kos-hold ${danger ? "kos-hold-danger" : ""} ${className}`}
      >
        <span className="kos-hold-label">{label}</span>
        <span aria-hidden className="kos-hold-fill">
          {label}
        </span>
      </button>
      {/* Beside the button, or it would be read as part of its name too. */}
      <span aria-live="polite" className="sr-only">
        {hint === "again" ? "Press again to confirm" : ""}
      </span>
    </>
  );
}
