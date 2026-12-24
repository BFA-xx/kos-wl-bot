import assert from "node:assert/strict";
import test from "node:test";
import { asCard } from "./card.js";
import { buildProofEmbed } from "./proofEmbed.js";
import { buildWinnerPosts, type WinnerPostData } from "./winnerPost.js";

const base: WinnerPostData = {
  id: 60,
  communityName: "KOS",
  projectName: "NUTSY",
  title: "GTD WL",
  spots: 3,
  endedAt: new Date("2026-07-11T20:15:00.000Z"),
  winners: [{ userId: "123456789" }],
  drawSeedHash: "abc123",
  bannerUrl: "https://mazli.xyz/banner.png",
  pageUrl: "https://mazli.xyz/r/kos-x-nutsy-60",
};

const winners = (count: number) =>
  Array.from({ length: count }, (_, at) => ({
    userId: String(1_100_000_000_000_000_000n + BigInt(at)),
  }));

/** Every piece of a post, checked by discord.js the way it is when sent. */
const written = (data: WinnerPostData) =>
  buildWinnerPosts(data).map((post) => ({
    ...post,
    json: JSON.stringify(
      asCard(post.components).components.map((c) => c.toJSON()),
    ),
  }));

test("the results name the community, the project and each winner once", () => {
  const [post, ...more] = written({ ...base, entryCount: 19 });
  assert.equal(more.length, 0);
  assert.match(post!.json, /KOS/);
  assert.match(post!.json, /NUTSY winners/);
  assert.match(post!.json, /19 entries/);
  assert.equal(post!.json.split("<@123456789>").length, 2);
  assert.deepEqual(post!.notify, ["123456789"]);
  assert.match(post!.json, /https:\/\/mazli\.xyz\/r\/kos-x-nutsy-60/);
});

test("any number of winners fits, and each is notified exactly once", () => {
  for (const count of [0, 1, 36, 80, 81, 100, 250]) {
    const posts = written({ ...base, winners: winners(count) });
    assert.deepEqual(
      posts.flatMap((post) => post.notify),
      winners(count).map((winner) => winner.userId),
    );
    for (const post of posts) {
      assert.ok(post.notify.length <= 100, "Discord's limit per message");
      const said = [...post.json.matchAll(/"content":"((?:[^"\\]|\\.)*)"/gu)];
      assert.ok(said.reduce((sum, [, part]) => sum + part!.length, 0) <= 4000);
    }
    assert.equal(
      posts.filter((post) => post.json.includes("View raffle")).length,
      1,
    );
  }
});

test("the draw commitment is shown in full when there is no page for it", () => {
  assert.doesNotMatch(written(base)[0]!.json, /abc123/);
  assert.match(written({ ...base, pageUrl: null })[0]!.json, /abc123/);
});

test("private completion posts omit entry totals without a placeholder", () => {
  const proof = buildProofEmbed({
    id: 60,
    projectName: "NUTSY",
    startAt: new Date("2026-07-11T19:15:00.000Z"),
    endAt: new Date("2026-07-11T20:15:00.000Z"),
    winnerCount: 1,
    messageLink: null,
    drawSeedHash: "abc123",
  }).toJSON();
  const all = written(base)[0]!.json + JSON.stringify(proof);

  assert.doesNotMatch(all, /entries|entry/i);
  assert.doesNotMatch(all, /private|hidden/i);
});
