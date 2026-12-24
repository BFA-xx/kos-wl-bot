import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import test from "node:test";
import { legacySocialTasks } from "../services/entryService.js";
import { buildRafflePost, type RafflePostData } from "./rafflePost.js";

const label = "Follow @MatheonAI";
const requirements = { tasks: [{ label }] };
const link = "https://twitter.com/intent/follow?screen_name=MatheonAI";
const savedHash = createHash("sha1")
  .update(`${label}\n`)
  .digest("hex")
  .slice(0, 12);

const base: RafflePostData = {
  id: 387,
  projectName: "MatheonAI",
  title: "Code",
  description: "Free early supporter codes.",
  spots: 10,
  status: "LIVE",
  startPing: "everyone",
  roleMatchMode: "ANY",
  startAt: new Date("2026-12-24T08:51:00.000Z"),
  endAt: new Date("2026-12-25T02:51:00.000Z"),
  entryCount: 40,
  hideEntries: false,
  holdResults: false,
  resultsPublishedAt: null,
  bannerUrl: "https://mazli.xyz/banner.png",
  externalUrl: "https://matheon.ai",
  requirements,
  createdByName: "big__ohms",
  eligibleRoles: [],
};

type Part = { type: number; content?: string; components?: Part[] };

/** The post as discord.js checks and sends it. */
const written = (change: Partial<RafflePostData> = {}) => {
  const parts = buildRafflePost({ ...base, ...change }).map(
    (part) => part.toJSON() as unknown as Part,
  );
  const all: Part[] = [];
  const walk = (list: Part[]) => {
    for (const part of list) {
      all.push(part);
      walk(part.components ?? []);
      const { accessory } = part as { accessory?: Part };
      if (accessory) walk([accessory]);
    }
  };
  walk(parts);
  return {
    count: all.length,
    said: all.map((part) => part.content ?? "").join("\n"),
    json: JSON.stringify(parts),
    firstText: parts[0]!.content,
  };
};

test("a follow step without a link still opens X and can be verified", () => {
  const post = written();
  assert.ok(post.said.includes(`[Follow @MatheonAI](${link})`));
  // Buttons on posts already in Discord carry this hash.
  assert.ok(post.json.includes(savedHash));
});

test("the entry check offers the same link and keeps the saved key", () => {
  const [task] = legacySocialTasks(387, requirements);
  assert.equal(task?.url, link);
  assert.equal(task?.hash, savedHash);
  assert.equal(task?.sharedKey, null);
});

test("the ping leads the post, and typed text can't ping a server", () => {
  const post = written({
    startPing: "here",
    projectName: "@everyone",
    description: "hello @everyone and @here",
  });
  assert.match(post.firstText ?? "", /@here$/);
  assert.equal(post.said.split("@everyone").length, 1);
  assert.equal(post.said.split("@here").length, 2);
});

test("hidden entries leave no trace on the post", () => {
  const open = { endAt: new Date(Date.now() + 3_600_000) };
  assert.match(written(open).said, /\*\*Entries\*\* {2}40 · about 25% odds/);
  assert.doesNotMatch(written({ status: "ENDED" }).said, /Entries|odds/);
  assert.doesNotMatch(
    written({ ...open, hideEntries: true }).said,
    /entries|odds|hidden/i,
  );
});

test("each state says what is happening and offers only what works", () => {
  const upcoming = written({ status: "UPCOMING" });
  assert.match(upcoming.said, /\*\*Opens\*\*/);
  assert.match(upcoming.json, /Not open yet/);
  assert.match(upcoming.said, /Follow @MatheonAI/);
  assert.doesNotMatch(upcoming.json, /"Verify"|"Leave"/);

  const ended = written({ status: "ENDED" });
  assert.match(ended.json, /Raffle ended/);
  assert.doesNotMatch(ended.json, /How to enter|"Verify"|"Leave"/);

  const held = written({ status: "ENDED", holdResults: true });
  assert.match(held.said, /The team is reviewing them/);
  assert.match(written({ status: "CANCELLED" }).json, /Raffle cancelled/);
});

test("names are shown as typed, not as formatting", () => {
  const post = written({ projectName: "**big** [x](https://a.b)" });
  assert.ok(post.said.includes("# \\*\\*big\\*\\*"));
  assert.ok(post.said.includes("Hosted by big\\_\\_ohms"));
});

test("the fullest raffle stays within Discord's limits", () => {
  const post = written({
    projectName: "P".repeat(300),
    title: "T".repeat(300),
    description: "word ".repeat(1000),
    externalUrl: `https://a.b/${"x".repeat(280)}`,
    eligibleRoles: Array.from({ length: 60 }, (_, at) => ({
      roleId: String(1_100_000_000_000_000_000n + BigInt(at)),
      roleName: "role",
    })),
    requirements: {
      minAccountAgeDays: 30,
      minServerAgeDays: 7,
      minMessages: 50,
      requiredRoleIds: Array.from({ length: 30 }, () => "1100000000000000000"),
      requiredReaction: true,
      tasks: Array.from({ length: 12 }, (_, at) => ({
        label: `Step ${at} ${"s".repeat(200)}`,
        url: `https://a.b/${"y".repeat(230)}`,
      })),
    },
  });
  assert.ok(post.said.length <= 4000, `${post.said.length} characters`);
  assert.ok(post.count <= 40, `${post.count} parts`);
});
