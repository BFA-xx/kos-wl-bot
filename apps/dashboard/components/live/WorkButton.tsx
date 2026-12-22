"use client";

import {
  forwardRef,
  useEffect,
  useRef,
  useState,
  type ButtonHTMLAttributes,
} from "react";
import { IconCheck } from "@/components/icons";

/**
 * A button that turns into its own progress bar. It fills while `busy`, ends
 * on a tick, and shakes if it `failed`. The size never changes, so nothing
 * around it moves.
 */
export const WorkButton = forwardRef<
  HTMLButtonElement,
  ButtonHTMLAttributes<HTMLButtonElement> & {
    busy: boolean;
    /** Read when `busy` ends. Leave out where it isn't known: then no tick. */
    failed?: boolean;
    busyLabel: string;
  }
>(function WorkButton(
  { busy, failed, busyLabel, children, className = "", ...rest },
  ref,
) {
  const [phase, setPhase] = useState<"idle" | "busy" | "done" | "failed">(
    busy ? "busy" : "idle",
  );
  const was = useRef(busy);
  const outcome = useRef(failed);
  outcome.current = failed;

  useEffect(() => {
    if (busy === was.current) return;
    was.current = busy;
    if (busy) {
      setPhase("busy");
      return;
    }
    if (outcome.current === undefined) {
      setPhase("idle");
      return;
    }
    setPhase(outcome.current ? "failed" : "done");
    const timer = window.setTimeout(
      () => setPhase("idle"),
      outcome.current ? 450 : 900,
    );
    return () => window.clearTimeout(timer);
  }, [busy]);

  const working = phase === "busy" || phase === "done";
  const label =
    phase === "busy" ? (
      busyLabel
    ) : phase === "done" ? (
      <span className="kos-pop inline-flex">
        <IconCheck
          width={24}
          height={24}
          strokeWidth={2.75}
          aria-label="Done"
        />
      </span>
    ) : (
      children
    );
  return (
    <button
      ref={ref}
      type="button"
      {...rest}
      disabled={rest.disabled || busy}
      aria-busy={busy || undefined}
      data-work={phase === "idle" ? undefined : phase}
      className={`kos-work ${className}`}
    >
      <span className="contents">{label}</span>
      {working ? (
        <span aria-hidden className="kos-work-fill">
          {label}
        </span>
      ) : null}
    </button>
  );
});
