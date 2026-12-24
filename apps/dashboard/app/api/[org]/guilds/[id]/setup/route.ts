import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import {
  AccessError,
  logAudit,
  requireOrgAccess,
  withAccess,
} from "@/lib/access";
import {
  botInviteUrl,
  createReadOnlyChannel,
  fetchGuildInside,
  type GuildInside,
} from "@/lib/discord-oauth";
import { PERMISSIONS } from "@/lib/permissions";
import {
  canMakeChannels,
  guessChannels,
  guessTeamRoles,
  missingInChannel,
  runsServer,
  serverPermissions,
} from "@/lib/setup";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const RAFFLES = {
  name: "raffles",
  topic: "New raffles are posted here by Mazli.",
};
const WINNERS = {
  name: "winners",
  topic: "Raffle winners are announced here by Mazli.",
};

async function connectedGuild(params: Record<string, string>) {
  const access = await requireOrgAccess(
    params.org ?? "",
    PERMISSIONS.SETTINGS_EDIT,
  );
  const guildId = params.id ?? "";
  if (!access.guildIds.includes(guildId))
    throw new AccessError(403, "That server isn’t connected to this team.");
  const inside = await fetchGuildInside(guildId);
  if (!inside)
    throw new AccessError(
      502,
      "Mazli can’t see that server right now. Check that the bot is still in it.",
    );
  return { ...access, guildId, inside };
}

const mayMake = (guildId: string, inside: GuildInside) =>
  canMakeChannels(serverPermissions(guildId, inside.roles, inside.botRoleIds));

/** What the server looks like, with our best guess for every choice. */
export const GET = withAccess(async (_req, { params }) => {
  const { guildId, inside } = await connectedGuild(params);
  const [guild, recent] = await Promise.all([
    prisma.guild.findUnique({
      where: { id: guildId },
      select: {
        name: true,
        iconUrl: true,
        managerRoleIds: true,
        defaultRaffleChannelId: true,
        defaultAnnounceChannelId: true,
        defaultRaidChannelId: true,
      },
    }),
    prisma.raffle.findMany({
      where: { guildId, channelId: { not: null } },
      orderBy: { createdAt: "desc" },
      take: 20,
      select: { channelId: true },
    }),
  ]);

  const channels = inside.channels.map((channel) => ({
    id: channel.id,
    name: channel.name,
    missing: missingInChannel(
      channel,
      { id: inside.botId, roleIds: inside.botRoleIds },
      guildId,
      inside.roles,
    ),
  }));
  const guess = guessChannels(
    channels,
    mostCommon(recent.map((raffle) => raffle.channelId)),
  );
  const roles = inside.roles.filter(
    (role) => role.id !== guildId && !role.managed,
  );
  const saved = (guild?.managerRoleIds ?? []).filter((id) =>
    roles.some((role) => role.id === id),
  );

  return NextResponse.json({
    name: guild?.name ?? "",
    icon: guild?.iconUrl ?? null,
    channels,
    roles: roles
      // Admins may run raffles anyway, so they aren't offered.
      .filter((role) => !runsServer(role) || saved.includes(role.id))
      .map(({ id, name }) => ({ id, name })),
    raffleChannelId: guild?.defaultRaffleChannelId ?? guess.raffle,
    winnersChannelId: guild?.defaultAnnounceChannelId ?? guess.winners,
    raidChannelId: guild?.defaultRaidChannelId ?? guess.raids,
    managerRoleIds: saved.length > 0 ? saved : guessTeamRoles(roles),
    canMakeChannels: mayMake(guildId, inside),
    hasRaffles: recent.length > 0,
    allowUrl: botInviteUrl(guildId, { makeChannels: true }),
  });
});

/** Make #raffles and #winners, or use the ones already called that. */
export const POST = withAccess(async (_req, { params }) => {
  const { org, user, guildId, inside } = await connectedGuild(params);
  if (!mayMake(guildId, inside))
    return NextResponse.json(
      {
        error: "cannot_make_channels",
        allowUrl: botInviteUrl(guildId, { makeChannels: true }),
      },
      { status: 409 },
    );

  const ids: string[] = [];
  for (const wanted of [RAFFLES, WINNERS]) {
    // Pressing it twice must not leave the server with two of each.
    const there = inside.channels.find(
      (channel) => channel.name === wanted.name,
    );
    const channel =
      there ?? (await createReadOnlyChannel(guildId, inside.botId, wanted));
    if (!channel)
      return NextResponse.json(
        { error: `Discord didn’t let Mazli make #${wanted.name}.` },
        { status: 502 },
      );
    ids.push(channel.id);
    if (!there)
      await logAudit(org.id, user.id, "GUILD_CHANNEL_CREATE", {
        targetType: "guild",
        targetId: guildId,
        metadata: { channelId: channel.id, name: wanted.name },
      });
  }
  return NextResponse.json({
    raffleChannelId: ids[0],
    winnersChannelId: ids[1],
  });
});

/** Save the choices. Anything left out stays as it was. */
export const PATCH = withAccess(async (req, { params }) => {
  const { org, user, guildId, inside } = await connectedGuild(params);
  const body = await req.json().catch(() => ({}));

  const channelIds = new Set(inside.channels.map((channel) => channel.id));
  const roleIds = new Set(
    inside.roles
      .filter((role) => role.id !== guildId && !role.managed)
      .map((role) => role.id),
  );
  const data: {
    defaultRaffleChannelId?: string;
    defaultAnnounceChannelId?: string | null;
    defaultRaidChannelId?: string;
    managerRoleIds?: { set: string[] };
  } = {};

  if (body.raffleChannelId !== undefined) {
    if (!channelIds.has(body.raffleChannelId))
      return NextResponse.json(
        { error: "Pick a channel for raffles." },
        { status: 400 },
      );
    data.defaultRaffleChannelId = body.raffleChannelId;
  }
  if (body.winnersChannelId !== undefined) {
    const id = body.winnersChannelId || null;
    if (id && !channelIds.has(id))
      return NextResponse.json(
        { error: "Pick a channel for winners." },
        { status: 400 },
      );
    data.defaultAnnounceChannelId = id;
  }
  // Only ever a suggestion from GET, so a channel that is gone is just skipped.
  if (channelIds.has(body.raidChannelId))
    data.defaultRaidChannelId = body.raidChannelId;
  if (Array.isArray(body.managerRoleIds)) {
    const ids = [...new Set<string>(body.managerRoleIds.map(String))];
    if (ids.length > 25 || ids.some((id) => !roleIds.has(id)))
      return NextResponse.json(
        { error: "One of those roles isn’t in the server any more." },
        { status: 400 },
      );
    data.managerRoleIds = { set: ids };
  }
  if (Object.keys(data).length === 0)
    return NextResponse.json({ error: "Nothing to save." }, { status: 400 });

  await prisma.guild.update({ where: { id: guildId }, data });
  await logAudit(org.id, user.id, "GUILD_SETUP", {
    targetType: "guild",
    targetId: guildId,
    metadata: {
      raffleChannelId: data.defaultRaffleChannelId,
      winnersChannelId: data.defaultAnnounceChannelId,
      raidChannelId: data.defaultRaidChannelId,
      managerRoleIds: data.managerRoleIds?.set,
    },
  });
  return NextResponse.json({ ok: true });
});

function mostCommon(ids: (string | null)[]): string | null {
  const times = new Map<string, number>();
  for (const id of ids) if (id) times.set(id, (times.get(id) ?? 0) + 1);
  return [...times].sort((a, b) => b[1] - a[1])[0]?.[0] ?? null;
}
