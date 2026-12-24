import assert from "node:assert/strict";
import test, { type TestContext } from "node:test";
import type { Client } from "discord.js";
import { editOwnPost } from "../utils/ownPost.js";

const raffle = {
  id: 387,
  projectName: "Matheon",
  title: "GTD",
  description: null,
  bannerUrl: null,
  externalUrl: null,
  spots: 8,
  status: "ENDED",
  entryCount: 3,
  hideEntries: true,
  requireWallet: false,
  collectWallets: false,
  walletChains: [],
  startAt: new Date("2026-12-23T09:00:00Z"),
  endAt: new Date("2026-12-24T09:00:00Z"),
  requirements: null,
  roleMatchMode: "ANY",
  eligibleRoles: [],
  startPing: "none",
  channelId: "1",
  messageId: "2",
};

// Supply the same singleton the bot uses, without opening a real connection.
Object.assign(globalThis, {
  prisma: { raffle: { findUnique: async () => raffle } },
});

const discordError = (code: number) => Object.assign(new Error("no"), { code });

/** A channel that takes posts but, like PRX's, won't let the bot read them. */
function closedChannel(t: TestContext, failure?: number) {
  return {
    isTextBased: () => true,
    isDMBased: () => false,
    messages: {
      fetch: t.mock.fn(async () => {
        throw discordError(50001);
      }),
      edit: t.mock.fn(async (_id: string, _options: unknown) => {
        if (failure) throw discordError(failure);
      }),
    },
  };
}

async function refresh(channel: ReturnType<typeof closedChannel>) {
  const { refreshRaffleMessage } = await import("./raffleService.js");
  const client = { channels: { fetch: async () => channel } };
  return refreshRaffleMessage(client as unknown as Client, raffle.id);
}

test("a raffle post updates where the bot can't read message history", async (t) => {
  const channel = closedChannel(t);
  assert.equal(await refresh(channel), true);
  assert.equal(channel.messages.fetch.mock.callCount(), 0);
  assert.equal(channel.messages.edit.mock.calls[0]?.arguments[0], "2");
});

test("a deleted raffle post is let go, and a hiccup is tried again", async (t) => {
  assert.equal(await refresh(closedChannel(t, 10008)), true);
  assert.equal(await refresh(closedChannel(t, 500)), false);
});

test("editing an own post says when it is out of reach", async (t) => {
  assert.equal(await editOwnPost(closedChannel(t), "2", {}), true);
  for (const code of [10003, 10008, 50001]) {
    assert.equal(await editOwnPost(closedChannel(t, code), "2", {}), false);
  }
  await assert.rejects(editOwnPost(closedChannel(t, 50013), "2", {}));
});
