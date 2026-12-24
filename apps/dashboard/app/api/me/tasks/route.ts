import { NextResponse, type NextRequest } from "next/server";
import { raffleResultsVisible } from "@kos/db";
import { prisma } from "@/lib/db";
import { AccessError, requireUser } from "@/lib/access";
import { memberCommunityGuildIds, memberRaffleWhere } from "@/lib/communities";
import { fetchMemberGuilds } from "@/lib/member-guilds";
import { decryptSecret } from "@/lib/crypto";
import { maskAddress, type MemberWin } from "@/lib/member-raffles";
import { projectPartnerSelect, raffleProject } from "@/lib/raffle-project";
import { TASK_TYPE_LABELS, taskActionUrl, type TaskConfig } from "@/lib/verify";
import { selectConfiguredWallet } from "@/lib/winner-wallet";
import type { CompletionStatus, Prisma, TaskDefinition } from "@prisma/client";
import {
  getLegacyRaffleTasks,
  LEGACY_TASK_CLICK,
  LEGACY_TASK_VERIFY,
  TASK_DEFINITION_CLICK,
} from "@/lib/legacy-raffle-tasks";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/**
 * Tasks for the signed-in participant.
 *
 * - Without a query param, this returns the profile Tasks hub: standalone
 *   earning tasks, live and upcoming raffles, and a separate recent-ended
 *   raffle collection, all with the caller's completion state and, once the
 *   results are out, their own win. Raffles are scoped to the
 *   communities the caller is in (their own Discord guild list, the same rule
 *   as the Communities directory) plus any raffle they already entered; when
 *   that list can't be read, `membershipKnown` is false and only entered
 *   raffles come back.
 * - With ?raffle=N, it returns one raffle with its task list.
 *
 * Participants aren't org members, so this is user-auth only — it exposes just
 * public raffle/task metadata plus the caller's own completion status.
 */
