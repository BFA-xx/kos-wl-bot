import { NextResponse, type NextRequest } from "next/server";
import { prisma } from "@/lib/db";
import { AccessError, guildScope, requireOrgAccess } from "@/lib/access";
import { hasPermission, PERMISSIONS } from "@/lib/permissions";
import type { CalendarItem } from "@/lib/team-calendar";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const MAX_SPAN = 62 * 86_400_000;

/** Raffles, raids and campaigns that are on at any point between two times. */
export async function GET(
  req: NextRequest,
  { params }: { params: { org: string } },
) {
  try {
    const access = await requireOrgAccess(params.org);
    const from = new Date(req.nextUrl.searchParams.get("from") ?? "");
    const to = new Date(req.nextUrl.searchParams.get("to") ?? "");
    const span = to.getTime() - from.getTime();
    if (!(span > 0 && span <= MAX_SPAN))
      return NextResponse.json({ error: "Pick valid dates." }, { status: 400 });

    const organizationId = access.org.id;
    const shown = { status: { not: "CANCELLED" as const } };
    const during = { startAt: { lt: to }, endAt: { gt: from } };
    const [raffles, raids, campaigns] = await Promise.all([
      prisma.raffle.findMany({
        where: { ...guildScope(access.guildIds), ...shown, ...during },
        orderBy: { startAt: "asc" },
        take: 200,
        select: {
          id: true,
          projectName: true,
          title: true,
          status: true,
          startAt: true,
          endAt: true,
          endedAt: true,
          bannerUrl: true,
        },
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

    // Something ended early stops on the day it really ended.
    const ended = (row: { endAt: Date; endedAt: Date | null }) =>
      (row.endedAt && row.endedAt < row.endAt
        ? row.endedAt
        : row.endAt
      ).toISOString();

    const items: CalendarItem[] = [
      ...raffles.map((raffle) => ({
        id: `raffle-${raffle.id}`,
        kind: "raffle" as const,
        name: raffle.projectName,
        detail: raffle.title,
        status: raffle.status,
        startAt: raffle.startAt.toISOString(),
        endAt: ended(raffle),
        bannerUrl: raffle.bannerUrl,
        path: `raffles/${raffle.id}`,
      })),
      ...raids.map((raid) => ({
        id: `raid-${raid.id}`,
        kind: "raid" as const,
        name: raid.title,
        detail: "",
        status: raid.status,
        startAt: raid.startAt.toISOString(),
        endAt: ended(raid),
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
    ].filter((item) => !item.endAt || Date.parse(item.endAt) > from.getTime());
    return NextResponse.json({ items });
  } catch (err) {
    if (err instanceof AccessError)
      return NextResponse.json({ error: err.message }, { status: err.status });
    console.error("team calendar failed", err);
    return NextResponse.json({ error: "Internal error" }, { status: 500 });
  }
}
