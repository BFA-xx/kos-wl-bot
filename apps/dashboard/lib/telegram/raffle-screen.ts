import { InlineKeyboard, type Context } from "grammy";
import type { RaffleStatus, WalletChain } from "@prisma/client";
import { publicEntryCount, telegramPlain, telegramTime } from "@kos/db";
import type { Gate } from "@/lib/raffle-entry";
import { editOrReply } from "@/lib/telegram/edit-or-reply";
import { dashboardOrigin, telegramCountdown } from "@/lib/telegram/format";
import type { TelegramRaffleAccess } from "@/lib/telegram/raffle-access";
import { addWalletButtons } from "@/lib/telegram/wallet-entry";
import { walletChainLabel } from "@/lib/wallet-validation";

/**
 * One raffle in someone's private chat with the bot: the facts, what is left to
 * do, and the way in. Every route here (the group's Enter button, /raffles, a
 * link, Verify, Leave) draws this same screen on one message.
 */
export interface TelegramRaffleScreen {
  raffle: {
    id: number;
    projectName: string;
    title: string;
    status: RaffleStatus;
    spots: number;
    entryCount: number;
    hideEntries: boolean;
    startAt: Date;
    endAt: Date;
    walletChains: readonly WalletChain[];
  };
  communityName: string;
  access: Pick<
    TelegramRaffleAccess,
    "checks" | "alreadyEntered" | "canEnter" | "block" | "actionUrl" | "gates"
  >;
  /** Lets the buttons work from here; null once it has run out. */
  tokenId: string | null;
}

/** Steps shown at once. The next ones appear as these are done. */
const MAX_STEP_ROWS = 10;
const MAX_STEP_LINES = 20;

const isStep = (gate: Gate) =>
  gate.key.startsWith("legacy-task-") || gate.key.startsWith("task-");

function safeTelegramUrl(value: string | undefined): string | null {
  if (!value) return null;
  try {
    const url = new URL(value, dashboardOrigin());
    return url.protocol === "https:" || url.protocol === "http:"
      ? url.toString()
      : null;
  } catch {
    return null;
  }
}

/** A step the bot can tick off here. Others are verified on the site. */
function stepRef(
  gate: Gate,
  raffleId: number,
): { index: number; hash: string } | null {
  const match = /^legacy-task-legacy:(\d+):(\d+):([a-f0-9]{12})$/u.exec(
    gate.key,
  );
  if (!match || Number(match[1]) !== raffleId) return null;
  const index = Number(match[2]);
  return Number.isSafeInteger(index) ? { index, hash: match[3] } : null;
}

/** The raffle's page on the site, asking to connect X. */
export const connectXUrl = (raffleId: number) =>
  `${dashboardOrigin()}/me/raffles/${raffleId}?connect=x`;

const plural = (count: number, one: string) =>
  `${count} ${one}${count === 1 ? "" : "s"}`;

/** What stands between someone and entering, short enough for a pop-up. */
export function whatIsLeft(
  access: Pick<TelegramRaffleAccess, "gates" | "message">,
): string {
  const missing = access.gates.filter((gate) => !gate.ok);
  const steps = missing.filter(isStep).length;
  const others = missing.filter((gate) => !isStep(gate));
  const parts = [
    ...(steps > 0 ? [`${plural(steps, "step")} left.`] : []),
    ...others.map((gate) =>
      gate.key === "wallet"
        ? "Add a wallet to enter."
        : (gate.reason ?? `${gate.label}.`),
    ),
  ];
  return parts.join(" ") || access.message || "You can't enter this one yet.";
}

