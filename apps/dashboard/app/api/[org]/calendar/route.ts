import { NextResponse, type NextRequest } from "next/server";
import { prisma } from "@/lib/db";
import { AccessError, guildScope, requireOrgAccess } from "@/lib/access";
import { hasPermission, PERMISSIONS } from "@/lib/permissions";
import {
  CALENDAR_RAFFLE,
  calendarRange,
  raffleItem,
  reallyEnded,
  stillOn,
} from "@/lib/calendar-items";
import type { CalendarItem } from "@/lib/team-calendar";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/** Raffles, raids and campaigns that are on at any point between two times. */
export async function GET(
  req: NextRequest,
  { params }: { params: { org: string } },
) {
  try {
    const access = await requireOrgAccess(params.org);
    const range = calendarRange(req.nextUrl.searchParams);
    if (!range)
      return NextResponse.json({ error: "Pick valid dates." }, { status: 400 });
    const { from, to } = range;

    const organizationId = access.org.id;
    const shown = { status: { not: "CANCELLED" as const } };
    const during = { startAt: { lt: to }, endAt: { gt: from } };
    const [raffles, raids, campaigns] = await Promise.all([
      prisma.raffle.findMany({
        where: { ...guildScope(access.guildIds), ...shown, ...during },
        orderBy: { startAt: "asc" },
        // Four weeks of a busy community; dropping any would leave gaps.
        take: 500,
        select: CALENDAR_RAFFLE,
      }),
      hasPermission(access, PERMISSIONS.RAID_VIEW)
        ? prisma.raid.findMany({
            where: { organizationId, ...shown, ...during },
            orderBy: { startAt: "asc" },
            take: 100,
            select: {
              id: true,
              title: true,
              status: true,
              startAt: true,
              endAt: true,
              endedAt: true,
            },
          })
        : [],
      hasPermission(access, PERMISSIONS.CAMPAIGN_VIEW)
        ? prisma.campaign.findMany({
            where: {
              organizationId,
              ...shown,
              startAt: { lt: to },
              OR: [{ endAt: null }, { endAt: { gt: from } }],
            },
            orderBy: { startAt: "asc" },
            take: 100,
            select: {
              id: true,
              title: true,
              status: true,
              startAt: true,
              endAt: true,
            },
          })
        : [],
    ]);

    const items: CalendarItem[] = [
      ...raffles.map((raffle) => raffleItem(raffle, `raffles/${raffle.id}`)),
      ...raids.map((raid) => ({
        id: `raid-${raid.id}`,
        kind: "raid" as const,
        name: raid.title,
        detail: "",
        status: raid.status,
        startAt: raid.startAt.toISOString(),
        endAt: reallyEnded(raid),
        bannerUrl: null,
        path: "raids",
      })),
      ...campaigns.map((campaign) => ({
        id: `campaign-${campaign.id}`,
        kind: "campaign" as const,
        name: campaign.title,
        detail: "",
        status: campaign.status,
        // The query leaves out campaigns that have no start date.
        startAt: campaign.startAt!.toISOString(),
        endAt: campaign.endAt?.toISOString() ?? null,
        bannerUrl: null,
        path: "campaigns",
      })),
    ].filter((item) => stillOn(item, from));
    return NextResponse.json({ items });
  } catch (err) {
    if (err instanceof AccessError)
      return NextResponse.json({ error: err.message }, { status: err.status });
    console.error("team calendar failed", err);
    return NextResponse.json({ error: "Internal error" }, { status: 500 });
  }
}
