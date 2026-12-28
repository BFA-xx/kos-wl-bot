import type { Prisma } from "@prisma/client";
import type { RaffleProject } from "./raffle-project";
import { inferRaffleKind } from "./raffle-share";

/**
 * Wins a member may see. Winners are saved when a raffle is drawn, but the team
 * can hold the results for review; until they publish, nobody is told.
 */
export function memberWinWhere(userId: string): Prisma.WinnerWhereInput {
  return {
    userId,
    replaced: false,
    raffle: {
      OR: [{ holdResults: false }, { resultsPublishedAt: { not: null } }],
    },
  };
}

export interface MemberTask {
  id: string;
  kind?: "VERIFICATION" | "SOCIAL";
  type: string;
  typeLabel: string;
  title: string;
  description: string | null;
  required: boolean;
  points: number;
  actionUrl: string | null;
  status: string;
  verifiable?: boolean;
  requiresClick?: boolean;
  clicked?: boolean;
  /** Mazli asks X about this step, so a connected X account is needed. */
  checksX?: boolean;
}

export interface MemberWin {
  position: number;
  /** The team wants a wallet for this raffle and has none to use. */
  needsWallet: boolean;
  wallet: { chain: string; address: string } | null;
  /** Chains the raffle accepts. */
  chains: string[];
}

export interface MemberRaffle {
  id: number;
  org: { slug: string; name: string; logoUrl: string | null } | null;
  projectName: string;
  title: string;
  description: string | null;
  status: string;
  startAt?: string;
  endAt: string;
  spots: number;
  entryCount: number | null;
  bannerUrl: string | null;
  resultsPending?: boolean;
  drawn?: boolean;
  won?: MemberWin | null;
  entered: boolean;
  /** Entry needs a saved wallet and the member has none that fits. */
  walletMissing?: boolean;
  /** Chains winners are asked for a wallet on. Only on the raffle itself. */
  chains?: string[];
  /** What is known about the project. Only on the raffle itself. */
  project?: RaffleProject;
  tasks: MemberTask[];
}

export type RaffleStage =
  | "won-needs-wallet"
  | "steps"
  | "open"
  | "entered"
  | "upcoming"
  | "drawing"
  | "review"
  | "won"
  | "not-picked"
  | "ended"
  | "cancelled";

/**
 * Required steps the member still has to do or have checked. Role, account-age
 * and server rules need a Discord lookup, so only the raffle itself shows those.
 */
export function stepsLeft(
  raffle: Pick<MemberRaffle, "tasks" | "walletMissing">,
): number {
  const tasks = raffle.tasks.filter(
    (task) =>
      task.required && task.verifiable !== false && task.status !== "VERIFIED",
  ).length;
  return tasks + (raffle.walletMissing ? 1 : 0);
}

export function raffleStage(raffle: MemberRaffle): RaffleStage {
  if (raffle.status === "CANCELLED") return "cancelled";
  if (raffle.status === "UPCOMING") return "upcoming";
  if (raffle.status === "LIVE") {
    if (raffle.entered) return "entered";
    return stepsLeft(raffle) > 0 ? "steps" : "open";
  }
  if (raffle.resultsPending) return "review";
  if (raffle.won) return raffle.won.needsWallet ? "won-needs-wallet" : "won";
  if (raffle.drawn === false) return "drawing";
  return raffle.entered ? "not-picked" : "ended";
}

const plural = (count: number, one: string) =>
  `${count.toLocaleString("en-US")} ${one}${count === 1 ? "" : "s"}`;

/** One line on where the member stands. */
export function stageText(raffle: MemberRaffle): string {
  switch (raffleStage(raffle)) {
    case "won-needs-wallet":
      return "You won. Add a wallet";
    case "won":
      return "You won";
    case "steps":
      return `${plural(stepsLeft(raffle), "step")} left`;
    case "open":
      return "Open to enter";
    case "entered":
      return "You’re entered";
    case "upcoming":
      return "Not open yet";
    case "drawing":
      return "Winners being drawn";
    case "review":
      return raffle.entered
        ? "Entered, results in review"
        : "Results in review";
    case "not-picked":
      return "Not picked this time";
    case "cancelled":
      return "Cancelled";
    default:
      return "Ended";
  }
}

/** "40 guaranteed spots", read from GTD or FCFS in the raffle's title. */
export function spotsText(raffle: { title: string; spots: number }): string {
  const kind = inferRaffleKind(raffle.title);
  if (kind === "GTD") return plural(raffle.spots, "guaranteed spot");
  if (kind === "FCFS") return plural(raffle.spots, "FCFS spot");
  return plural(raffle.spots, "spot");
}

/** "Winner 3 of 40", or just the number when rerolls go past the spot count. */
export function winnerText(win: MemberWin, spots: number): string {
  return win.position <= spots
    ? `Winner ${win.position} of ${spots}`
    : `Winner ${win.position}`;
}

const at = (value: string | undefined) => (value ? Date.parse(value) : 0);

/**
 * The raffle the home screen leads with: the one closing soonest that the
 * member can still enter, then a win waiting on a wallet, then what is running.
 */