export function buildRaffleScreen(input: TelegramRaffleScreen): {
  text: string;
  keyboard: InlineKeyboard;
} {
  const { raffle, access, tokenId } = input;
  const live = raffle.status === "LIVE";
  const steps = access.gates
    .filter(isStep)
    .map((gate, index) => ({ gate, number: index + 1 }));
  const missing = steps.filter(({ gate }) => !gate.ok);
  const others = access.gates.filter((gate) => !gate.ok && !isStep(gate));

  const keyboard = new InlineKeyboard();
  if (!access.alreadyEntered) {
    if (missing.some(({ gate }) => gate.needsX)) {
      keyboard.url("Connect X", connectXUrl(raffle.id)).primary().row();
    }
    for (const { gate, number } of missing.slice(0, MAX_STEP_ROWS)) {
      addStepRow(keyboard, raffle.id, tokenId, gate, number);
    }
    if (tokenId && others.some((gate) => gate.key === "wallet")) {
      addWalletButtons(keyboard, tokenId, raffle.walletChains);
    }
  }

  const web = `${dashboardOrigin()}/r/${raffle.id}`;
  if (access.alreadyEntered) {
    if (live) keyboard.text("Leave raffle", `raffle:leave:${raffle.id}`).row();
  } else if (access.block === "not_linked" && access.actionUrl) {
    keyboard.url("Connect your profile", access.actionUrl).primary().row();
  } else if (
    access.block === "approval_pending" ||
    access.block === "approval_rejected"
  ) {
    keyboard.text("Check my access", "nav:status").row();
  }
  // The last Verify enters them, and a saved wallet brings its own button, so
  // while either is left another Enter would only be in the way.
  const moreToTap =
    tokenId !== null &&
    (missing.some(({ gate }) => stepRef(gate, raffle.id)) ||
      others.some((gate) => gate.key === "wallet"));
  if (
    live &&
    !access.alreadyEntered &&
    !moreToTap &&
    !access.block?.startsWith("approval")
  ) {
    if (tokenId) keyboard.text("Enter raffle", `a:${tokenId}`);
    else keyboard.url("Enter on the web", web);
    if (access.canEnter) keyboard.success();
    keyboard.row();
  }
  keyboard.text("All raffles", "raffles:list").url("Open on the web", web);

  return {
    text: [
      headingOf(input),
      factsOf(raffle).join("\n"),
      ...stateOf(input, steps, missing.length, others),
    ].join("\n\n"),
    keyboard,
  };
}

function addStepRow(
  keyboard: InlineKeyboard,
  raffleId: number,
  tokenId: string | null,
  gate: Gate,
  number: number,
): void {
  const name = `${number}. ${gate.label}`.slice(0, 64);
  const open = safeTelegramUrl(gate.actionUrl);
  const ref = tokenId ? stepRef(gate, raffleId) : null;
  if (ref) {
    const verify = `tv:${tokenId}:${ref.index}:${ref.hash}`;
    if (open) keyboard.url(name, open).text("Verify", verify);
    else keyboard.text(`Verify ${name}`.slice(0, 64), verify);
    keyboard.row();
    return;
  }
  const onSite = safeTelegramUrl(gate.url);
  if (open) keyboard.url(name, open);
  if (onSite) keyboard.url(open ? "Verify on the web" : name, onSite);
  if (open || onSite) keyboard.row();
}

function headingOf({ raffle, communityName }: TelegramRaffleScreen): string {
  const project = raffle.projectName.trim();
  const title = raffle.title.trim();
  const under = [title && title !== project ? title : null, communityName]
    .filter((part): part is string => Boolean(part))
    .map(telegramPlain);
  return `<b>${telegramPlain(project)}</b>\n${under.join(" · ")}`;
}

function factsOf(raffle: TelegramRaffleScreen["raffle"]): string[] {
  const { status, startAt, endAt, spots } = raffle;
  const facts = [`<b>Spots:</b> ${spots}`];
  const entries = publicEntryCount(raffle);
  if (entries !== null) {
    const odds = Math.min(100, Math.round((spots / entries) * 100));
    facts.push(
      `<b>Entries:</b> ${entries}${entries > 0 ? ` · about ${odds}% odds` : ""}`,
    );
  }
  if (status === "UPCOMING") {
    facts.push(
      `<b>Opens:</b> ${telegramTime(startAt)} (${telegramCountdown(startAt)})`,
      `<b>Ends:</b> ${telegramTime(endAt)}`,
    );
  } else if (status === "LIVE") {
    facts.push(
      `<b>Ends:</b> ${telegramTime(endAt)} (${telegramCountdown(endAt)})`,
    );
  } else {
    facts.push(`<b>Closed:</b> ${telegramTime(endAt)}`);
  }
  return facts;
}

