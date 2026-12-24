import {
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  ContainerBuilder,
  SectionBuilder,
  ThumbnailBuilder,
} from "discord.js";
import { KOS } from "../theme.js";
import { discordShort } from "../utils/time.js";
import { line, plain, safeHttpUrl, text, type CardParts } from "./card.js";

export interface WinnerPostData {
  id: number;
  communityName: string;
  projectName: string;
  title: string;
  spots: number;
  entryCount?: number;
  endedAt: Date;
  winners: { userId: string }[];
  drawSeedHash: string | null;
  bannerUrl: string | null;
  /** The raffle's public page, which shows the whole draw commitment. */
  pageUrl: string | null;
}

/** Discord notifies at most 100 people per message. */
const PER_POST = 80;

/**
 * The results, naming each winner once: names on a card notify people, so they
 * need no second list above it. Many winners go over several posts.
 */
export function buildWinnerPosts(
  data: WinnerPostData,
): { components: CardParts; notify: string[] }[] {
  const pages: string[][] = [];
  for (let at = 0; at < data.winners.length; at += PER_POST) {
    pages.push(
      data.winners.slice(at, at + PER_POST).map((winner) => winner.userId),
    );
  }
  if (pages.length === 0) pages.push([]);

  return pages.map((notify, page) => {
    const last = page === pages.length - 1;
    const card = new ContainerBuilder().setAccentColor(KOS.colors.brand);
    if (page === 0) addHeading(card, data);
    card.addTextDisplayComponents(text(winnersText(data, notify, page)));
    if (last) {
      card.addSeparatorComponents(line());
      const pageUrl = safeHttpUrl(data.pageUrl);
      if (pageUrl) {
        card.addActionRowComponents(
          new ActionRowBuilder<ButtonBuilder>().addComponents(
            new ButtonBuilder()
              .setStyle(ButtonStyle.Link)
              .setLabel("View raffle")
              .setURL(pageUrl),
          ),
        );
      }
      card.addTextDisplayComponents(text(footerText(data, Boolean(pageUrl))));
    }
    return { components: [card], notify };
  });
}

function addHeading(card: ContainerBuilder, data: WinnerPostData) {
  const facts = [
    data.title.trim() ? plain(data.title) : null,
    // Said again only when some spots went unfilled.
    data.spots === data.winners.length
      ? null
      : `${data.spots} spot${data.spots === 1 ? "" : "s"}`,
    data.entryCount === undefined
      ? null
      : `${data.entryCount} ${data.entryCount === 1 ? "entry" : "entries"}`,
    `Closed ${discordShort(data.endedAt)}`,
  ].filter(Boolean);
  const heading = text(
    [
      `-# ${plain(data.communityName)}`,
      `# ${plain(data.projectName)} ${data.winners.length > 0 ? "winners" : "has ended"}`,
      `-# ${facts.join(" · ")}`,
    ].join("\n"),
  );
  const picture = safeHttpUrl(data.bannerUrl);
  if (picture) {
    card.addSectionComponents(
      new SectionBuilder()
        .addTextDisplayComponents(heading)
        .setThumbnailAccessory(new ThumbnailBuilder().setURL(picture)),
    );
  } else {
    card.addTextDisplayComponents(heading);
  }
  card.addSeparatorComponents(line());
}

function winnersText(data: WinnerPostData, ids: string[], page: number) {
  if (ids.length === 0) return "No one was eligible, so no winners were drawn.";
  const names = ids.map((id) => `<@${id}>`).join("  ");
  if (page > 0) return names;
  return `**Congratulations${data.winners.length > 1 ? ` to all ${data.winners.length}` : ""}**\n${names}`;
}

function footerText(data: WinnerPostData, hasPage: boolean): string {
  return [
    `-# Raffle #${data.id}`,
    // The page shows it in full; without one, it has to be here.
    ...(!hasPage && data.drawSeedHash
      ? [`Draw commitment \`${data.drawSeedHash}\``]
      : []),
    KOS.footer,
  ].join(" · ");
}
