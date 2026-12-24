import {
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  ContainerBuilder,
  MediaGalleryBuilder,
  MediaGalleryItemBuilder,
  SectionBuilder,
} from "discord.js";
import { createHash } from "node:crypto";
import { RaffleStatus, RoleMatchMode, raffleStepUrl } from "@kos/db";
import { KOS, statusColor } from "../theme.js";
import { buildId, Actions } from "../utils/ids.js";
import { discordRelative, discordShort } from "../utils/time.js";
import { parseRequirements } from "../services/eligibilityService.js";
import { startMentionContent } from "../services/startMention.js";
import {
  CARD_TEXT_LIMIT,
  line,
  link,
  plain,
  quiet,
  safeHttpUrl,
  text,
  type CardParts,
} from "./card.js";

export interface RafflePostData {
  id: number;
  projectName: string;
  title: string;
  description: string | null;
  spots: number;
  status: RaffleStatus;
  startPing: string;
  roleMatchMode: RoleMatchMode;
  startAt: Date;
  endAt: Date;
  entryCount: number;
  hideEntries: boolean;
  holdResults: boolean;
  resultsPublishedAt: Date | null;
  bannerUrl: string | null;
  externalUrl: string | null;
  requirements: unknown;
  createdByName: string | null;
  eligibleRoles: { roleId: string; roleName: string }[];
}

/** Discord allows 40 parts in a message; a step takes three of them. */
const MAX_STEPS = 6;

/**
 * A raffle's post in its current state: the picture, what it is, the facts,
 * the steps, and one button to enter. Times are Discord's own, which count
 * down on the reader's screen without the post being edited.
 */
export function buildRafflePost(raffle: RafflePostData): CardParts {
  const live = raffle.status === RaffleStatus.LIVE;
  const upcoming = raffle.status === RaffleStatus.UPCOMING;
  const heading = headingOf(raffle);
  const facts = factsOf(raffle).join("\n");
  const steps = live || upcoming ? stepsOf(raffle) : [];
  const footer = `-# Raffle #${raffle.id} · ${KOS.footer}`;
  const ping = startMentionContent(raffle);
  const howTo = live
    ? "**How to enter**\n-# Open each step, do it, then press Verify."
    : "**How to enter**";

  const used = [
    ping,
    heading,
    facts,
    footer,
    howTo,
    ...steps.map((s) => s.text),
  ].join("").length;
  const about = shorten(
    quiet(raffle.description?.trim() ?? ""),
    Math.min(1500, CARD_TEXT_LIMIT - 50 - used),
  );

  const card = new ContainerBuilder().setAccentColor(
    statusColor(raffle.status),
  );
  const banner = safeHttpUrl(raffle.bannerUrl);
  if (banner) {
    card.addMediaGalleryComponents(
      new MediaGalleryBuilder().addItems(
        new MediaGalleryItemBuilder().setURL(banner),
      ),
    );
  }
  card.addTextDisplayComponents(text(heading));
  if (about) card.addTextDisplayComponents(text(about));
  card.addSeparatorComponents(line()).addTextDisplayComponents(text(facts));

  if (steps.length > 0) {
    card.addSeparatorComponents(line()).addTextDisplayComponents(text(howTo));
    for (const step of steps) {
      if (!live) {
        card.addTextDisplayComponents(text(step.text));
        continue;
      }
      card.addSectionComponents(
        new SectionBuilder()
          .addTextDisplayComponents(text(step.text))
          .setButtonAccessory(
            new ButtonBuilder()
              .setCustomId(
                buildId(
                  Actions.VerifyLegacyTask,
                  raffle.id,
                  step.index,
                  step.hash,
                ),
              )
              .setStyle(ButtonStyle.Secondary)
              .setLabel("Verify"),
          ),
      );
    }
  }

  card
    .addSeparatorComponents(line())
    .addActionRowComponents(buttonsOf(raffle))
    .addTextDisplayComponents(text(footer));
  return ping ? [text(ping), card] : [card];
}

function headingOf(raffle: RafflePostData): string {
  const project = safeHttpUrl(raffle.externalUrl);
  const under = [
    raffle.title.trim() ? plain(raffle.title) : null,
    raffle.createdByName
      ? `Hosted by ${plain(raffle.createdByName, 40)}`
      : null,
    project && project.length <= 300 ? link("Visit project", project) : null,
  ].filter(Boolean);
  return [
    `# ${plain(raffle.projectName)}`,
    ...(under.length > 0 ? [`-# ${under.join(" · ")}`] : []),
  ].join("\n");
}

