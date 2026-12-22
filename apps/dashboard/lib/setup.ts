/**
 * What the setup works out by itself: which channels and roles a team most
 * likely means, and whether the bot may post in a channel. No Discord calls.
 */

export interface RawRole {
  id: string;
  name: string;
  permissions: string;
  position: number;
  managed: boolean;
}

export interface RawChannel {
  id: string;
  name: string;
  /** 0 is a text channel, 5 an announcement channel. */
  type: number;
  position: number;
  permission_overwrites?: {
    id: string;
    /** 0 is for a role, 1 for a member. */
    type: number;
    allow: string;
    deny: string;
  }[];
}

const BIT = {
  administrator: 1n << 3n,
  manageChannels: 1n << 4n,
  manageServer: 1n << 5n,
  view: 1n << 10n,
  send: 1n << 11n,
  embed: 1n << 14n,
  history: 1n << 16n,
  manageRoles: 1n << 28n,
};

/** What the bot needs in a channel, in Discord's own words. */
const NEEDED: [bigint, string][] = [
  [BIT.view, "View Channel"],
  [BIT.send, "Send Messages"],
  [BIT.embed, "Embed Links"],
  [BIT.history, "Read Message History"],
];

function bits(value: string | undefined): bigint {
  try {
    return BigInt(value ?? "0");
  } catch {
    return 0n;
  }
}

/** Server-wide permissions of a member with these roles. */
export function serverPermissions(
  guildId: string,
  roles: RawRole[],
  memberRoleIds: string[],
): bigint {
  return roles
    .filter((role) => role.id === guildId || memberRoleIds.includes(role.id))
    .reduce((sum, role) => sum | bits(role.permissions), 0n);
}

/** What the bot is not allowed to do in a channel but needs to. */
export function missingInChannel(
  channel: RawChannel,
  bot: { id: string; roleIds: string[] },
  guildId: string,
  roles: RawRole[],
): string[] {
  let allowed = serverPermissions(guildId, roles, bot.roleIds);
  if (allowed & BIT.administrator) return [];

  // Discord's order: everyone, then all the roles together, then the member.
  const rules = channel.permission_overwrites ?? [];
  const steps = [
    rules.filter((rule) => rule.type === 0 && rule.id === guildId),
    rules.filter((rule) => rule.type === 0 && bot.roleIds.includes(rule.id)),
    rules.filter((rule) => rule.type === 1 && rule.id === bot.id),
  ];
  for (const step of steps) {
    const deny = step.reduce((sum, rule) => sum | bits(rule.deny), 0n);
    const allow = step.reduce((sum, rule) => sum | bits(rule.allow), 0n);
    allowed = (allowed & ~deny) | allow;
  }
  return NEEDED.filter(([bit]) => !(allowed & bit)).map(([, name]) => name);
}

/** Making a locked channel takes both: one to make it, one to lock it. */
export function canMakeChannels(permissions: bigint): boolean {
  if (permissions & BIT.administrator) return true;
  return Boolean(
    permissions & BIT.manageChannels && permissions & BIT.manageRoles,
  );
}

/** Admins may run raffles anyway, so they need no role of ours. */
export function runsServer(role: RawRole): boolean {
  return Boolean(
    bits(role.permissions) & (BIT.administrator | BIT.manageServer),
  );
}

// Best first. Words are matched whole, so "drawing-tips" is not a draw.
const RAFFLES = [
  ["raffles", "raffle"],
  ["giveaways", "giveaway"],
  ["allowlist", "allowlists", "whitelist", "whitelists", "wl", "al"],
  ["collabs", "drops", "opportunities"],
];
const WINNERS = [
  ["winners", "winner"],
  ["results", "result"],
];
const RAIDS = [["raids", "raid"]];
/** Channels about raffles that are not the place to post one. */
const NOT_A_PLACE =
  /\b(?:chat|log|logs|mod|mods|staff|team|admin|private|test|proof|proofs|submit|wallets?|ticket|tickets|faq|help|support)\b/u;

const words = (name: string) =>
  name
    .toLowerCase()
    .split(/[^\p{L}\p{N}]+/u)
    .filter(Boolean);

function best(
  channels: { id: string; name: string }[],
  wanted: string[][],
  skip: string[][] = [],
): string | null {
  const avoid = new Set(skip.flat());
  for (const group of wanted) {
    const found = channels.find((channel) => {
      const parts = words(channel.name);
      return (
        parts.some((part) => group.includes(part)) &&
        !parts.some((part) => avoid.has(part)) &&
        !NOT_A_PLACE.test(parts.join(" "))
      );
    });
    if (found) return found.id;
  }
  return null;
}

/**
 * The channels a team most likely means. Where its latest raffles went beats
 * any guess from a name.
 */
export function guessChannels(
  channels: { id: string; name: string }[],
  usedBefore: string | null = null,
): { raffle: string | null; winners: string | null; raids: string | null } {
  const used = channels.some((channel) => channel.id === usedBefore)
    ? usedBefore
    : null;
  return {
    raffle: used ?? best(channels, RAFFLES, [...WINNERS, ...RAIDS]),
    winners: best(channels, WINNERS),
    raids: best(channels, RAIDS),
  };
}

const TEAM_WORDS =
  /^(?:mods?|moderators?|staff|team|core|collabs?|managers?|admins?|founders?|council)$/u;
/** Roles for people the team works with, not people on it. */
const NOT_THE_TEAM =
  /^(?:former|ex|trial|steam|bots?|muted|partners?|collaborators?|applicants?)$/u;

/** Roles that sound like the team and can't run raffles yet. */
export function guessTeamRoles(roles: RawRole[]): string[] {
  return roles
    .filter((role) => {
      const parts = words(role.name);
      return (
        !runsServer(role) &&
        parts.some((part) => TEAM_WORDS.test(part)) &&
        !parts.some((part) => NOT_THE_TEAM.test(part))
      );
    })
    .slice(0, 5)
    .map((role) => role.id);
}