export async function GET(req: NextRequest) {
  try {
    const user = await requireUser();
    const raffleParam = req.nextUrl.searchParams.get("raffle");

    if (!raffleParam) {
      const [orgs, membership] = await Promise.all([
        prisma.organization.findMany({
          where: { suspendedAt: null },
          orderBy: { createdAt: "asc" },
          select: {
            id: true,
            slug: true,
            name: true,
            logoUrl: true,
            guildConnections: { select: { guildId: true } },
          },
        }),
        fetchMemberGuilds(user.id),
      ]);

      const orgByGuild = new Map<
        string,
        { id: string; slug: string; name: string; logoUrl: string | null }
      >();
      for (const org of orgs) {
        for (const g of org.guildConnections) {
          orgByGuild.set(g.guildId, {
            id: org.id,
            slug: org.slug,
            name: org.name,
            logoUrl: org.logoUrl,
          });
        }
      }

      const guildIds = [...orgByGuild.keys()];
      const orgIds = orgs.map((org) => org.id);
      const communityGuildIds = memberCommunityGuildIds(
        orgs,
        new Set(membership.guilds.map((guild) => guild.id)),
      );
      const visibleRaffleWhere = {
        guildId: { in: guildIds },
        ...memberRaffleWhere(user.id, communityGuildIds),
      } satisfies Prisma.RaffleWhereInput;

      const standaloneTasks = orgIds.length
        ? await prisma.taskDefinition.findMany({
            where: {
              organizationId: { in: orgIds },
              active: true,
              OR: [{ expiresAt: null }, { expiresAt: { gt: new Date() } }],
            },
            orderBy: { createdAt: "desc" },
            take: 100,
          })
        : [];
      const raffleSelect = memberRaffleSelect(user.id);
      const [raffles, endedRaffles, upcomingRaffles] = guildIds.length
        ? await Promise.all([
            prisma.raffle.findMany({
              where: { ...visibleRaffleWhere, status: "LIVE" },
              orderBy: { endAt: "asc" },
              take: 50,
              select: raffleSelect,
            }),
            prisma.raffle.findMany({
              where: { ...visibleRaffleWhere, status: "ENDED" },
              orderBy: { endAt: "desc" },
              take: 30,
              select: raffleSelect,
            }),
            prisma.raffle.findMany({
              where: { ...visibleRaffleWhere, status: "UPCOMING" },
              orderBy: { startAt: "asc" },
              take: 20,
              select: raffleSelect,
            }),
          ])
        : [[], [], []];
      const visibleRaffles = [...raffles, ...endedRaffles, ...upcomingRaffles];
      const profileWallets = await savedWalletsFor(user.id, visibleRaffles);

      const taskIds = [
        ...standaloneTasks.map((task) => task.id),
        ...visibleRaffles.flatMap((r) => r.RaffleTask.map((rt) => rt.taskId)),
      ];
      const completions = taskIds.length
        ? await prisma.taskCompletion.findMany({
            where: { userId: user.id, taskId: { in: taskIds } },
            select: { taskId: true, status: true },
          })
        : [];
      const byTask = new Map(completions.map((c) => [c.taskId, c.status]));
      const taskClickLogs =
        taskIds.length && guildIds.length
          ? await prisma.log.findMany({
              where: {
                actorId: user.id,
                guildId: { in: guildIds },
                action: TASK_DEFINITION_CLICK,
              },
              select: { metadata: true },
            })
          : [];
      const clickedTaskIds = new Set(
        taskClickLogs.flatMap((log) => {
          const metadata = log.metadata as { taskId?: unknown } | null;
          return typeof metadata?.taskId === "string" ? [metadata.taskId] : [];
        }),
      );
      const balances = orgIds.length
        ? await prisma.pointsLedger.groupBy({
            by: ["organizationId"],
            where: { userId: user.id, organizationId: { in: orgIds } },
            _sum: { delta: true },
          })
        : [];
      const balanceByOrg = new Map(
        balances.map((row) => [row.organizationId, row._sum.delta ?? 0]),
      );
      const socialLogs = visibleRaffles.length
        ? await prisma.log.findMany({
            where: {
              actorId: user.id,
              action: { in: [LEGACY_TASK_CLICK, LEGACY_TASK_VERIFY] },
            },
            select: { action: true, metadata: true },
          })
        : [];
      const socialByTask = socialStatusMap(socialLogs);

      const xLinked = Boolean(
        await prisma.connectedAccount.findUnique({
          where: { userId_provider: { userId: user.id, provider: "X" } },
          select: { id: true },
        }),
      );

      const raffleRow = (raffle: SelectedRaffle, historical: boolean) =>
        memberRaffleRow(raffle, {
          org: orgByGuild.get(raffle.guildId) ?? null,
          historical,
          byTask,
          clickedTaskIds,
          socialByTask,
          profileWallets,
        });

      return NextResponse.json({
        xLinked,
        membershipKnown: membership.ok,
        taskGroups: orgs
          .map((org) => {
            const tasks = standaloneTasks.filter(
              (task) => task.organizationId === org.id,
            );
            const guildId = org.guildConnections[0]?.guildId ?? null;
            return {
              org: {
                id: org.id,
                slug: org.slug,
                name: org.name,
                logoUrl: org.logoUrl,
                guildId,
              },
              balance: balanceByOrg.get(org.id) ?? 0,
              tasks: tasks.map((task) =>
                taskRow(
                  task,
                  byTask.get(task.id),
                  clickedTaskIds.has(task.id),
                  false,
                ),
              ),
            };
          })
          .filter((group) => group.tasks.length > 0),
        raffles: raffles.map((raffle) => raffleRow(raffle, false)),
        endedRaffles: endedRaffles.map((raffle) => raffleRow(raffle, true)),
        upcomingRaffles: upcomingRaffles.map((raffle) =>
          raffleRow(raffle, false),
        ),
      });
    }

    const raffleId = Number(raffleParam);
    if (!Number.isFinite(raffleId)) {
      return NextResponse.json(
        { error: "raffle query param must be a number" },
        { status: 400 },
      );
    }

    const raffle = await prisma.raffle.findUnique({
      where: { id: raffleId },
      select: {
        ...memberRaffleSelect(user.id),
        externalUrl: true,
        collaborationLink: { select: projectPartnerSelect },
      },
    });
    // Drafts belong to the team until they are scheduled.
    if (!raffle || raffle.status === "DRAFT")
      return NextResponse.json({ error: "Raffle not found." }, { status: 404 });

    const org = await prisma.organization.findFirst({
      where: {
        suspendedAt: null,
        guildConnections: { some: { guildId: raffle.guildId } },
      },
      select: {
        id: true,
        slug: true,
        name: true,
        logoUrl: true,
        xHandle: true,
      },
    });
    const profileWallets = await savedWalletsFor(user.id, [raffle]);
    const taskIds = raffle.RaffleTask.map((rt) => rt.taskId);
    const completions = taskIds.length
      ? await prisma.taskCompletion.findMany({
          where: { userId: user.id, taskId: { in: taskIds } },
          select: { taskId: true, status: true },
        })
      : [];
    const byTask = new Map(completions.map((c) => [c.taskId, c.status]));
    const taskClickLogs = taskIds.length
      ? await prisma.log.findMany({
          where: {
            actorId: user.id,
            guildId: raffle.guildId,
            action: TASK_DEFINITION_CLICK,
          },
          select: { metadata: true },
        })
      : [];
    const clickedTaskIds = new Set(
      taskClickLogs.flatMap((log) => {
        const metadata = log.metadata as { taskId?: unknown } | null;
        return typeof metadata?.taskId === "string" ? [metadata.taskId] : [];
      }),
    );

    const xLinked = Boolean(
      await prisma.connectedAccount.findUnique({
        where: { userId_provider: { userId: user.id, provider: "X" } },
        select: { id: true },
      }),
    );
    const socialTasks = getLegacyRaffleTasks(raffle.id, raffle.requirements);
    const socialLogs = socialTasks.length
      ? await prisma.log.findMany({
          where: {
            actorId: user.id,
            action: { in: [LEGACY_TASK_CLICK, LEGACY_TASK_VERIFY] },
          },
          select: { action: true, metadata: true },
        })
      : [];
    const socialByTask = socialStatusMap(socialLogs);

    const { tasks, ...detail } = memberRaffleRow(raffle, {
      org,
      historical: raffle.status !== "LIVE",
      byTask,
      clickedTaskIds,
      socialByTask,
      profileWallets,
    });
    return NextResponse.json({
      raffle: {
        ...detail,
        chains:
          raffle.collectWallets || raffle.requireWallet
            ? raffle.walletChains
            : [],
        project: raffleProject({
          projectName: raffle.projectName,
          hostHandle: org?.xHandle,
          externalUrl: raffle.externalUrl,
          followUrls: tasks.map((task) => task.actionUrl),
          partner: raffle.collaborationLink?.collaboration.partner,
        }),
      },
      xLinked,
      tasks,
    });
  } catch (err) {
    if (err instanceof AccessError)
      return NextResponse.json({ error: err.message }, { status: err.status });
    return NextResponse.json({ error: "Internal error" }, { status: 500 });
  }
}

