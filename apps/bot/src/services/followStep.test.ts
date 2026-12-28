import assert from "node:assert/strict";
import test from "node:test";
import type { GuildMember } from "discord.js";

/** What the fake database holds, and what the bot wrote to it. */
const state = {
  xLinked: true,
  logs: [] as { metadata: Record<string, unknown> }[],
  follows: true,
  lookups: 0,
  switchedOff: false,
};
const raffle = {
  id: 7,
  guildId: "1",
  status: "LIVE",
  requirements: { tasks: [{ label: "Follow @kos", url: "" }, { label: "Like", url: "https://x.com/kos/status/1" }] },
  eligibleRoles: [],
};

// Supply the same singleton the bot uses, without opening a real connection.
Object.assign(globalThis, {
  prisma: {
    raffle: { findUnique: async () => raffle },
    user: { upsert: async () => ({}), findUnique: async () => null },
    featureFlag: {
      findUnique: async () => (state.switchedOff ? { enabled: false } : null),
    },
    guildConnection: { findUnique: async () => ({ organizationId: "org" }) },
    connectedAccount: {
      findUnique: async () =>
        state.xLinked
          ? {
              id: "x",
              externalId: "42",
              handle: "member",
              accessToken: "token",
              refreshToken: null,
              tokenExpiresAt: new Date(Date.now() + 3_600_000),
            }
          : null,
    },
    log: {
      findMany: async () => state.logs,
      create: async ({ data }: { data: { metadata: Record<string, unknown> } }) =>
        state.logs.push({ metadata: data.metadata }),
    },
    xApiUsageLog: { create: async () => null },
    $queryRaw: async () => [{ reads: 1 }],
    $executeRaw: async () => 1,
  },
});
Object.assign(process.env, {
  X_VERIFY_MODE: "follow_only",
  X_VERIFY_MONTHLY_READ_BUDGET: "100",
  X_CLIENT_ID: "id",
  X_CLIENT_SECRET: "secret",
});
globalThis.fetch = (async () => {
  state.lookups++;
  const connection_status = state.follows ? ["following"] : [];
  return Response.json({ data: { id: "1", username: "kos", connection_status } });
}) as typeof fetch;

const { legacySocialTasks, verifyLegacyRaffleTaskForMember } = await import(
  "./entryService.js"
);
const { buildMissingTaskComponents } = await import(
  "../interactions/buttons.js"
);
const [follow, like] = legacySocialTasks(7, raffle.requirements);

const press = (task: typeof follow, id: string) =>
  verifyLegacyRaffleTaskForMember({
    raffleId: 7,
    index: task!.index,
    hash: task!.hash,
    member: {
      id,
      guild: { id: "1" },
      user: { username: "m", globalName: null, displayAvatarURL: () => "" },
    } as unknown as GuildMember,
  });
const reset = (over: Partial<typeof state> = {}) =>
  Object.assign(state, {
    xLinked: true,
    logs: [],
    follows: true,
    lookups: 0,
    switchedOff: false,
  }, over);

test("Verify on a follow step asks X, and saves that it did", async () => {
  reset();
  assert.deepEqual(await press(follow, "a"), { ok: true, label: "Follow @kos" });
  assert.equal(state.lookups, 1);
  assert.equal(state.logs[0]?.metadata.method, "x_follow_checked");
  // Pressing again reads the saved answer.
  assert.equal((await press(follow, "a")).ok, true);
  assert.equal(state.lookups, 1);
});

test("someone who doesn't follow is told so and can try again", async () => {
  reset({ follows: false });
  const result = await press(follow, "b");
  assert.ok(!result.ok && result.retry);
  assert.match(result.error, /@member isn’t following @kos/u);
  assert.equal(result.retry.needsX, false);
  assert.equal(state.logs.length, 0);
});

test("someone without X connected is asked to connect it", async () => {
  reset({ xLinked: false });
  const result = await press(follow, "c");
  assert.ok(!result.ok && result.retry?.needsX);
  assert.equal(state.lookups, 0);
});

test("a like still takes the member's word", async () => {
  reset({ xLinked: false });
  assert.equal((await press(like, "d")).ok, true);
  assert.equal(state.lookups, 0);
  assert.equal(state.logs[0]?.metadata.method, "discord_click_attest");
});

test("with the admin switch off, a follow takes the member's word", async () => {
  reset({ xLinked: false, switchedOff: true });
  assert.equal((await press(follow, "e")).ok, true);
  assert.equal(state.lookups, 0);
  assert.equal(state.logs[0]?.metadata.method, "discord_click_attest");
});

test("Connect X comes first and stays inside Discord's five rows", () => {
  const steps = Array.from({ length: 6 }, () => follow!);
  const rows = buildMissingTaskComponents(steps, 7, true).map((row) =>
    row.toJSON(),
  );
  assert.equal(rows.length, 5);
  const [connect] = rows[0]!.components as { label: string; url: string }[];
  assert.equal(connect!.label, "Connect X");
  assert.match(connect!.url, /\/me\/raffles\/7\?connect=x$/u);
  assert.equal(buildMissingTaskComponents(steps, 7).length, 5);
});
