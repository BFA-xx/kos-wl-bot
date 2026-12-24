import {
  type RaffleStatus,
  type WalletChain,
  raffleStepUrl,
  telegramPlain,
  telegramTime,
} from "@kos/db";
import { parseRequirements } from "../services/eligibilityService.js";
import { KOS } from "../theme.js";
import { chainLabel } from "../utils/wallets.js";
import { safeHttpUrl, shorten } from "./card.js";

export interface TelegramPost {
  text: string;
  buttons: TelegramButton[][];
}

type TelegramButton = {
  text: string;
  style?: "success";
} & ({ url: string } | { callback_data: string });

export interface TelegramRaffle {
  id: number;
  projectName: string;
  title: string;
  description: string | null;
  spots: number;
  status: RaffleStatus;
  startAt: Date;
  endAt: Date;
  requirements: unknown;
  requireWallet: boolean;
  walletChains: WalletChain[];
  eligibleRoles: { roleName: string }[];
}

interface Links {
  /** The raffle's page on the site. */
  url: string;
  /** Identifies this post when someone taps Enter; null when it can't be used. */
  tokenId: string | null;
}

/** Telegram allows 1024 characters under a picture, not counting the tags. */
const CAPTION_LIMIT = 1000;
const ABOUT_LIMIT = 350;
const MESSAGE_LIMIT = 4000;
const MAX_STEPS = 6;
const MAX_ROLES = 5;

const typed = (value: string, max: number) =>
  telegramPlain(shorten(value.trim(), max));

/** Characters people see, which is what Telegram counts. */
export function visibleLength(html: string): number {
  return html.replace(/<[^>]*>/gu, "").replace(/&(?:amp|lt|gt|quot);/gu, "x")
    .length;
}

/** A raffle's post in a Telegram group, in its current state. */
export function buildTelegramRafflePost(
  raffle: TelegramRaffle,
  { url, tokenId }: Links,
): TelegramPost {
  const live = raffle.status === "LIVE";
  const heading = headingOf(raffle);
  const facts = factsOf(raffle).join("\n");
  const footer = `<i>Raffle #${raffle.id} · ${telegramPlain(KOS.footer)}</i>`;

  const used = visibleLength([heading, facts, footer].join("\n\n"));
  const about = typed(
    aboutOf(raffle),
    Math.min(ABOUT_LIMIT, CAPTION_LIMIT - 10 - used),
  );

  return {
    text: [heading, about, facts, footer].filter(Boolean).join("\n\n"),
    buttons: [
      ...(live && tokenId ? [[enterButton(tokenId)]] : []),
      [{ text: "View raffle", url }],
    ],
  };
}

/** Sent once, shortly before a raffle closes. */
export function buildTelegramReminder(
  raffle: Pick<TelegramRaffle, "projectName" | "title">,
  { url, tokenId }: Links,
): TelegramPost {
  return {
    text: `<b>10 minutes left</b>\n${nameOf(raffle)}`,
    buttons: [
      ...(tokenId ? [[enterButton(tokenId)]] : []),
      [{ text: "View raffle", url }],
    ],
  };
}

export function buildTelegramResults(input: {
  raffle: Pick<TelegramRaffle, "id" | "projectName" | "title">;
  /** In winning order. Names are already safe to print. */
  winners: { position: number; name: string }[];
  visibility: "PUBLIC" | "ANONYMOUS" | "ADMIN_ONLY";
  updated: boolean;
  url: string;
}): TelegramPost {
  const { raffle, winners, visibility } = input;
  const heading = [
    `<b>${input.updated ? "Updated results" : "Results"}</b>`,
    nameOf(raffle),
  ].join("\n");
  const footer = `<i>Raffle #${raffle.id} · ${telegramPlain(KOS.footer)}</i>`;

  let body: string;
  if (visibility === "ADMIN_ONLY") {
    body = "The draw is done. The team has the results.";
  } else if (winners.length === 0) {
    body = "No eligible winners were drawn.";
  } else if (visibility === "ANONYMOUS") {
    body = `${winners.length} ${winners.length === 1 ? "winner was" : "winners were"} drawn. Names are private.`;
  } else {
    // One message holds 4096 characters; the button leads to the full list.
    const room = MESSAGE_LIMIT - visibleLength(heading + footer) - 40;
    const lines: string[] = [];
    let used = 0;
    for (const winner of winners) {
      const next = `${winner.position}. ${winner.name}`;
      used += visibleLength(next) + 1;
      if (used > room) break;
      lines.push(next);
    }
    if (lines.length < winners.length) {
      lines.push(`and ${winners.length - lines.length} more`);
    }
    body = lines.join("\n");
  }
  return {
    text: [heading, body, footer].join("\n\n"),
    buttons: [[{ text: "View results", url: input.url }]],
  };
}

function enterButton(tokenId: string): TelegramButton {
  return {
    text: "Enter raffle",
    callback_data: `a:${tokenId}`,
    style: "success",
  };
}

function nameOf(raffle: Pick<TelegramRaffle, "projectName" | "title">) {
  const project = typed(raffle.projectName, 100);
  const title = typed(raffle.title, 100);
  return title && title !== project ? `${project} · ${title}` : project;
}

/** Teams often start the description with the name, which is already on top. */
function aboutOf(raffle: TelegramRaffle): string {
  const about = (raffle.description ?? "").trim().replace(/\n{3,}/gu, "\n\n");
  const [first = "", ...rest] = about.split("\n");
  return first.trim().toLowerCase() === raffle.projectName.trim().toLowerCase()
    ? rest.join("\n")
    : about;
}

function headingOf(raffle: TelegramRaffle): string {
  const project = typed(raffle.projectName, 100);
  const title = typed(raffle.title, 100);
  return title && title !== project
    ? `<b>${project}</b>\n${title}`
    : `<b>${project}</b>`;
}

function factsOf(raffle: TelegramRaffle): string[] {
  const { status, startAt, endAt } = raffle;
  const fact = (name: string, value: string) => `<b>${name}:</b> ${value}`;
  const facts = [fact("Spots", String(raffle.spots))];
  if (status === "CANCELLED") return [...facts, "This raffle was cancelled."];
  if (status === "UPCOMING") facts.push(fact("Opens", telegramTime(startAt)));
  if (status !== "LIVE" && status !== "UPCOMING") {
    return [...facts, fact("Closed", telegramTime(endAt))];
  }
  facts.push(fact("Ends", telegramTime(endAt)));

  const roles = raffle.eligibleRoles.map((role) => typed(role.roleName, 40));
  if (roles.length > 0) facts.push(fact("Open to", listed(roles, MAX_ROLES)));
  if (raffle.requireWallet && raffle.walletChains.length > 0) {
    facts.push(
      fact("Wallet", listed(raffle.walletChains.map(chainLabel), 4, "or")),
    );
  }
  const steps = (parseRequirements(raffle.requirements).tasks ?? []).flatMap(
    (task) => {
      const label = typed(task.label, 50);
      if (!label) return [];
      const url = safeHttpUrl(raffleStepUrl(task.label, task.url));
      return [
        url ? `<a href="${url.replace(/&/gu, "&amp;")}">${label}</a>` : label,
      ];
    },
  );
  if (steps.length > 0) facts.push(fact("Steps", listed(steps, MAX_STEPS)));
  return facts;
}

function listed(items: string[], max: number, word?: string): string {
  if (items.length > max) {
    return `${items.slice(0, max).join(", ")} and ${items.length - max} more`;
  }
  if (!word || items.length < 2) return items.join(", ");
  return `${items.slice(0, -1).join(", ")} ${word} ${items.at(-1)}`;
}