const memberRaffleSelect = (userId: string) =>
  ({
    id: true,
    guildId: true,
    projectName: true,
    title: true,
    description: true,
    status: true,
    startAt: true,
    endAt: true,
    spots: true,
    entryCount: true,
    hideEntries: true,
    holdResults: true,
    resultsPublishedAt: true,
    drawnAt: true,
    collectWallets: true,
    requireWallet: true,
    walletChains: true,
    bannerUrl: true,
    requirements: true,
    participants: {
      where: { userId },
      select: { enteredAt: true },
      take: 1,
    },
    winners: {
      where: { userId, replaced: false },
      select: {
        position: true,
        wallet: { select: { chain: true, address: true } },
      },
      take: 1,
    },
    RaffleTask: {
      include: { task: true },
      orderBy: { id: "asc" },
    },
  }) satisfies Prisma.RaffleSelect;

type SelectedRaffle = Prisma.RaffleGetPayload<{
  select: ReturnType<typeof memberRaffleSelect>;
}>;
type StoredWallet = { chain: string; address: string };

/** Saved wallets, read only when a win or an entry rule could use one. */
async function savedWalletsFor(
  userId: string,
  raffles: SelectedRaffle[],
): Promise<StoredWallet[]> {
  if (!raffles.some((r) => r.winners.length > 0 || r.requireWallet)) return [];
  return prisma.walletProfile.findMany({
    where: { userId },
    select: { chain: true, address: true },
  });
}

/** The member's own win, or null until the team lets the results out. */
function memberWin(
  raffle: SelectedRaffle,
  profileWallets: StoredWallet[],
): MemberWin | null {
  const winner = raffle.winners[0];
  if (!winner || !raffleResultsVisible(raffle)) return null;
  const wallet = selectConfiguredWallet(
    winner.wallet,
    profileWallets,
    raffle.walletChains,
  );
  return {
    position: winner.position,
    needsWallet:
      raffle.collectWallets && raffle.walletChains.length > 0 && !wallet,
    chains: raffle.walletChains,
    wallet: wallet
      ? {
          chain: wallet.chain,
          address: maskAddress(decryptSecret(wallet.address)),
        }
      : null,
  };
}

