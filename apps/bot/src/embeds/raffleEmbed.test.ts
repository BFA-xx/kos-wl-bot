import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import test from "node:test";
import { legacySocialTasks } from "../services/entryService.js";
import { buildRaffleComponents, type RaffleEmbedData } from "./raffleEmbed.js";

const label = "Follow @MatheonAI";
const requirements = { tasks: [{ label }] };
const link = "https://twitter.com/intent/follow?screen_name=MatheonAI";
const savedHash = createHash("sha1")
  .update(`${label}\n`)
  .digest("hex")
  .slice(0, 12);

test("a follow step without a link still gets a button that opens X", () => {
  const rows = buildRaffleComponents({
    id: 387,
    status: "LIVE",
    requirements,
  } as unknown as RaffleEmbedData).map((row) => row.toJSON().components);
  assert.equal(rows.length, 3);
  assert.equal((rows[1]![0] as { url: string }).url, link);
  // Buttons on posts already in Discord carry this hash.
  assert.ok(
    (rows[2]![0] as { custom_id: string }).custom_id.includes(savedHash),
  );
});

test("the entry check offers the same link and keeps the saved key", () => {
  const [task] = legacySocialTasks(387, requirements);
  assert.equal(task?.url, link);
  assert.equal(task?.hash, savedHash);
  assert.equal(task?.sharedKey, null);
});
