"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { IconCheck } from "@/components/icons";
import { copyText } from "@/lib/copy-text";

/** Copies `text` when pressed, and shows a tick in its own place. */
export function CopyText({
  text,
  label,
  className = "",
  children,
}: {
  text: string;
  /** What a screen reader hears: "Copy the address of ada.moon". */
  label: string;
  className?: string;
  children: ReactNode;
}) {
  const [state, setState] = useState<"idle" | "copied" | "failed">("idle");
  const timer = useRef<number>();
  useEffect(() => () => window.clearTimeout(timer.current), []);
  async function copy() {
    setState((await copyText(text)) ? "copied" : "failed");
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setState("idle"), 1600);
  }
  return (
    <button
      type="button"
      onClick={copy}
      aria-label={label}
      title={state === "idle" ? "Copy" : undefined}
      className={`kos-focus relative inline-flex min-w-0 items-center rounded-lg text-left ${className}`}
    >
      <span
        className={`min-w-0 transition-opacity ${state === "idle" ? "" : "opacity-0"}`}
      >
        {children}
      </span>
      {state !== "idle" ? (
        <span className="kos-pop absolute inset-0 inline-flex items-center gap-1.5 font-sans font-medium text-kos-ok">
          {state === "copied" ? (
            <>
              <IconCheck width={16} height={16} strokeWidth={2.5} /> Copied
            </>
          ) : (
            <span className="text-kos-hot">Couldn’t copy</span>
          )}
        </span>
      ) : null}
      <span role="status" className="sr-only">
        {state === "copied" ? "Copied" : ""}
      </span>
    </button>
  );
}