function stateOf(
  { raffle, access, tokenId }: TelegramRaffleScreen,
  steps: { gate: Gate; number: number }[],
  left: number,
  others: Gate[],
): string[] {
  if (access.alreadyEntered) {
    return ["<b>You're in</b>\nWinners are drawn after entries close."];
  }
  if (access.canEnter) {
    return [
      `<b>You're ready to enter</b>\n${
        steps.length > 0
          ? `${steps.length === 1 ? "The step is" : `All ${steps.length} steps are`} done.`
          : "You have everything this raffle asks for."
      }`,
    ];
  }
  if (access.gates.length === 0) {
    const failed = access.checks.find((check) => check.status === "fail");
    return [
      `<b>${raffle.status === "LIVE" ? "Before you can enter" : "Not open for entries"}</b>\n${telegramPlain(
        failed?.detail ?? "You can't enter this one yet.",
      )}`,
    ];
  }

  const blocks: string[] = [];
  if (left > 0) {
    const how = [
      tokenId
        ? "Open each step, do it, then tap Verify."
        : "Open each step and verify it on the web.",
      ...(steps.some(({ gate }) => gate.needsX)
        ? ["Mazli checks follows on X, so connect your X account first."]
        : []),
      ...(tokenId && others.length === 0
        ? ["You're in once they're all done."]
        : []),
    ].join(" ");
    const lines = steps
      .slice(0, MAX_STEP_LINES)
      .map(
        ({ gate, number }) =>
          `${gate.ok ? "✓" : `${number}.`} ${stepLink(gate)}`,
      );
    if (steps.length > MAX_STEP_LINES) {
      lines.push(`and ${steps.length - MAX_STEP_LINES} more`);
    }
    blocks.push(`<b>How to enter</b>\n${how}`, lines.join("\n"));
  }
  if (others.length > 0) {
    blocks.push(
      [
        `<b>${left > 0 ? "You also need" : "Before you can enter"}</b>`,
        ...others.map((gate) => `• ${needOf(gate, raffle.walletChains)}`),
      ].join("\n"),
    );
  }
  return blocks;
}

function stepLink(gate: Gate): string {
  const label = telegramPlain(gate.label.slice(0, 160));
  const url = gate.ok ? null : safeTelegramUrl(gate.actionUrl);
  return url ? `<a href="${url.replace(/&/gu, "&amp;")}">${label}</a>` : label;
}

function needOf(gate: Gate, chains: readonly WalletChain[]): string {
  if (gate.key === "wallet" && chains.length > 0) {
    const names = chains.map((chain) => telegramPlain(walletChainLabel(chain)));
    const last = names.pop();
    return `Add your ${names.length > 0 ? `${names.join(", ")} or ` : ""}${last} wallet`;
  }
  return telegramPlain((gate.reason ?? gate.label).slice(0, 240));
}

const screenOptions = (keyboard: InlineKeyboard) => ({
  parse_mode: "HTML" as const,
  reply_markup: keyboard,
  link_preview_options: { is_disabled: true },
});

/** Draw the screen in the private chat, on the pressed message by default. */
export async function showRaffleScreen(
  ctx: Context,
  input: TelegramRaffleScreen,
  edit = true,
): Promise<void> {
  const { text, keyboard } = buildRaffleScreen(input);
  await editOrReply(ctx, text, screenOptions(keyboard), edit);
}

/** From a group: false when the person hasn't opened the bot's chat yet. */
export async function sendRaffleScreenPrivately(
  ctx: Context,
  input: TelegramRaffleScreen,
): Promise<boolean> {
  if (!ctx.from) return false;
  const { text, keyboard } = buildRaffleScreen(input);
  return ctx.api
    .sendMessage(ctx.from.id, text, screenOptions(keyboard))
    .then(() => true)
    .catch(() => false);
}
