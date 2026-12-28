import assert from "node:assert/strict";
import test from "node:test";
import {
  FOLLOW_CHECKED,
  FOLLOW_UNCHECKED,
  followStepHandle,
  raffleStepDone,
  raffleStepUrl,
} from "./raffle-steps.js";

const follow = (name: string) =>
  `https://twitter.com/intent/follow?screen_name=${name}`;

test("works out the X link when a follow step has none", () => {
  for (const label of [
    "Follow @MatheonAI",
    "follow @MatheonAI on X",
    "👉 Follow @MatheonAI on Twitter!",
    "Please follow @MatheonAI.",
    "Follow @MatheonAI: undefined",
    "Follow: @MatheonAI",
    "Follow https://x.com/MatheonAI?s=11",
    "Follow us on X: https://x.com/MatheonAI",
  ])
    assert.equal(raffleStepUrl(label, ""), follow("MatheonAI"), label);
});

test("keeps the link a team saved", () => {
  assert.equal(
    raffleStepUrl("Follow @MatheonAI", " https://x.com/other "),
    "https://x.com/other",
  );
});

test("never guesses", () => {
  for (const label of [
    "Follow @MatheonAI on Telegram",
    "Follow @matheon.ai",
    "Follow @MatheonAI and @poonksfun",
    "Follow @averyveryverylongname",
    "Follow MatheonAI",
    "Comment @MatheonAI under this post",
    "Like",
  ])
    assert.equal(raffleStepUrl(label), null, label);
});

test("finds the account in the ways teams write a follow step", () => {
  const steps: [string, string | null][] = [
    ["Follow @MatheonAI", null],
    ["Follow: @MatheonAI", ""],
    ["follow @MatheonAI: undefined", null],
    ["Follow @MatheonAI", follow("MatheonAI")],
    ["Step 1", "https://x.com/intent/follow?screen_name=MatheonAI"],
    ["Follow", "https://x.com/MatheonAI"],
    ["FOLLOW", "https://www.twitter.com/@MatheonAI/"],
    ["CONNECT X & FOLLOW", "https://x.com/MatheonAI?s=21"],
    ["Follow Matheon", "https://mobile.twitter.com/MatheonAI"],
    ["Follow https://x.com/MatheonAI?s=11", null],
  ];
  for (const [label, url] of steps)
    assert.equal(followStepHandle(label, url), "MatheonAI", `${label} ${url}`);
});

test("checks the account members are sent to, not the one in the words", () => {
  assert.equal(followStepHandle("Follow @one", "https://x.com/two"), "two");
});

test("leaves every other step alone", () => {
  const steps: [string, string | null][] = [
    ["Like", "https://twitter.com/intent/like?tweet_id=1"],
    ["Retweet", "https://twitter.com/intent/retweet?tweet_id=1"],
    ["Follow and like", "https://x.com/MatheonAI/status/1"],
    ["Visit our page", "https://x.com/MatheonAI"],
    ["Follow", "https://x.com/home"],
    ["Follow", "https://x.com/i/communities/1"],
    ["Follow @MatheonAI", "https://t.me/MatheonAI"],
    ["Follow @MatheonAI", "https://x.com.example.org/MatheonAI"],
    ["Follow @MatheonAI on Telegram", null],
    ["Unfollow", "https://x.com/MatheonAI"],
    ["Follow https://x.com/one and https://x.com/two", null],
    ["Follow", "not a link"],
  ];
  for (const [label, url] of steps)
    assert.equal(followStepHandle(label, url), null, `${label} ${url}`);
});

test("a follow step needs a check for this raffle while follows are checked", () => {
  const step = { key: "legacy:7:0:a", sharedKey: "url:a", followHandle: "a" };
  const log = (taskKey: string, method: string) => [
    { metadata: { taskKey, sharedTaskKey: "url:a", method } },
  ];
  assert.equal(raffleStepDone(step, log(step.key, FOLLOW_CHECKED), true), true);
  assert.equal(raffleStepDone(step, log(step.key, FOLLOW_UNCHECKED), true), true);
  // Taken on trust, or checked for another raffle.
  assert.equal(raffleStepDone(step, log(step.key, "click_attest"), true), false);
  assert.equal(raffleStepDone(step, log("legacy:6:0:a", FOLLOW_CHECKED), true), false);
  assert.equal(raffleStepDone(step, [{ metadata: null }], true), false);
});

test("other steps, and follows while checks are off, work as before", () => {
  const follow = { key: "legacy:7:0:a", sharedKey: "url:a", followHandle: "a" };
  const like = { ...follow, followHandle: null };
  const earlier = [
    { metadata: { taskKey: "legacy:6:0:a", sharedTaskKey: "url:a", method: "click_attest" } },
  ];
  assert.equal(raffleStepDone(like, earlier, true), true);
  assert.equal(raffleStepDone(follow, earlier, false), true);
  assert.equal(raffleStepDone({ ...like, sharedKey: null }, earlier, true), false);
});
