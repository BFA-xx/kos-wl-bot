import { type MessageEditOptions, RESTJSONErrorCodes } from "discord.js";

interface PostChannel {
  messages: {
    edit(messageId: string, options: MessageEditOptions): Promise<unknown>;
  };
}

/** The post was deleted, or its channel is closed to the bot. */
const OUT_OF_REACH = new Set<unknown>([
  RESTJSONErrorCodes.UnknownMessage,
  RESTJSONErrorCodes.UnknownChannel,
  RESTJSONErrorCodes.MissingAccess,
]);

/**
 * Edit one of the bot's own posts without fetching it first. Fetching needs
 * Read Message History, which some servers deny; editing its own post doesn't.
 * Resolves false when the post is out of reach, so trying again won't help.
 */
export async function editOwnPost(
  channel: PostChannel,
  messageId: string,
  options: MessageEditOptions,
): Promise<boolean> {
  try {
    await channel.messages.edit(messageId, options);
    return true;
  } catch (err) {
    if (OUT_OF_REACH.has((err as { code?: unknown } | null)?.code)) {
      return false;
    }
    throw err;
  }
}
