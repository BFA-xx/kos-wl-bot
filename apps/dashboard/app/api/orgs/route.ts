import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { AccessError, requireUser, logAudit } from "@/lib/access";
import { BotMissingError, checkGuild, connectGuild } from "@/lib/guild-connect";
import {
  createOrganizationWithDefaults,
  isValidSlug,
  slugAvailable,
  slugify,
} from "@/lib/orgs";
import { pictureAddress } from "@/lib/picture-address";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/**
 * Create a new organization owned by the signed-in user. With a guildId the
 * server is checked first and connected with it, so nobody ends up with a
 * community that has no server.
 */
export async function POST(req: Request) {
  try {
    const user = await requireUser();
    const body = await req.json().catch(() => ({}));
    const guildId = String(body.guildId ?? "").trim();
    const name = String(body.name ?? "").trim();
    const slug = slugify(String(body.slug || name));

    if (!name) return NextResponse.json({ error: "Give it a name." }, { status: 400 });
    if (!isValidSlug(slug)) {
      return NextResponse.json(
        {
          error:
            "Pick another web address: 2 to 32 small letters, numbers or dashes.",
        },
        { status: 400 },
      );
    }
    if (!(await slugAvailable(slug))) {
      return NextResponse.json({ error: "That web address is taken. Try another one." }, { status: 409 });
    }

    const guild = guildId ? await checkGuild(user.id, guildId, null) : null;
    const org = await createOrganizationWithDefaults({
      slug,
      name,
      ownerId: user.id,
      logoUrl:
        pictureAddress(body.logoUrl) ??
        guild?.iconUrl?.replace("size=64", "size=256") ??
        null,
    });
    await logAudit(org.id, user.id, "ORG_CREATE", { targetType: "organization", targetId: org.id });
    if (guild) {
      try {
        await connectGuild(org.id, user.id, guild);
      } catch (err) {
        // Someone else connected it in the same moment.
        await prisma.organization.delete({ where: { id: org.id } });
        throw err;
      }
    }

    return NextResponse.json({ slug: org.slug, id: org.id });
  } catch (err) {
    if (err instanceof BotMissingError) {
      return NextResponse.json(
        { error: err.message, inviteUrl: err.inviteUrl },
        { status: err.status },
      );
    }
    if (err instanceof AccessError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    console.error("org create failed", err);
    return NextResponse.json({ error: "Internal error" }, { status: 500 });
  }
}
