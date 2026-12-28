import assert from "node:assert/strict";
import { afterEach, beforeEach, test } from "node:test";
import { checkFollowStep } from "./follow-step.js";
import { FOLLOW_CHECKED, FOLLOW_UNCHECKED } from "./raffle-steps.js";

const realFetch = globalThis.fetch;
const realEnv = { ...process.env };
let user = 0;
let calls: string[] = [];

/** Answers as X does. A step is `[status, body]`, one per request. */
function xAnswers(...answers: [number, unknown][]) {
  calls = [];
  globalThis.fetch = (async (url: string | URL | Request) => {
    calls.push(String(url));
    const [status, body] = answers[Math.min(calls.length, answers.length) - 1]!;
    return new Response(JSON.stringify(body), { status });
  }) as typeof fetch;
}
const looksUp = (...connection_status: string[]): [number, unknown] => [
  200,
  { data: { id: "1", username: "target", connection_status } },
];

function database(account: { expired?: boolean } | null = {}) {
  const row = account && {
    externalId: "42",
    handle: "member",
    accessToken: "token",
    refreshToken: "refresh",
    tokenExpiresAt: new Date(Date.now() + (account.expired ? -1 : 1) * 3_600_000),
  };
  const db: Record<string, unknown> = {
    connectedAccount: { findUnique: async () => row, update: async () => row },
    guildConnection: { findUnique: async () => ({ organizationId: "org" }) },
    featureFlag: { findUnique: async () => null },
    xApiUsageLog: { create: async () => null },
    xVerifyBudget: {
      upsert: async () => ({ reads: 1 }),
      update: async () => ({ reads: 1 }),
      updateMany: async () => ({ count: 1 }),
      findUnique: async () => ({ reads: 1 }),
    },
    $executeRaw: async () => 1,
    $queryRaw: async () => [{ reads: 1 }],
  };
  db.$transaction = async (run: (tx: unknown) => unknown) => run(db);
  return db as never;
}

const check = (db: never, userId = `u${++user}`) =>
  checkFollowStep(db, { userId, targetHandle: "target", raffleId: 7, guildId: "1" });

beforeEach(() => {
  Object.assign(process.env, {
    X_VERIFY_MODE: "follow_only",
    X_VERIFY_MONTHLY_READ_BUDGET: "100",
    X_CLIENT_ID: "id",
    X_CLIENT_SECRET: "secret",
    X_RECHECK_COOLDOWN_SECONDS: "60",
  });
  delete process.env.WALLET_ENCRYPTION_KEY;
});
afterEach(() => {
  globalThis.fetch = realFetch;
  process.env = { ...realEnv };
});

test("a real follow, or a request to a private account, passes", async () => {
  for (const status of ["following", "follow_request_sent"]) {
    xAnswers(looksUp(status));
    const result = await check(database());
    assert.equal(result.ok && result.method, FOLLOW_CHECKED, status);
  }
});

test("not following is a no that names both accounts, then has to wait", async () => {
  xAnswers(looksUp());
  const first = await check(database(), "waits");
  assert.ok(!first.ok);
  assert.match(first.reason, /@member isn’t following @target/u);
  assert.equal(first.action, null);

  const again = await check(database(), "waits");
  assert.ok(!again.ok);
  assert.match(again.reason, /Try again in \d+s/u);
  assert.equal(calls.length, 1, "asking again straight away must not cost a read");
});

test("two presses at once make one request", async () => {
  xAnswers(looksUp("following"));
  const db = database();
  const [one, two] = await Promise.all([check(db, "twice"), check(db, "twice")]);
  assert.deepEqual([one.ok, two.ok], [true, false]);
  assert.equal(calls.length, 1);
});

test("no X account, or a connection X refuses, asks for one", async () => {
  xAnswers([400, { error: "invalid_request" }]);
  for (const db of [database(null), database({ expired: true })]) {
    const result = await check(db);
    assert.ok(!result.ok);
    assert.equal(result.action, "link_x");
  }
});

test("a problem at X or with our app never keeps a member out", async () => {
  const lookups: [number, unknown][] = [
    [500, {}],
    [429, {}],
    [403, { title: "Forbidden" }],
    [402, { title: "CreditsDepleted" }],
    [200, { errors: [{ detail: "Could not find user" }] }],
    [200, { data: { id: "1", username: "target" } }],
  ];
  for (const answer of lookups) {
    xAnswers(answer);
    const result = await check(database());
    assert.equal(result.ok && result.method, FOLLOW_UNCHECKED, `${answer[0]}`);
  }
  // Renewing the connection: an outage, and our own secret turned away.
  for (const status of [503, 401]) {
    xAnswers([status, {}]);
    const result = await check(database({ expired: true }));
    assert.equal(result.ok && result.method, FOLLOW_UNCHECKED, `renew ${status}`);
  }
});
