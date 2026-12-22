"use client";

import { useNow } from "@/components/member/useMemberRaffles";
import { clockLeft } from "@/lib/member-raffles";

/** Time left until a raffle opens or closes. */
export function RaffleCountdown({
  status,
  startAt,
  endAt,
}: {
  status: string;
  startAt: string;
  endAt: string;
}) {
  // Empty until the browser takes over: the server's clock is already behind.
  const now = useNow(1000);
  const target = status === "UPCOMING" ? startAt : endAt;
  if (now === null) return <span role="timer">&nbsp;</span>;
  if (status === "ENDED" || Date.parse(target) <= now)
    return <span>{status === "UPCOMING" ? "Opening now" : "Closing now"}</span>;
  return <span role="timer">{clockLeft(target, now)}</span>;
}
