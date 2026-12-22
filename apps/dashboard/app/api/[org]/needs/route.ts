import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { AccessError, guildScope, requireOrgAccess } from "@/lib/access";
import { hasPermission, PERMISSIONS } from "@/lib/permissions";
import { postFailureReason, walletGaps, type TeamNeed } from "@/lib/team-needs";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const HOUR = 3_600_000;
const raffleCard = { id: true, projectName: true, bannerUrl: true } as const;

/** What is waiting for the signed-in team member, limited to what they may do. */
export async function GET(
  _req: Request,
  { params }: { params: { org: string } },
) {
  try {
    const access = await requireOrgAccess(params.org);
    const { org, guildIds } = access;
    const can = (permission: Parameters<typeof hasPermission>[1]) =>
      hasPermission(access, permission);
    const scope = guildScope(guildIds);
    const now = Date.now();

    const [
      withoutChannel,
      failed,
      held,
      drawn,
      unbannered,
      taskProofs,
      raidProofs,
      rewards,
    ] = await Promise.all([
      can(PERMISSIONS.SETTINGS_EDIT) && guildIds.length > 0
        ? prisma.guild.count({
            where: { id: { in: guildIds }, defaultRaffleChannelId: null },
          })
        : 0,
      can(PERMISSIONS.RAFFLE_EDIT)
        ? prisma.log.findMany({
            where: {
              ...scope,
              action: "PUBLISH_FAILED",
              createdAt: { gte: new Date(now - 72 * HOUR) },
              raffle: { status: "CANCELLED", endAt: { gt: new Date(now) } },
            },
            orderBy: { createdAt: "desc" },
            take: 20,
            select: { message: true, raffle: { select: raffleCard } },
          })
        : [],
      can(PERMISSIONS.RAFFLE_END)
        ? prisma.raffle.findMany({
            where: {
              ...scope,
              status: "ENDED",
              holdResults: true,
              drawnAt: { not: null },
              resultsPublishedAt: null,
              resultsPublishRequestedAt: null,
            },
            orderBy: { drawnAt: "asc" },
            take: 10,
            select: {
              ...raffleCard,
              _count: { select: { winners: { where: { replaced: false } } } },
            },
          })
        : [],
      can(PERMISSIONS.WALLET_VIEW)
        ? prisma.raffle.findMany({
            where: {
              ...scope,
              status: "ENDED",
              collectWallets: true,
              endAt: { gte: new Date(now - 14 * 24 * HOUR) },
              // Winners can't add a wallet before they know they won.
              OR: [
                { holdResults: false },
                { resultsPublishedAt: { not: null } },
              ],
              winners: { some: { replaced: false, wallet: null } },
            },
            orderBy: { endAt: "desc" },
            take: 10,
            select: {
              ...raffleCard,
              walletChains: true,
              winners: {
                where: { replaced: false },
                select: { userId: true, wallet: { select: { chain: true } } },
              },
            },
          })
        : [],
      can(PERMISSIONS.RAFFLE_EDIT)
        ? prisma.raffle.findMany({
            where: {
              ...scope,
              status: "UPCOMING",
              bannerUrl: null,
              startAt: { gt: new Date(now), lt: new Date(now + 48 * HOUR) },
            },
            orderBy: { startAt: "asc" },
            take: 10,
            select: { ...raffleCard, startAt: true },
          })
        : [],
      can(PERMISSIONS.RAFFLE_CREATE)
        ? prisma.taskCompletion.count({
            where: {
              status: "NEEDS_REVIEW",
              task: { organizationId: org.id },
            },
          })
        : 0,
      can(PERMISSIONS.RAID_EDIT)
        ? prisma.raidSubmission.count({
            where: {
              status: "PENDING",
              raid: { organizationId: org.id, status: { not: "CANCELLED" } },
            },
          })
        : 0,
      can(PERMISSIONS.SETTINGS_EDIT)
        ? prisma.rewardRedemption.count({
            where: { status: "PENDING", organizationId: org.id },
          })
        : 0,
    ]);

    const winnerIds = [
      ...new Set(
        drawn.flatMap((raffle) =>
          raffle.winners
            .filter((winner) => !winner.wallet)
            .map((winner) => winner.userId),
        ),
      ),
    ];
    const savedWallets = winnerIds.length
      ? await prisma.walletProfile.findMany({
          where: { userId: { in: winnerIds } },
          select: { userId: true, chain: true },
        })
      : [];

    const seen = new Set<number>();
    const needs: TeamNeed[] = [
      ...(guildIds.length === 0 && can(PERMISSIONS.GUILD_CONNECT)
        ? [{ kind: "server" as const, count: 1 }]
        : []),
      // A raffle can fail more than once; the newest reason is the useful one.
      ...failed.flatMap(({ raffle, message }) => {
        if (!raffle || seen.has(raffle.id)) return [];
        seen.add(raffle.id);
        return [
          {
            kind: "post-failed" as const,
            raffle,
            count: 1,
            reason: postFailureReason(message),
          },
        ];
      }),
      ...held.map(({ _count, ...raffle }) => ({
        kind: "results" as const,
        raffle,
        count: _count.winners,
      })),
      ...unbannered.map(({ startAt, ...raffle }) => ({
        kind: "banner" as const,
        raffle,
        count: 1,
        at: startAt.toISOString(),
      })),
      ...walletGaps(drawn, savedWallets),
      ...(
        [
          ["task-proofs", taskProofs],
          ["raid-proofs", raidProofs],
          ["rewards", rewards],
          // Every server without a channel means nobody chose one yet.
          ["channels", withoutChannel === guildIds.length ? withoutChannel : 0],
        ] as const
      )
        .filter(([, total]) => total > 0)
        .map(([kind, total]) => ({ kind, count: total })),
    ];
    return NextResponse.json({ needs });
  } catch (err) {
    if (err instanceof AccessError)
      return NextResponse.json({ error: err.message }, { status: err.status });
    console.error("team needs failed", err);
    return NextResponse.json({ error: "Internal error" }, { status: 500 });
  }
}