function factsOf(raffle: RafflePostData): string[] {
  const { startAt, endAt, status } = raffle;
  const lines = [`**Spots**  ${raffle.spots}`];

  // Entries change when someone enters or leaves, never on a timer.
  if (
    !raffle.hideEntries &&
    (status === RaffleStatus.LIVE || status === RaffleStatus.ENDED)
  ) {
    const odds = Math.min(
      100,
      Math.round((raffle.spots / raffle.entryCount) * 100),
    );
    lines.push(
      `**Entries**  ${raffle.entryCount}${raffle.entryCount > 0 ? ` · about ${odds}% odds` : ""}`,
    );
  }

  if (status === RaffleStatus.UPCOMING) {
    lines.push(
      `**Opens**  ${discordRelative(startAt)} · ${discordShort(startAt)}`,
      `**Ends**  ${discordShort(endAt)}`,
    );
  } else if (status === RaffleStatus.LIVE) {
    lines.push(`**Ends**  ${discordRelative(endAt)} · ${discordShort(endAt)}`);
  } else {
    lines.push(`**Closed**  ${discordShort(endAt)}`);
  }

  lines.push(`**Open to**  ${openTo(raffle)}`);
  const needs = needsOf(raffle.requirements);
  if (needs) lines.push(`**You need**  ${needs}`);
  if (
    status === RaffleStatus.ENDED &&
    raffle.holdResults &&
    !raffle.resultsPublishedAt
  ) {
    lines.push("**Results**  The team is reviewing them");
  }
  return lines;
}

function openTo(raffle: RafflePostData): string {
  const roles = raffle.eligibleRoles;
  if (roles.length === 0) return "Everyone";
  const shown = roles.slice(0, 20).map((role) => `<@&${role.roleId}>`);
  if (roles.length > shown.length) {
    shown.push(`and ${roles.length - shown.length} more`);
  }
  if (roles.length === 1) return shown[0]!;
  return raffle.roleMatchMode === RoleMatchMode.ALL
    ? `Members with all of ${shown.join(" ")}`
    : `Members with any of ${shown.join(" ")}`;
}

function needsOf(raw: unknown): string | null {
  const req = parseRequirements(raw);
  const days = (count: number) => `${count} day${count === 1 ? "" : "s"}`;
  const needs: string[] = [];
  if (req.minAccountAgeDays)
    needs.push(`a Discord account at least ${days(req.minAccountAgeDays)} old`);
  if (req.minServerAgeDays)
    needs.push(`${days(req.minServerAgeDays)} in this server`);
  if (req.minMessages)
    needs.push(`${req.minMessages} message${req.minMessages === 1 ? "" : "s"}`);
  if (req.requiredRoleIds?.length)
    needs.push(
      req.requiredRoleIds
        .slice(0, 10)
        .map((role) => `<@&${role}>`)
        .join(" "),
    );
  if (req.requiredReaction) needs.push("a reaction on the announcement");
  return needs.length > 0 ? needs.join(", ") : null;
}

/**
 * The steps to enter, each opening its page. Pressing Enter shows any that are
 * still missing, including those past the number a card has room for.
 */
function stepsOf(raffle: RafflePostData) {
  return (parseRequirements(raffle.requirements).tasks ?? [])
    .map((task, index) => {
      const label = task.label.trim();
      if (!label) return null;
      // The link as it was saved, or buttons already posted would stop working.
      const saved = task.url?.trim() || null;
      const url = safeHttpUrl(raffleStepUrl(task.label, task.url));
      const name = plain(label, 80);
      return {
        index,
        text:
          url && url.length <= 250 ? `**${link(name, url)}**` : `**${name}**`,
        hash: createHash("sha1")
          .update(`${label}\n${saved ?? ""}`)
          .digest("hex")
          .slice(0, 12),
      };
    })
    .filter((step): step is NonNullable<typeof step> => step !== null)
    .slice(0, MAX_STEPS);
}

function buttonsOf(raffle: RafflePostData): ActionRowBuilder<ButtonBuilder> {
  const live = raffle.status === RaffleStatus.LIVE;
  const row = new ActionRowBuilder<ButtonBuilder>().addComponents(
    new ButtonBuilder()
      .setCustomId(buildId(Actions.EnterRaffle, raffle.id))
      .setLabel(enterLabel(raffle))
      .setStyle(live ? ButtonStyle.Success : ButtonStyle.Secondary)
      .setDisabled(!live),
  );
  if (live) {
    row.addComponents(
      new ButtonBuilder()
        .setCustomId(buildId(Actions.LeaveRaffle, raffle.id))
        .setLabel("Leave")
        .setStyle(ButtonStyle.Secondary),
    );
  }
  return row;
}

function enterLabel(raffle: RafflePostData): string {
  switch (raffle.status) {
    case RaffleStatus.LIVE:
      return "Enter raffle";
    case RaffleStatus.UPCOMING:
      return "Not open yet";
    case RaffleStatus.CANCELLED:
      return "Raffle cancelled";
    default:
      return raffle.holdResults && !raffle.resultsPublishedAt
        ? "Results in review"
        : "Raffle ended";
  }
}

/** Cut at a word, so the end never looks broken. */
function shorten(value: string, max: number): string {
  if (value.length <= max) return value;
  if (max < 40) return "";
  const cut = value.slice(0, max - 1);
  const space = cut.lastIndexOf(" ");
  return `${cut.slice(0, space > max * 0.6 ? space : cut.length).trimEnd()}…`;
}
