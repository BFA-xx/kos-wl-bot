"use client";

import { useEffect, useState, type ReactNode } from "react";

/**
 * Shows outlines in the shape of what is coming, then dissolves them into the
 * real thing in the same place, so the page never jumps. With the data already
 * there it shows no outlines at all.
 */
export function Handoff({
  ready,
  outline,
  label,
  className = "",
  children,
}: {
  ready: boolean;
  outline: ReactNode;
  /** What a screen reader hears while waiting. */
  label: string;
  className?: string;
  children: ReactNode;
}) {
  const [leaving, setLeaving] = useState(false);
  const [waited, setWaited] = useState(!ready);
  useEffect(() => {
    if (!ready) {
      setWaited(true);
      return;
    }
    if (!waited) return;
    setLeaving(true);
    const timer = window.setTimeout(() => {
      setLeaving(false);
      setWaited(false);
    }, 380);
    return () => window.clearTimeout(timer);
  }, [ready, waited]);

  return (
    <div
      className={`relative ${className}`}
      aria-busy={!ready || undefined}
      data-handoff={!ready ? "waiting" : leaving ? "leaving" : undefined}
    >
      {!ready ? (
        <p role="status" className="sr-only">
          {label}
        </p>
      ) : null}
      {!ready || leaving ? (
        <div
          aria-hidden
          className={`kos-outline ${ready ? "pointer-events-none absolute inset-x-0 top-0" : ""}`}
        >
          {outline}
        </div>
      ) : null}
      {ready ? <div className="kos-handed">{children}</div> : null}
    </div>
  );
}

/** One grey shape of an outline. Give it the size of what it stands for. */
export function Bone({ className = "" }: { className?: string }) {
  return <span className={`kos-bone block ${className}`} />;
}

/** Outlines for a list of rows. */
export function RowBones({
  rows = 4,
  art = false,
}: {
  rows?: number;
  art?: boolean;
}) {
  return (
    <div>
      {Array.from({ length: rows }, (_, index) => (
        <div
          key={index}
          className="flex min-h-16 items-center gap-3.5 border-t border-kos-border/60 py-2.5 first:border-t-0"
        >
          {art ? (
            <Bone className="kos-cut h-12 w-12 shrink-0 [--cut:9px]" />
          ) : null}
          <span className="min-w-0 flex-1">
            <Bone className={`h-4 ${["w-2/5", "w-1/2", "w-1/3"][index % 3]}`} />
            <Bone
              className={`mt-2 h-3 ${["w-1/4", "w-1/5", "w-2/5"][index % 3]}`}
            />
          </span>
          <Bone className="h-4 w-14 shrink-0" />
        </div>
      ))}
    </div>
  );
}

/** Stands where a list will be. For places that swap their whole content. */
export function Loading({
  label = "Loading",
  rows = 4,
  art = false,
}: {
  label?: string;
  rows?: number;
  art?: boolean;
}) {
  return (
    <div aria-busy="true" data-handoff="waiting">
      <p role="status" className="sr-only">
        {label}
      </p>
      <div aria-hidden className="kos-outline">
        <RowBones rows={rows} art={art} />
      </div>
    </div>
  );
}
