import {
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  ContainerBuilder,
} from "discord.js";
import { RaidStatus } from "@kos/db";
import { KOS, statusColor } from "../theme.js";
import { discordRelative, discordShort } from "../utils/time.js";
import {
  CARD_TEXT_LIMIT,
  line,
  plain,
  quiet,
  safeHttpUrl,
  shorten,
  text,
  type CardParts,
} from "./card.js";

export interface RaidPostData {
  title: string;
  tweetUrls: string[];
  instructions: string;
  endAt: Date;
  status: RaidStatus;
  startPing?: string;
  announcementMessage?: string | null;
  rewardRoleId: string | null;
  rewardRoleName: string;
  participantLimit: number | null;
  allowMultipleSubmissions: boolean;
  validParticipantCount: number;
}

/** A raid's post in its current state, laid out like a raffle's. */
export function buildRaidPost(raid: RaidPostData): CardParts {
  const live = raid.status === RaidStatus.LIVE;
  const cancelled = raid.status === RaidStatus.CANCELLED;
  const above = live ? raidStartText(raid) : "";
  const heading = `# ${plain(raid.title)}\n-# ${cancelled ? "Raid cancelled" : live ? "Raid" : "Raid ended"}`;
  const facts = cancelled ? "" : factsOf(raid).join("\n");
  const howTo = `**How to take part**\n${
    raid.allowMultipleSubmissions
      ? "Open the post, do the raid, then add each proof in the thread below. The same proof twice counts once."
      : "Open the post, do the raid, then add your proof in the thread below. One proof per member."
  }`;
  const footer = `-# ${KOS.footer}`;
  const used = [above, heading, facts, howTo, footer].join("").length;
  const about = cancelled
    ? "This raid was cancelled. Proofs are closed."
    : shorten(quiet(raid.instructions.trim()), CARD_TEXT_LIMIT - 50 - used);

  const card = new ContainerBuilder()
    .setAccentColor(statusColor(raid.status))
    .addTextDisplayComponents(text(heading));
  if (about) card.addTextDisplayComponents(text(about));
  if (facts) {
    card.addSeparatorComponents(line()).addTextDisplayComponents(text(facts));
  }
  if (live) {
    card.addSeparatorComponents(line()).addTextDisplayComponents(text(howTo));
  }
  const posts = cancelled ? [] : linksOf(raid.tweetUrls);
  if (posts.length > 0) {
    card.addActionRowComponents(
      new ActionRowBuilder<ButtonBuilder>().addComponents(posts),
    );
  }
  card.addTextDisplayComponents(text(footer));
  return above ? [text(above), card] : [card];
}

/** Match raffle hosting: ping everyone, here, or nobody in the raid post. */
export function raidMentions(startPing: string | undefined): {
  parse: "everyone"[];
} {
  return {
    parse: startPing === "here" || startPing === "everyone" ? ["everyone"] : [],
  };
}

/**
 * What stands above the card while a raid is on. It names the raid first, as a
 * phone's notification shows this and not the card.
 */
function raidStartText(raid: RaidPostData): string {
  const mention =
    raid.startPing === "here" || raid.startPing === "everyone"
      ? `**${plain(raid.title)}** raid is open @${raid.startPing}`
      : "";
  const announcement = shorten(
    quiet(raid.announcementMessage?.trim() ?? ""),
    1500,
  );
  return [mention, announcement].filter(Boolean).join("\n");
}

function factsOf(raid: RaidPostData): string[] {
  const joined = raid.participantLimit
    ? `${raid.validParticipantCount} of ${raid.participantLimit}`
    : `${raid.validParticipantCount}`;
  return [
    raid.status === RaidStatus.ENDED
      ? `**Ended**  ${discordShort(raid.endAt)}`
      : `**Ends**  ${discordRelative(raid.endAt)} · ${discordShort(raid.endAt)}`,
    `**Reward**  ${raid.rewardRoleId ? `<@&${raid.rewardRoleId}>` : `@${plain(raid.rewardRoleName)}`}`,
    `**Took part**  ${joined}`,
  ];
}

/** One button per post on X; Discord fits five in a row. */
function linksOf(urls: string[]): ButtonBuilder[] {
  const links = urls
    .map(safeHttpUrl)
    .filter((url): url is string => url !== null && url.length <= 512)
    .slice(0, 5);
  return links.map((url, at) =>
    new ButtonBuilder()
      .setStyle(ButtonStyle.Link)
      .setLabel(links.length > 1 ? `Open post ${at + 1}` : "Open post")
      .setURL(url),
  );
}

export interface RaidSummaryData {
  title: string;
  counts: {
    total: number;
    valid: number;
    invalid: number;
    pending: number;
    duplicate: number;
    assigned: number;
    failed: number;
  };
}

/** What the team gets when a raid ends. Lines with nothing to say stay out. */
export function buildRaidSummary({
  title,
  counts,
}: RaidSummaryData): CardParts {
  const facts = [
    `**Accepted**  ${counts.valid} of ${counts.total} who took part`,
    counts.pending > 0
      ? `**Waiting for your review**  ${counts.pending}`
      : null,
    counts.invalid > 0 ? `**Turned down**  ${counts.invalid}` : null,
    counts.duplicate > 0 ? `**Duplicates**  ${counts.duplicate}` : null,
    `**Reward given**  ${counts.assigned}`,
    counts.failed > 0
      ? `**Reward failed**  ${counts.failed}. Check that Mazli's role is above the reward role.`
      : null,
  ].filter(Boolean);
  return [
    new ContainerBuilder()
      .setAccentColor(KOS.colors.silver)
      .addTextDisplayComponents(
        text(`# ${plain(title)}\n-# Raid results for the team`),
      )
      .addSeparatorComponents(line())
      .addTextDisplayComponents(
        text(facts.join("\n")),
        text(`-# ${KOS.footer}`),
      ),
  ];
}
