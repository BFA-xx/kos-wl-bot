import { dayAndTime } from "./member-raffles";
import { selectConfiguredWallet } from "./winner-wallet";

/** One thing on the team home that is waiting for a person. */
export interface TeamNeed {
  kind:
    | "server"
    | "channels"
    | "post-failed"
    | "results"
    | "wallets"
    | "banner"
    | "task-proofs"
    | "raid-proofs"
    | "rewards";
  /** The raffle it is about; the proof and reward counts span the whole team. */
  raffle?: { id: number; projectName: string; bannerUrl: string | null };
  count: number;
  /** Winners in total, for the wallet count. */
  total?: number;
  /** When the raffle opens, for a missing banner. */
  at?: string;
  /** Why Discord refused the post. */
  reason?: string | null;
}

export interface NeedText {
  title: string;
  meta: string;
  action: string;
  /** Path inside the team, without the leading slug. */
  path: string;
}

const count = (value: number, one: string, many = `${one}s`) =>
  `${value.toLocaleString("en-US")} ${value === 1 ? one : many}`;

export function needText(need: TeamNeed, now: number): NeedText {
  const name = need.raffle?.projectName ?? "";
  const path = need.raffle ? `raffles/${need.raffle.id}` : "";
  switch (need.kind) {
    case "server":
      return {
        title: "Connect your Discord server",
        meta: "Raffles need one. It takes about a minute",
        action: "Finish setup",
        path: "setup",
      };
    case "channels":
      return {
        title: "Choose where raffles go",
        meta: "New raffles then start with the right channel filled in",
        action: "Choose channels",
        path: "setup",
      };
    case "post-failed":
      return {
        title: `${name} couldn’t be posted to Discord`,
        meta: need.reason
          ? `${need.reason.replace(/\.$/u, "")}. It’s cancelled until you post it again`
          : "It’s cancelled until you post it again",
        action: "Open raffle",
        path,
      };
    case "results":
      return {
        title: `${name} results are waiting for review`,
        meta: `${count(need.count, "winner")} drawn, hidden from members until you publish`,
        action: "Review winners",
        path,
      };
    case "wallets":
      return {
        title: `${count(need.count, `${name} winner has`, `${name} winners have`)} no wallet`,
        meta: `${(need.total ?? need.count) - need.count} of ${need.total ?? need.count} are ready to send to the project`,
        action: "See winners",
        path,
      };
    case "banner":
      return {
        title: `${name} has no banner yet`,
        meta: need.at ? `Opens ${lowerDay(dayAndTime(need.at, now))}` : "",
        action: "Add banner",
        path: `${path}?edit=1`,
      };
    case "task-proofs":
      return {
        title: `${count(need.count, "task proof")} to check`,
        meta: "Members are waiting on your answer",
        action: "Check proofs",
        path: "tasks",
      };
    case "raid-proofs":
      return {
        title: `${count(need.count, "raid proof")} to check`,
        meta: "Members are waiting on your answer",
        action: "Check proofs",
        path: "raids",
      };
    case "rewards":
      return {
        title: `${count(need.count, "reward")} to hand out`,
        meta: "Members have already spent the points",
        action: "Open rewards",
        path: "rewards",
      };
  }
}

/** "Tomorrow, 18:00" reads as "tomorrow at 18:00" inside a sentence. */
export function lowerDay(text: string): string {
  return text
    .replace(/^(Today|Tomorrow)/u, (day) => day.toLowerCase())
    .replace(", ", " at ");
}

export function needsHeading(total: number): string {
  if (total === 0) return "Nothing needs you right now";
  return total === 1 ? "1 thing needs you" : `${total} things need you`;
}

/**
 * Winners the team still has no usable wallet for. A saved wallet counts when
 * its chain is one the raffle accepts, the same rule the export uses.
 */
export function walletGaps(
  raffles: {
    id: number;
    projectName: string;
    bannerUrl: string | null;
    walletChains: readonly string[];
    winners: { userId: string; wallet: { chain: string } | null }[];
  }[],
  savedWallets: { userId: string; chain: string }[],
): TeamNeed[] {
  return raffles.flatMap((raffle) => {
    const missing = raffle.winners.filter(
      (winner) =>
        !selectConfiguredWallet(
          winner.wallet,
          savedWallets.filter((saved) => saved.userId === winner.userId),
          raffle.walletChains,
        ),
    ).length;
    return missing === 0
      ? []
      : [
          {
            kind: "wallets" as const,
            raffle: {
              id: raffle.id,
              projectName: raffle.projectName,
              bannerUrl: raffle.bannerUrl,
            },
            count: missing,
            total: raffle.winners.length,
          },
        ];
  });
}

const POST_FAILED_PREFIX = "Dashboard raffle could not be posted: ";

/**
 * Why the post failed, from the bot's log line. The bot writes these for a
 * Discord reply, so they come with Discord markup and speak as "I".
 */
export function postFailureReason(message: string): string | null {
  const reason = message
    .replace(POST_FAILED_PREFIX, "")
    .replace(/\*\*/gu, "")
    .replace(/<#\d+>/gu, "the raffle channel")
    .replace(/^I[’']m missing/u, "The bot is missing")
    .replace(/^I can[’']t see/u, "The bot can’t see")
    .replace(/^I couldn[’']t/u, "The bot couldn’t")
    .replace(/\bGive me\b/u, "Give the bot")
    .replace(/ — /gu, ": ")
    .trim();
  return !reason || reason === "unknown" || reason === "internal error"
    ? null
    : reason;
}
