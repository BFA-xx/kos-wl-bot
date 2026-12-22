import { NextResponse, type NextRequest } from "next/server";
import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db";
import {
  AccessError,
  guildScope,
  raffleGuildScope,
  requireOrgAccess,
} from "@/lib/access";
import { hasPermission, PERMISSIONS } from "@/lib/permissions";
import { parsePublicRaffleId } from "@/lib/raffle-share";
import type { SearchResults } from "@/lib/team-search";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const EACH = 5;

/** Raffles, partners and people that match, for the team search box. */
export async function GET(
  req: NextRequest,
  { params }: { params: { org: string } },
) {
  try {
    const access = await requireOrgAccess(params.org);
    const { org, guildIds } = access;
    const query = (req.nextUrl.searchParams.get("q") ?? "").trim().slice(0, 80);
    const raffleId = parsePublicRaffleId(query.replace(/^#/u, ""));
    if (query.length < 2 && !raffleId)
      return NextResponse.json({
        raffles: [],
        partners: [],
        people: [],
      } satisfies SearchResults);

    const contains = { contains: query, mode: "insensitive" as const };
    const matches: Prisma.RaffleWhereInput[] = [
      ...(raffleId ? [{ id: raffleId }] : []),
      { projectName: contains },
      { title: contains },
    ];
    const [raffles, partners, found] = await Promise.all([
      prisma.raffle.findMany({
        where: { ...guildScope(guildIds), OR: matches },
        orderBy: { createdAt: "desc" },
        take: EACH,
        select: {
          id: true,
          projectName: true,
          title: true,
          status: true,
          entryCount: true,
          startAt: true,
          endAt: true,
          bannerUrl: true,
        },
      }),
      hasPermission(access, PERMISSIONS.COLLAB_VIEW)
        ? prisma.collaboration.findMany({
            where: {
              organizationId: org.id,
              archivedAt: null,
              OR: [{ projectName: contains }, { partner: { name: contains } }],
            },
            orderBy: { updatedAt: "desc" },
            take: EACH,
            select: {
              id: true,
              projectName: true,
              _count: { select: { raffles: true } },
            },
          })
        : [],
      hasPermission(access, PERMISSIONS.PARTICIPANT_VIEW)
        ? prisma.participant.findMany({
            where: { ...raffleGuildScope(guildIds), username: contains },
            orderBy: { enteredAt: "desc" },
            distinct: ["userId"],
            take: EACH,
            select: { userId: true, username: true },
          })
        : [],
    ]);

    const userIds = found.map((person) => person.userId);
    const mine = { ...raffleGuildScope(guildIds), userId: { in: userIds } };
    const [entered, won] = userIds.length
      ? await Promise.all([
          prisma.participant.groupBy({
            by: ["userId"],
            where: mine,
            _count: { _all: true },
          }),
          prisma.winner.groupBy({
            by: ["userId"],
            where: { ...mine, replaced: false },
            _count: { _all: true },
          }),
        ])
      : [[], []];
    const total = (rows: typeof entered, userId: string) =>
      rows.find((row) => row.userId === userId)?._count._all ?? 0;

    return NextResponse.json({
      // The raffle with exactly this number comes first.
      raffles: raffles
        .sort((a, b) => Number(b.id === raffleId) - Number(a.id === raffleId))
        .map((raffle) => ({
          ...raffle,
          startAt: raffle.startAt.toISOString(),
          endAt: raffle.endAt.toISOString(),
        })),
      partners: partners.map(({ _count, ...partner }) => ({
        ...partner,
        raffles: _count.raffles,
      })),
      people: found.map((person) => ({
        ...person,
        entered: total(entered, person.userId),
        won: total(won, person.userId),
      })),
    } satisfies SearchResults);
  } catch (err) {
    if (err instanceof AccessError)
      return NextResponse.json({ error: err.message }, { status: err.status });
    console.error("team search failed", err);
    return NextResponse.json({ error: "Internal error" }, { status: 500 });
  }
}
