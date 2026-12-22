import { describe, expect, it } from "vitest";
import {
  canMakeChannels,
  guessChannels,
  guessTeamRoles,
  missingInChannel,
  serverPermissions,
  type RawChannel,
  type RawRole,
} from "./setup";

const GUILD = "1";
const VIEW = 1n << 10n;
const SEND = 1n << 11n;
const EMBED = 1n << 14n;
const HISTORY = 1n << 16n;
const ALL = VIEW | SEND | EMBED | HISTORY;

const role = (id: string, name: string, permissions = 0n): RawRole => ({
  id,
  name,
  permissions: String(permissions),
  position: 1,
  managed: false,
});
const channel = (
  overwrites: [id: string, type: number, allow: bigint, deny: bigint][] = [],
): RawChannel => ({
  id: "50",
  name: "raffles",
  type: 0,
  position: 0,
  permission_overwrites: overwrites.map(([id, type, allow, deny]) => ({
    id,
    type,
    allow: String(allow),
    deny: String(deny),
  })),
});
const named = (...names: string[]) =>
  names.map((name, index) => ({ id: String(index + 1), name }));

describe("missingInChannel", () => {
  const bot = { id: "99", roleIds: ["2"] };
  const roles = [role(GUILD, "@everyone", VIEW), role("2", "KOS", ALL)];

  it("is empty when the bot's role covers everything", () => {
    expect(missingInChannel(channel(), bot, GUILD, roles)).toEqual([]);
  });

  it("names what a private channel takes away", () => {
    expect(
      missingInChannel(channel([[GUILD, 0, 0n, VIEW]]), bot, GUILD, roles),
    ).toEqual(["View Channel"]);
  });

  it("lets the bot's own role win over everyone", () => {
    expect(
      missingInChannel(
        channel([
          [GUILD, 0, 0n, VIEW | SEND],
          ["2", 0, VIEW | SEND, 0n],
        ]),
        bot,
        GUILD,
        roles,
      ),
    ).toEqual([]);
  });

  it("lets a rule for the bot itself win over its roles", () => {
    expect(
      missingInChannel(
        channel([
          ["2", 0, SEND, 0n],
          ["99", 1, 0n, SEND],
        ]),
        bot,
        GUILD,
        roles,
      ),
    ).toEqual(["Send Messages"]);
  });

  it("ignores rules for roles the bot does not have", () => {
    expect(
      missingInChannel(channel([["7", 0, 0n, ALL]]), bot, GUILD, roles),
    ).toEqual([]);
  });

  it("never stops an administrator", () => {
    expect(
      missingInChannel(channel([[GUILD, 0, 0n, ALL]]), bot, GUILD, [
        role("2", "KOS", 1n << 3n),
      ]),
    ).toEqual([]);
  });
});

describe("canMakeChannels", () => {
  it("needs both channels and roles", () => {
    expect(canMakeChannels(1n << 4n)).toBe(false);
    expect(canMakeChannels((1n << 4n) | (1n << 28n))).toBe(true);
    expect(canMakeChannels(1n << 3n)).toBe(true);
  });

  it("reads them from the bot's roles only", () => {
    const roles = [role(GUILD, "@everyone"), role("8", "Admin", 1n << 3n)];
    expect(canMakeChannels(serverPermissions(GUILD, roles, []))).toBe(false);
    expect(canMakeChannels(serverPermissions(GUILD, roles, ["8"]))).toBe(true);
  });
});

describe("guessChannels", () => {
  it("finds them behind emoji and separators", () => {
    expect(
      guessChannels(named("general", "🎟│raffles", "🏆・winners", "⚔️-raids")),
    ).toEqual({ raffle: "2", winners: "3", raids: "4" });
  });

  it("does not take the winners or a staff channel for raffles", () => {
    expect(
      guessChannels(named("raffle-winners", "raffle-logs", "giveaways")),
    ).toEqual({ raffle: "3", winners: "1", raids: null });
  });

  it("goes by the best name, not the first channel", () => {
    expect(guessChannels(named("wl-info", "raffle")).raffle).toBe("2");
  });

  it("matches whole words only", () => {
    expect(guessChannels(named("rafflesia", "walls", "general"))).toEqual({
      raffle: null,
      winners: null,
      raids: null,
    });
  });

  it("prefers where raffles already go, if it still exists", () => {
    const channels = named("raffles", "alpha");
    expect(guessChannels(channels, "2").raffle).toBe("2");
    expect(guessChannels(channels, "404").raffle).toBe("1");
  });
});

describe("guessTeamRoles", () => {
  it("offers helpers who can't run raffles yet", () => {
    expect(
      guessTeamRoles([
        role("1", "Founder", 1n << 3n),
        role("2", "🛡 Moderator"),
        role("3", "Collab Manager"),
        role("4", "Holder"),
        role("5", "Trial Mod"),
        role("6", "Partner Team"),
        role("7", "Steam"),
      ]),
    ).toEqual(["2", "3"]);
  });
});
