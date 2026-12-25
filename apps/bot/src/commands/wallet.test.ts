import assert from "node:assert/strict";
import test from "node:test";
import type { ChatInputCommandInteraction } from "discord.js";

const wallet = (userId: string, address: string) => ({
  userId,
  chain: "ETHEREUM",
  address,
  updatedAt: new Date("2026-12-01T10:00:00Z"),
  user: { username: userId },
});

/** Three members of Mazli. Only "ana" and "ben" have won in server "one". */
const SAVED = [
  wallet("ana", "0xana"),
  wallet("cleo", "0xcleo"),
  wallet("dede", "0xdede"),
];
const winner = (
  guildId: string,
  raffleId: number,
  userId: string,
  replaced = false,
) => ({
  guildId,
  raffleId,
  userId,
  username: userId,
  position: 1,
  replaced,
  wallet: null,
  raffle: { projectName: `Project ${raffleId}`, walletChains: ["ETHEREUM"] },
});
const WINNERS = [
  winner("one", 1, "ana"),
  winner("one", 2, "ben"),
  winner("one", 3, "dede", true),
  winner("two", 4, "cleo"),
];
const logs: { action: string; guildId: string; actorId: string }[] = [];

// Supply the same singleton the bot uses, without opening a real connection.
Object.assign(globalThis, {
  prisma: {
    guild: { findUnique: async () => ({ managerRoleIds: [] }) },
    walletProfile: {
      findMany: async (args?: { where?: { userId?: { in: string[] } } }) => {
        const ids = args?.where?.userId?.in;
        return SAVED.filter((row) => !ids || ids.includes(row.userId));
      },
    },
    winner: {
      findMany: async ({
        where,
      }: {
        where: { replaced: boolean; raffle: { guildId: string } };
      }) =>
        WINNERS.filter(
          (row) =>
            row.replaced === where.replaced &&
            row.guildId === where.raffle.guildId,
        ),
    },
    log: {
      create: async ({ data }: { data: (typeof logs)[number] }) =>
        logs.push(data),
    },
  },
});

/** Runs /wallet export as someone in this server and returns what they get. */
async function download(guildId: string, manager = true) {
  const { walletCommand } = await import("./wallet.js");
  const replies: {
    content?: string;
    files?: { attachment: Buffer }[];
  }[] = [];
  const reply = async (answer: string | (typeof replies)[number]) => {
    replies.push(typeof answer === "string" ? { content: answer } : answer);
  };
  await walletCommand.execute({
    guildId,
    guild: { ownerId: "owner" },
    user: { id: "asker" },
    inGuild: () => true,
    memberPermissions: { has: () => manager },
    member: { roles: [] },
    options: { getSubcommand: () => "export" },
    deferReply: async () => undefined,
    reply,
    editReply: reply,
  } as unknown as ChatInputCommandInteraction);
  const last = replies.at(-1)!;
  return {
    content: last.content,
    file: last.files?.[0]?.attachment.toString("utf8"),
  };
}

test("a server downloads only its own current winners' wallets", async () => {
  const { content, file } = await download("one");

  assert.match(file!, /0xana/);
  // Won here but has no wallet yet: listed, so the team can chase it.
  assert.match(file!, /ben/);
  // Won in another server, and replaced in this one.
  assert.doesNotMatch(file!, /cleo|dede/);
  assert.equal(content, "This server's winners: 2. Without a wallet yet: 1.");
  assert.deepEqual(
    logs.map(({ action, guildId, actorId }) => [action, guildId, actorId]),
    [["WALLET_EXPORT", "one", "asker"]],
  );
});

test("a server where nobody has won gets no wallets at all", async () => {
  const { content, file } = await download("new");

  assert.equal(file, undefined);
  assert.equal(content, "Nobody has won a raffle in this server yet.");
});

test("only managers can download", async () => {
  const { content, file } = await download("one", false);

  assert.equal(file, undefined);
  assert.equal(content, "Only managers can export wallets.");
});
