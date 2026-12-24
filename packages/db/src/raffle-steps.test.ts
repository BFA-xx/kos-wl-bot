import assert from "node:assert/strict";
import test from "node:test";
import { raffleStepUrl } from "./raffle-steps.js";

const follow = (name: string) =>
  `https://twitter.com/intent/follow?screen_name=${name}`;

test("works out the X link when a follow step has none", () => {
  for (const label of [
    "Follow @MatheonAI",
    "follow @MatheonAI on X",
    "👉 Follow @MatheonAI on Twitter!",
    "Please follow @MatheonAI.",
    "Follow @MatheonAI: undefined",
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