function memberRaffleRow(
  raffle: SelectedRaffle,
  context: {
    org: {
      id: string;
      slug: string;
      name: string;
      logoUrl: string | null;
    } | null;
    /** Finished raffles keep showing steps that were later switched off. */
    historical: boolean;
    byTask: Map<string, CompletionStatus>;
    clickedTaskIds: Set<string>;
    socialByTask: ReturnType<typeof socialStatusMap>;
    profileWallets: StoredWallet[];
  },
) {
  const { byTask, clickedTaskIds, socialByTask } = context;
  return {
    id: raffle.id,
    org: context.org,
    projectName: raffle.projectName,
    title: raffle.title,
    description: raffle.description,
    status: raffle.status,
    startAt: raffle.startAt,
    endAt: raffle.endAt,
    spots: raffle.spots,
    entryCount: raffle.hideEntries ? null : raffle.entryCount,
    bannerUrl: raffle.bannerUrl,
    resultsPending: !raffleResultsVisible(raffle),
    drawn: raffle.drawnAt !== null,
    won: memberWin(raffle, context.profileWallets),
    entered: raffle.participants.length > 0,
    walletMissing:
      raffle.requireWallet &&
      raffle.walletChains.length > 0 &&
      !context.profileWallets.some((wallet) =>
        raffle.walletChains.some((chain) => chain === wallet.chain),
      ),
    enteredAt: raffle.participants[0]?.enteredAt ?? null,
    tasks: [
      ...raffle.RaffleTask.filter(
        (rt) => context.historical || rt.task.active,
      ).map((rt) => ({
        ...taskRow(
          rt.task,
          byTask.get(rt.taskId),
          clickedTaskIds.has(rt.taskId),
          rt.required,
        ),
        source: "RAFFLE",
      })),
      ...getLegacyRaffleTasks(raffle.id, raffle.requirements).map((task) =>
        legacyTaskRow(
          task,
          socialByTask.get(task.key) ??
            (task.sharedKey ? socialByTask.get(task.sharedKey) : undefined),
        ),
      ),
    ],
  };
}

function taskRow(
  task: TaskDefinition,
  status: CompletionStatus | undefined,
  clicked: boolean,
  required: boolean,
) {
  const cfg = (task.config ?? {}) as TaskConfig;
  const actionUrl = taskActionUrl(task.type, cfg);
  const requiresClick = requiresOpenBeforeVerify(task, actionUrl);
  const verified = status === "VERIFIED";
  const waitingForReview = status === "NEEDS_REVIEW";
  const opened = clicked || verified || !requiresClick;

  return {
    id: task.id,
    kind: "VERIFICATION",
    source: "STANDALONE",
    type: task.type,
    typeLabel: TASK_TYPE_LABELS[task.type],
    title: task.title,
    description:
      task.description ??
      (requiresClick
        ? "Open the task, complete it, then verify here to earn points."
        : null),
    required,
    points: task.points,
    active: task.active,
    actionUrl,
    status: verified
      ? "VERIFIED"
      : waitingForReview
        ? "NEEDS_REVIEW"
        : requiresClick
          ? opened
            ? "CLICKED"
            : "ACTION_REQUIRED"
          : (status ?? "NOT_STARTED"),
    verifiable: true,
    requiresClick,
    clicked: opened,
  };
}

function requiresOpenBeforeVerify(
  task: TaskDefinition,
  actionUrl: string | null,
) {
  if (!actionUrl) return false;
  return (
    task.type === "X_FOLLOW" ||
    task.type === "X_LIKE" ||
    task.type === "X_REPOST" ||
    task.type === "X_COMMENT" ||
    task.type === "VISIT_LINK"
  );
}

function legacyTaskRow(
  task: {
    id: string;
    key: string;
    sharedKey: string | null;
    label: string;
    url: string | null;
  },
  status?: { clicked: boolean; verified: boolean },
) {
  return {
    id: task.id,
    kind: "SOCIAL",
    type: "SOCIAL_TASK",
    typeLabel: "Raffle step",
    title: task.label,
    description: task.url
      ? "Open the link, complete the step, then verify it here."
      : "Complete this step, then verify it here.",
    required: true,
    points: 0,
    active: true,
    actionUrl: task.url,
    status: status?.verified
      ? "VERIFIED"
      : status?.clicked
        ? "CLICKED"
        : "ACTION_REQUIRED",
    verifiable: true,
    requiresClick: Boolean(task.url),
    clicked: Boolean(status?.clicked || status?.verified || !task.url),
  };
}

function socialStatusMap(logs: { action: string; metadata: unknown }[]) {
  const map = new Map<string, { clicked: boolean; verified: boolean }>();
  for (const log of logs) {
    const metadata = (log.metadata ?? {}) as {
      taskKey?: unknown;
      sharedTaskKey?: unknown;
    };
    const keys = [metadata.taskKey, metadata.sharedTaskKey].filter(
      (key): key is string => typeof key === "string",
    );
    for (const key of keys) {
      const current = map.get(key) ?? { clicked: false, verified: false };
      if (log.action === LEGACY_TASK_CLICK) current.clicked = true;
      if (log.action === LEGACY_TASK_VERIFY) {
        current.clicked = true;
        current.verified = true;
      }
      map.set(key, current);
    }
  }
  return map;
}
