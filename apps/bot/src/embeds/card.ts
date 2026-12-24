import {
  escapeMarkdown,
  MessageFlags,
  SeparatorBuilder,
  TextDisplayBuilder,
  type ContainerBuilder,
  type MessageActionRowComponentBuilder,
  type ActionRowBuilder,
} from "discord.js";

/**
 * Raffle and results posts use Discord's card layout. A card holds everything
 * the message says: next to one, `content` and `embeds` are refused.
 */
export type CardParts = (
  | ContainerBuilder
  | TextDisplayBuilder
  | ActionRowBuilder<MessageActionRowComponentBuilder>
)[];

export const asCard = (components: CardParts) => ({
  flags: MessageFlags.IsComponentsV2 as const,
  components,
});

/** For changing a post that may have been sent before cards were used. */
export const asCardEdit = (components: CardParts) => ({
  ...asCard(components),
  content: null,
  embeds: [],
});

/** Discord counts all the text of one message together. */
export const CARD_TEXT_LIMIT = 4000;

export const text = (content: string) =>
  new TextDisplayBuilder().setContent(content);

export const line = () => new SeparatorBuilder();

/** Text on a card can notify people, so typed text must not ping a server. */
export const quiet = (value: string) =>
  value.replace(/@(everyone|here)/gu, "@\u200b$1");

/** A name someone typed, shown as typed: no formatting, no pings. */
export const plain = (value: string, max = 100) => {
  const name = value.replace(/\s+/gu, " ").trim();
  return quiet(
    escapeMarkdown(name.length > max ? `${name.slice(0, max - 1)}…` : name, {
      heading: true,
      bulletedList: true,
      numberedList: true,
      maskedLink: true,
    }),
  );
};

export function safeHttpUrl(value: string | null | undefined): string | null {
  if (!value) return null;
  try {
    const url = new URL(value.trim());
    return url.protocol === "http:" || url.protocol === "https:"
      ? url.toString()
      : null;
  } catch {
    return null;
  }
}

/** Words that open a link. Brackets in the address would end it early. */
export const link = (label: string, url: string) =>
  `[${label}](${url.replace(/\(/gu, "%28").replace(/\)/gu, "%29")})`;

/** Cut at a word, so the end never looks broken. */
export function shorten(value: string, max: number): string {
  if (value.length <= max) return value;
  if (max < 40) return "";
  const cut = value.slice(0, max - 1);
  const space = cut.lastIndexOf(" ");
  return `${cut.slice(0, space > max * 0.6 ? space : cut.length).trimEnd()}…`;
}
