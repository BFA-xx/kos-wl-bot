import Link from "next/link";
import {
  dayAndTime,
  raffleStage,
  shortTimeLeft,
  stageText,
  type MemberRaffle,
} from "@/lib/member-raffles";
import { RaffleArt } from "./RaffleArt";

const DAY_MS = 86_400_000;

/** What the right-hand side of a raffle says: time left, opening or closing. */
export function timeText(raffle: MemberRaffle, now: number | null): string {
  if (now === null) return "";
  if (raffle.status === "LIVE") return shortTimeLeft(raffle.endAt, now);
  if (raffle.status === "UPCOMING" && raffle.startAt)
    return dayAndTime(raffle.startAt, now);
  return new Date(raffle.endAt).toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
  });
}

export function closesToday(raffle: MemberRaffle, now: number | null): boolean {
  return (
    now !== null &&
    raffle.status === "LIVE" &&
    Date.parse(raffle.endAt) - now < DAY_MS
  );
}

/** One raffle as a list line. The whole line opens it. */
export function RaffleRow({
  raffle,
  now,
  onPoint,
}: {
  raffle: MemberRaffle;
  now: number | null;
  /** Told which raffle the mouse rests on, and null when it leaves. */
  onPoint?: (id: number | null) => void;
}) {
  const stage = raffleStage(raffle);
  const urgent = stage === "won-needs-wallet";
  return (
    <li>
      <Link
        href={`/me/raffles/${raffle.id}`}
        onPointerEnter={(event) => {
          if (event.pointerType === "mouse") onPoint?.(raffle.id);
        }}
        onPointerLeave={() => onPoint?.(null)}
        className="kos-focus group flex min-h-16 items-center gap-3.5 rounded-xl py-2"
      >
        <RaffleArt
          src={raffle.bannerUrl}
          name={raffle.projectName}
          className="kos-cut h-12 w-12 shrink-0 transition-transform duration-300 [--cut:9px] group-hover:-rotate-3 group-hover:scale-110"
        />
        <span className="min-w-0 flex-1">
          <span className="block truncate text-base font-semibold leading-tight transition-transform duration-300 group-hover:translate-x-1">
            {raffle.projectName}
          </span>
          <span
            className={`mt-0.5 block truncate text-sm ${urgent ? "font-medium text-kos-hot" : "text-kos-muted"}`}
          >
            {stageText(raffle)}
          </span>
        </span>
        <span
          className={`shrink-0 text-[15px] font-medium tabular-nums ${
            urgent || (closesToday(raffle, now) && !raffle.entered)
              ? "text-kos-hot"
              : "text-kos-muted"
          }`}
        >
          {urgent ? "Add wallet" : timeText(raffle, now)}
        </span>
      </Link>
    </li>
  );
}
