"use client";

import { clockLeft, dayAndTime } from "@/lib/member-raffles";
import { Rolling } from "@/components/live/Rolling";
import { useNow } from "./useMemberRaffles";

const DAY_MS = 86_400_000;

/** When a raffle opens or closes, in the viewer's own time, with the clock. */
export function RaffleTiming({
  status,
  startAt,
  endAt,
  over,
}: {
  status: string;
  startAt?: string;
  endAt: string;
  /** Shown instead of the clock once entries are closed. */
  over: string;
}) {
  const now = useNow(1000);
  const upcoming = status === "UPCOMING" && startAt;
  if (status !== "LIVE" && !upcoming)
    return (
      <p className="my-6 text-2xl font-semibold tracking-[-0.02em]">{over}</p>
    );
  const target = upcoming ? startAt : endAt;
  const soon = !upcoming && now !== null && Date.parse(endAt) - now < DAY_MS;
  return (
    <div className="my-6 flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
      <span className="text-[15px] text-kos-muted">
        {upcoming ? "Opens" : "Closes"}{" "}
        {now === null ? "in" : dayAndTime(target, now).replace(/^To/u, "to")}
      </span>
      <span
        role="timer"
        className={`min-h-[1em] text-[52px] font-semibold leading-none sm:text-6xl tracking-[-0.04em] tabular-nums ${
          soon ? "text-kos-hot" : "text-kos-fg"
        }`}
      >
        {now === null ? "" : <Rolling clock value={clockLeft(target, now)} />}
      </span>
    </div>
  );
}
