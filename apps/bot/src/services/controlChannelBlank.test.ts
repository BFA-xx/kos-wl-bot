import assert from "node:assert/strict";
import test from "node:test";
import type { Message } from "discord.js";

// .env.example ships CONTROL_CHANNEL_ID="" and config exits the process on an
// invalid value, so a blank one has to mean "not configured". This needs its
// own file because config reads process.env once, at import.
process.env.CONTROL_CHANNEL_ID = "";
const { handleControlMessage } = await import("./controlChannel.js");

test("a blank control channel boots and never wakes the scheduler", () => {
  const reasons: string[] = [];
  const message = {
    channelId: "",
    content: "raffle #202 created",
    author: { id: "1" },
    client: { user: { id: "1" } },
    delete: async () => undefined,
  } as unknown as Message;

  handleControlMessage(message, (reason) => reasons.push(reason));

  assert.deepEqual(reasons, []);
});
