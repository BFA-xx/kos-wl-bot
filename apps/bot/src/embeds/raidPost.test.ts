import assert from "node:assert/strict";
import test from "node:test";
import { RaidStatus } from "@kos/db";
import {
  buildRaidPost,
  buildRaidSummary,
  raidMentions,
  type RaidPostData,
} from "./raidPost.js";

const base: RaidPostData = {
  title: "Launch push",
  tweetUrls: ["https://x.com/kos/status/100"],
  instructions: "Leave a thoughtful comment.",
  endAt: new Date("2026-07-28T12:00:00.000Z"),
  status: RaidStatus.LIVE,
  startPing: "everyone",
  announcementMessage: "Let's go.",
  rewardRoleId: "123456789012345678",
  rewardRoleName: "Raid Participant",
  participantLimit: 50,
  allowMultipleSubmissions: false,
  validParticipantCount: 7,
};

const written = (change: Partial<RaidPostData> = {}) => {
  const parts = buildRaidPost({ ...base, ...change }).map((part) =>
    part.toJSON(),
  );
  const json = JSON.stringify(parts);
  const texts: string[] = [];
  JSON.parse(json, (key, value) => {
    if (key === "content") texts.push(value as string);
    return value as unknown;
  });
  const said = texts.join("\n");
  return { json, said, first: (parts[0] as { content?: string }).content };
};

test("a live raid says what to do, by when, and for what", () => {
  const { json, said, first } = written();
  assert.equal(first, "**Launch push** raid is open @everyone\nLet's go.");
  assert.match(said, /# Launch push/);
  assert.match(said, /Leave a thoughtful comment\./);
  assert.match(said, /\*\*Ends\*\*/);
  assert.match(said, /<@&123456789012345678>/);
  assert.match(said, /7 of 50/);
  assert.match(said, /How to take part/);
  assert.match(json, /https:\/\/x\.com\/kos\/status\/100/);
});

test("raid start ping matches raffle hosting choices", () => {
  assert.deepEqual(raidMentions("everyone"), { parse: ["everyone"] });
  assert.deepEqual(raidMentions("here"), { parse: ["everyone"] });
  assert.deepEqual(raidMentions("none"), { parse: [] });
  assert.match(written({ startPing: "here" }).first!, /@here/);
  assert.equal(written({ startPing: "none" }).first, "Let's go.");
  assert.equal(
    written({ startPing: "none", announcementMessage: null }).first,
    undefined,
  );
});

test("text people type can't ping more than the raid was set to", () => {
  const { said } = written({
    startPing: "here",
    title: "@everyone",
    instructions: "@everyone",
    announcementMessage: "@everyone",
  });
  assert.ok(!said.includes("@everyone"));
});

test("a raid that is over stops asking for proof", () => {
  const ended = written({ status: RaidStatus.ENDED });
  assert.match(ended.said, /Raid ended/);
  assert.doesNotMatch(ended.said, /How to take part|@everyone|is open/);

  const cancelled = written({ status: RaidStatus.CANCELLED });
  assert.match(cancelled.said, /This raid was cancelled/);
  assert.doesNotMatch(cancelled.said, /Leave a thoughtful|Reward|@everyone/);
});

test("the longest raid stays within Discord's limits", () => {
  const { said, json } = written({
    title: "T".repeat(300),
    instructions: "word ".repeat(1500),
    announcementMessage: "word ".repeat(600),
    tweetUrls: Array.from({ length: 12 }, (_, at) => `https://x.com/a/${at}`),
  });
  assert.ok(said.length <= 4000, `${said.length} characters`);
  assert.equal(json.split("Open post").length - 1, 5);
});

test("the team's summary leaves out what didn't happen", () => {
  const summary = (failed: number, pending: number) =>
    JSON.stringify(
      buildRaidSummary({
        title: "Launch push",
        counts: {
          total: 9,
          valid: 7,
          invalid: 0,
          pending,
          duplicate: 0,
          assigned: 7 - failed,
          failed,
        },
      }).map((part) => part.toJSON()),
    );
  assert.match(summary(0, 0), /7 of 9 who took part/);
  assert.doesNotMatch(summary(0, 0), /failed|review|Turned down|Duplicates/i);
  assert.match(summary(2, 0), /Reward failed/);
  assert.match(summary(0, 2), /Waiting for your review/);
});
