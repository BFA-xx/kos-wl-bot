import { NextResponse } from "next/server";
import { requireUser, withAccess } from "@/lib/access";
import { botIsInGuild, hasBotToken } from "@/lib/discord-oauth";
import { freeSlug } from "@/lib/orgs";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/**
 * Is the bot in this server yet? The setup asks every few seconds while
 * someone adds it. With ?name= it also finds a web address that is free.
 */
export const GET = withAccess(async (req, { params }) => {
  await requireUser();
  const id = params.id ?? "";
  if (!/^\d{5,25}$/u.test(id))
    return NextResponse.json({ error: "Pick a server." }, { status: 400 });
  const name = new URL(req.url).searchParams.get("name");
  const [botIn, slug] = await Promise.all([
    // Without a bot token there is no way to look; connecting trusts them too.
    hasBotToken() ? botIsInGuild(id) : true,
    name ? freeSlug(name) : null,
  ]);
  return NextResponse.json({ botIn, slug });
});
