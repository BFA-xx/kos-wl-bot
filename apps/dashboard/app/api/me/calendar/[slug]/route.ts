import { NextResponse, type NextRequest } from "next/server";
import { prisma } from "@/lib/db";
import { AccessError, requireUser } from "@/lib/access";
import {
  CALENDAR_RAFFLE,
  calendarRange,
  raffleItem,
  stillOn,
} from "@/lib/calendar-items";
import { PUBLIC_RAFFLE_STATUSES, publicRafflePath } from "@/lib/raffle-share";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/**
 * A community's calendar for anyone signed in, behind the link a team shares.
 * It holds the raffles its community page already lists and nothing else: no
 * drafts, raids or campaigns, and no entry counts.
 */
export async function GET(
  req: NextRequest,
  { params }: { params: { slug: string } },
) {
  try {
    await requireUser();
    const range = calendarRange(req.nextUrl.searchParams);
    if (!range)
      return NextResponse.json({ error: "Pick valid dates." }, { status: 400 });
    const org = await prisma.organization.findUnique({
      where: { slug: params.slug },
      select: {
        slug: true,
        suspendedAt: true,
        guildConnections: { select: { guildId: true } },
      },
    });
    if (!org || org.suspendedAt)
      return NextResponse.json(
        { error: "This community isn’t here." },
        { status: 404 },
      );

    const raffles = await prisma.raffle.findMany({
      where: {
        guildId: { in: org.guildConnections.map((link) => link.guildId) },
        status: { in: [...PUBLIC_RAFFLE_STATUSES] },
        startAt: { lt: range.to },
        endAt: { gt: range.from },
      },
      orderBy: { startAt: "asc" },
      take: 500,
      select: CALENDAR_RAFFLE,
    });
    const items = raffles
      .map((raffle) =>
        raffleItem(
          raffle,
          publicRafflePath({
            raffleId: raffle.id,
            organizationSlug: org.slug,
            projectName: raffle.projectName,
          }).slice(1),
        ),
      )
      .filter((item) => stillOn(item, range.from));
    return NextResponse.json({ items });
  } catch (err) {
    if (err instanceof AccessError)
      return NextResponse.json({ error: err.message }, { status: err.status });
    console.error("community calendar failed", err);
    return NextResponse.json({ error: "Internal error" }, { status: 500 });
  }
}
