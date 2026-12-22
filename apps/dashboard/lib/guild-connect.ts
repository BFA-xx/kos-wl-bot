import { prisma } from "@/lib/db";
import { AccessError, logAudit } from "@/lib/access";
import { getValidAccessToken } from "@/lib/auth";
import {
  botInviteUrl,
  botIsInGuild,
  fetchManageableGuilds,
  guildIconUrl,
  hasBotToken,
} from "@/lib/discord-oauth";

/** The bot still has to be added. Carries the link to do it. */
export class BotMissingError extends AccessError {
  constructor(public inviteUrl: string) {
    super(409, "bot_not_in_server");
  }
}

export interface CheckedGuild {
  id: string;
  name: string;
  iconUrl: string | null;
}

/**
 * May this person connect this server? They must own or manage it, nobody else
 * may have it, and the bot must be in it.
 */
export async function checkGuild(
  userId: string,
  guildId: string,
  organizationId: string | null,
): Promise<CheckedGuild & { connected: boolean }> {
  const token = await getValidAccessToken(userId);
  if (!token) throw new AccessError(401, "reconnect_discord");

  const guild = (await fetchManageableGuilds(token)).find(
    (item) => item.id === guildId,
  );
  if (!guild)
    throw new AccessError(403, "You don’t own or manage that server.");

  const existing = await prisma.guildConnection.findUnique({
    where: { guildId },
  });
  if (existing && existing.organizationId !== organizationId)
    throw new AccessError(
      409,
      "Another team has already connected that server.",
    );

  // Without a bot token there is no way to look, so the person is trusted to
  // have added the bot rather than being stopped here.
  if (!existing && hasBotToken() && !(await botIsInGuild(guildId)))
    throw new BotMissingError(botInviteUrl(guildId, { makeChannels: true }));

  return {
    id: guild.id,
    name: guild.name,
    iconUrl: guildIconUrl(guild),
    connected: Boolean(existing),
  };
}

/** Record the connection. Call `checkGuild` first. */
export async function connectGuild(
  organizationId: string,
  userId: string,
  guild: CheckedGuild,
): Promise<void> {
  // The bot usually made this row already when it joined.
  await prisma.guild.upsert({
    where: { id: guild.id },
    create: { id: guild.id, name: guild.name, iconUrl: guild.iconUrl },
    update: { name: guild.name, iconUrl: guild.iconUrl },
  });
  const count = await prisma.guildConnection.count({
    where: { organizationId },
  });
  await prisma.guildConnection.create({
    data: {
      organizationId,
      guildId: guild.id,
      connectedById: userId,
      ownershipVerified: true,
      isPrimary: count === 0,
    },
  });
  await logAudit(organizationId, userId, "GUILD_CONNECT", {
    targetType: "guild",
    targetId: guild.id,
    metadata: { name: guild.name },
  });
}