export function pickFeatured(raffles: MemberRaffle[]): MemberRaffle | null {
  const order: RaffleStage[][] = [
    ["steps", "open"],
    ["won-needs-wallet"],
    ["entered"],
    ["upcoming"],
  ];
  for (const stages of order) {
    const found = raffles.filter((raffle) =>
      stages.includes(raffleStage(raffle)),
    );
    if (found.length > 0) {
      const when = (raffle: MemberRaffle) =>
        at(raffle.status === "UPCOMING" ? raffle.startAt : raffle.endAt);
      return found.sort((a, b) => when(a) - when(b))[0]!;
    }
  }
  return null;
}

const HOME_ORDER: RaffleStage[] = [
  "won-needs-wallet",
  "steps",
  "open",
  "entered",
  "upcoming",
  "drawing",
  "review",
  "won",
  "not-picked",
];
const RECENT_MS = 14 * 24 * 60 * 60 * 1000;

/** What sits under the featured raffle, most urgent first. */
export function homeRows(
  raffles: MemberRaffle[],
  featuredId: number | undefined,
  now: number,
  limit = 6,
): MemberRaffle[] {
  return raffles
    .filter((raffle) => {
      if (raffle.id === featuredId) return false;
      const stage = raffleStage(raffle);
      if (stage === "review" || stage === "drawing") return raffle.entered;
      // An unclaimed win stays until it has a wallet; other results fade out.
      if (stage === "won" || stage === "not-picked")
        return now - at(raffle.endAt) < RECENT_MS;
      return HOME_ORDER.includes(stage);
    })
    .sort((a, b) => {
      const stage =
        HOME_ORDER.indexOf(raffleStage(a)) - HOME_ORDER.indexOf(raffleStage(b));
      if (stage !== 0) return stage;
      if (a.status === "ENDED") return at(b.endAt) - at(a.endAt);
      return a.status === "UPCOMING"
        ? at(a.startAt) - at(b.startAt)
        : at(a.endAt) - at(b.endAt);
    })
    .slice(0, limit);
}

const DECK_STAGES: RaffleStage[] = [
  "steps",
  "open",
  "won-needs-wallet",
  "entered",
  "upcoming",
];

/** The cards on the home screen: the featured raffle, then what comes next. */
export function deckRaffles(
  raffles: MemberRaffle[],
  featured: MemberRaffle,
  limit = 7,
): MemberRaffle[] {
  const when = (raffle: MemberRaffle) =>
    at(raffle.status === "UPCOMING" ? raffle.startAt : raffle.endAt);
  const rest = raffles
    .filter(
      (raffle) =>
        raffle.id !== featured.id && DECK_STAGES.includes(raffleStage(raffle)),
    )
    .sort(
      (a, b) =>
        DECK_STAGES.indexOf(raffleStage(a)) -
          DECK_STAGES.indexOf(raffleStage(b)) || when(a) - when(b),
    );
  return [featured, ...rest].slice(0, limit);
}

/** "1d 6h", "2h 14m" or "9m". */
export function shortTimeLeft(target: string, now: number): string {
  const minutes = Math.ceil((Date.parse(target) - now) / 60_000);
  if (minutes <= 0) return "Closing";
  const days = Math.floor(minutes / 1440);
  const hours = Math.floor((minutes % 1440) / 60);
  if (days > 0) return hours ? `${days}d ${hours}h` : `${days}d`;
  if (hours > 0) return `${hours}h ${minutes % 60}m`;
  return `${minutes}m`;
}

/** The large countdown: "02:14:36", or "1d 06h 14m" when it is days away. */
export function clockLeft(target: string, now: number): string {
  const total = Math.max(0, Math.floor((Date.parse(target) - now) / 1000));
  const pad = (value: number) => String(value).padStart(2, "0");
  const days = Math.floor(total / 86_400);
  const hours = pad(Math.floor((total % 86_400) / 3600));
  const minutes = pad(Math.floor((total % 3600) / 60));
  return days > 0
    ? `${days}d ${hours}h ${minutes}m`
    : `${hours}:${minutes}:${pad(total % 60)}`;
}

/** "Today, 18:00", "Tomorrow, 18:00", then a weekday, then a date. */
export function dayAndTime(value: string, now: number): string {
  const date = new Date(value);
  const midnight = (time: number) => new Date(time).setHours(0, 0, 0, 0);
  const days = Math.round(
    (midnight(date.getTime()) - midnight(now)) / 86_400_000,
  );
  const time = date.toLocaleTimeString("en-GB", {
    hour: "2-digit",
    minute: "2-digit",
  });
  if (days === 0) return `Today, ${time}`;
  if (days === 1) return `Tomorrow, ${time}`;
  const day =
    days > 1 && days < 7
      ? date.toLocaleDateString("en-GB", { weekday: "short" })
      : date.toLocaleDateString("en-GB", { day: "numeric", month: "short" });
  return `${day}, ${time}`;
}

/** Enough of an address to recognise it. */
export function maskAddress(address: string): string {
  return address.length > 12
    ? `${address.slice(0, 4)}…${address.slice(-4)}`
    : address;
}
