import { NextResponse } from "next/server";
import { AccessError, requireOrgAccess } from "@/lib/access";
import {
  BotMissingError,
  checkGuild,
  connectGuild,
} from "@/lib/guild-connect";
import { PERMISSIONS } from "@/lib/permissions";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/** Connect a Discord server to a team that already exists. */
export async function POST(
  req: Request,
  { params }: { params: { org: string } },
) {
  try {
    const { org, user } = await requireOrgAccess(
      params.org,
      PERMISSIONS.GUILD_CONNECT,
    );
    const body = await req.json().catch(() => ({}));
    const guildId = String(body.guildId ?? "").trim();
    if (!guildId)
      return NextResponse.json({ error: "Pick a server." }, { status: 400 });

    const guild = await checkGuild(user.id, guildId, org.id);
    if (guild.connected)
      return NextResponse.json({ ok: true, alreadyConnected: true });
    await connectGuild(org.id, user.id, guild);
    return NextResponse.json({ ok: true });
  } catch (err) {
    if (err instanceof BotMissingError)
      return NextResponse.json(
        { error: err.message, inviteUrl: err.inviteUrl },
        { status: err.status },
      );
    if (err instanceof AccessError)
      return NextResponse.json({ error: err.message }, { status: err.status });
    console.error("guild connect failed", err);
    return NextResponse.json({ error: "Internal error" }, { status: 500 });
  }
}
