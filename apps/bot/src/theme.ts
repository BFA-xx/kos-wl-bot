import { config } from "./config.js";

/**
 * How Mazli looks in Discord: quiet greys, with the gold of the logo's winning
 * ticket kept for what matters now, a live raffle or raid and the winners.
 */
export const KOS = {
  name: config.KOS_BRAND_NAME,
  logoUrl: config.KOS_LOGO_URL,
  /** The small picture beside "Powered by Mazli" under public posts. */
  footerIcon:
    config.KOS_LOGO_URL ??
    new URL("/icon.png", config.PUBLIC_RAFFLE_ORIGIN).toString(),
  footer: "Powered by Mazli",

  colors: {
    // Discord renders embeds on a dark surface; near-black keeps the bar subtle.
    black: 0x0a0a0a,
    white: 0xffffff,
    silver: 0xc0c0c0,
    grey: 0x2b2b2b,
    brand: 0xf7d84a,
    live: 0xf7d84a,
    upcoming: 0x8a8a8a,
    ended: 0x4a4a4a,
    success: 0xb8b8b8,
    danger: 0x6e6e6e,
  },

  emoji: {
    live: "🟢",
    upcoming: "⚪",
    ended: "⚫",
    check: "✅",
    cross: "⛔",
    warn: "⚠️",
  },
} as const;

export function statusColor(status: string): number {
  switch (status) {
    case "LIVE":
      return KOS.colors.live;
    case "UPCOMING":
      return KOS.colors.upcoming;
    case "ENDED":
      return KOS.colors.ended;
    default:
      return KOS.colors.grey;
  }
}

export function statusBadge(status: string): string {
  switch (status) {
    case "LIVE":
      return `${KOS.emoji.live} Live`;
    case "UPCOMING":
      return `${KOS.emoji.upcoming} Upcoming`;
    case "ENDED":
      return `${KOS.emoji.ended} Ended`;
    case "CANCELLED":
      return "Cancelled";
    default:
      return status;
  }
}
