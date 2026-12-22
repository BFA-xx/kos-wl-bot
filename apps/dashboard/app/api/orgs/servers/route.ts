import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getUserOrgs, requireUser, withAccess } from "@/lib/access";
import { getValidAccessToken } from "@/lib/auth";
import {
  botInviteUrl,
  fetchUserGuildsResult,
  canManageGuild,
  guildIconUrl,
} from "@/lib/discord-oauth";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/** The person's own servers, for the first step of the setup. */
export const GET = withAccess(async () => {
  const user = await requireUser();
  const token = await getValidAccessToken(user.id);
  if (!token)
    return NextResponse.json({ error: "reconnect_discord" }, { status: 401 });

  const result = await fetchUserGuildsResult(token);
  if (!result.ok)
    return NextResponse.json(
      { error: "Discord didn’t send your servers. Try again in a minute." },
      { status: 502 },
    );

  const guilds = result.guilds.filter(canManageGuild);
  const [connections, mine] = await Promise.all([
    prisma.guildConnection.findMany({
      where: { guildId: { in: guilds.map((guild) => guild.id) } },
      select: {
        guildId: true,
        organization: { select: { id: true, slug: true } },
      },
    }),
    getUserOrgs(user.id),
  ]);
  const taken = new Map(
    connections.map((item) => [item.guildId, item.organization]),
  );
  const myOrgs = new Set(mine.map((org) => org.id));

  return NextResponse.json({
    servers: guilds
      .map((guild) => {
        const org = taken.get(guild.id);
        return {
          id: guild.id,
          name: guild.name,
          icon: guildIconUrl(guild),
          owner: guild.owner,
          taken: Boolean(org),
          // Only say whose it is to people on that team.
          slug: org && myOrgs.has(org.id) ? org.slug : null,
        };
      })
      // The ones that can be set up first, and the person's own before others.
      .sort(
        (a, b) =>
          Number(a.taken) - Number(b.taken) ||
          Number(b.owner) - Number(a.owner) ||
          a.name.localeCompare(b.name),
      ),
    inviteBase: botInviteUrl(undefined, { makeChannels: true }),
  });
});
