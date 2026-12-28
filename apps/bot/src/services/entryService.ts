import { type GuildMember } from "discord.js";
import {
  prisma,
  LogCategory,
  RaffleStatus,
  type WalletChain,
  syncCampaignsForRaffle,
  recordRaffleParticipant,
  removeRaffleParticipant,
  evaluateTelegramEligibility,
  raffleStepUrl,
  checkFollowStep,
  followStepHandle,
  raffleStepDone,
  followChecksOn,
} from "@kos/db";
import { createHash } from "node:crypto";
import {
  evaluateEligibility,
  parseRequirements,
} from "./eligibilityService.js";
import { upsertUser } from "./userService.js";
import { audit } from "./auditService.js";
import { logger } from "../logger.js";
import { config } from "../config.js";
import {
  awardTaskPoints,
  notifyPointsChannel,
  taskActionUrl,
  type TaskConfig,
} from "./pointsService.js";

export type MissingTaskDefinition = {
  kind: "task";
  raffleId: number;
  taskId: string;
  label: string;
  url: string | null;
  points: number;
};

export type MissingLegacyTask = {
  kind: "legacy";
  raffleId: number;
  index: number;
  hash: string;
  key: string;
  sharedKey: string | null;
  label: string;
  url: string | null;
  /** The X account to follow, when that is what the step asks. */
  followHandle: string | null;
};

export type MissingEntryTask = MissingTaskDefinition | MissingLegacyTask;

export type EnterOutcome =
  | {
      status: "entered";
      entryCount: number;
      missingWalletChains: WalletChain[];
    }
  | { status: "duplicate" }
  | { status: "ineligible"; reasons: string[] }
  | { status: "no_wallet"; chains: WalletChain[] }
  | {
      status: "tasks_incomplete";
      missing: MissingEntryTask[];
      /** A follow has to be checked and this member hasn't connected X. */
      needsX: boolean;
    }
  | { status: "closed" }
  | { status: "error" };

export type LeaveOutcome =
  | { status: "left"; entryCount: number }
  | { status: "not_entered" }
  | { status: "closed" }
  | { status: "error" };

/**
 * Attempt to enter `member` into the raffle. Verifies the raffle is LIVE,
 * checks eligibility + blacklist, prevents duplicates, and records an entry
 * snapshot — all inside a transaction so entryCount stays consistent.
 */
export async function enterRaffle(
  raffleId: number,
  member: GuildMember,
): Promise<EnterOutcome> {
  const raffle = await prisma.raffle.findUnique({
    where: { id: raffleId },
    include: { eligibleRoles: true },
  });
  if (!raffle) return { status: "error" };
  if (raffle.status !== RaffleStatus.LIVE) return { status: "closed" };

  const eligibility = await evaluateEligibility(member, raffle);
  if (!eligibility.eligible) {
    return { status: "ineligible", reasons: eligibility.reasons };
  }

  const telegramEligibility = await evaluateTelegramEligibility(prisma, {
    raffleId,
    userId: member.id,
    checkAt: "ENTRY",
    botToken: config.TELEGRAM_BOT_TOKEN,
  });
  if (telegramEligibility.status !== "eligible") {
    return {
      status: "ineligible",
      reasons: telegramEligibility.reasons,
    };
  }

  // Hard wallet gate: must have a registered wallet for one of the chains.
  if (raffle.requireWallet && raffle.walletChains.length > 0) {
    const have = await prisma.walletProfile.count({
      where: { userId: member.id, chain: { in: raffle.walletChains } },
    });
    if (have === 0) return { status: "no_wallet", chains: raffle.walletChains };
  }

  // Task Engine gate: all required verification tasks must be VERIFIED.
  const missingTasks = await checkRequiredTasks(
    raffle.id,
    member,
    raffle.requirements,
  );
  if (missingTasks.length > 0) {
    return {
      status: "tasks_incomplete",
      missing: missingTasks,
      needsX: await needsXAccount(missingTasks, member.id),
    };
  }

  await upsertUser({
    id: member.id,
    username: member.user.username,
    globalName: member.user.globalName,
    avatarUrl: member.user.displayAvatarURL(),
  });

  try {
    const weight = await entryWeightForMember(raffle, member);
    const recorded = await recordRaffleParticipant(prisma, {
      raffleId,
      userId: member.id,
      username: member.user.username,
      accountCreatedAt: new Date(member.user.createdTimestamp),
      joinedGuildAt: member.joinedTimestamp
        ? new Date(member.joinedTimestamp)
        : null,
      flagged: eligibility.flags.length > 0,
      flagReason: eligibility.flags.length
        ? eligibility.flags.join(", ")
        : null,
      weight,
    });
    if (!recorded.changed || recorded.entryCount === null) {
      return { status: "duplicate" };
    }
    const entryCount = recorded.entryCount;

    await audit({
      guildId: raffle.guildId,
      raffleId,
      category: LogCategory.ENTRY,
      action: "ENTRY_ADD",
      message: `${member.user.username} entered raffle #${raffleId}`,
      actorId: member.id,
      metadata: eligibility.flags.length
        ? { flags: eligibility.flags }
        : undefined,
    });

    const campaigns = await syncCampaignsForRaffle(prisma, raffleId, member.id);
    for (const campaign of campaigns) {
      if (!campaign.awardedPoints) continue;
      await notifyPointsChannel({
        organizationId: campaign.organizationId,
        userId: member.id,
        delta: campaign.awardedPoints,
        reason: `completed campaign ${campaign.title}`,
      });
    }

    // Which of the raffle's wallet chains does this user still need to register?
    let missingWalletChains: WalletChain[] = [];
    if (raffle.collectWallets && raffle.walletChains.length > 0) {
      const have = await prisma.walletProfile.findMany({
        where: { userId: member.id, chain: { in: raffle.walletChains } },
        select: { chain: true },
      });
      const haveSet = new Set(have.map((p) => p.chain));
      missingWalletChains = raffle.walletChains.filter((c) => !haveSet.has(c));
    }

    return { status: "entered", entryCount, missingWalletChains };
  } catch (err) {
    logger.error({ err, raffleId, userId: member.id }, "enterRaffle failed");
    return { status: "error" };
  }
}

/** Remove `member`'s entry from a LIVE raffle. */
export async function leaveRaffle(
  raffleId: number,
  member: GuildMember,
): Promise<LeaveOutcome> {
  const raffle = await prisma.raffle.findUnique({
    where: { id: raffleId },
    select: { status: true, guildId: true },
  });
  if (!raffle) return { status: "error" };
  if (raffle.status !== RaffleStatus.LIVE) return { status: "closed" };

  try {
    const removed = await removeRaffleParticipant(prisma, {
      raffleId,
      userId: member.id,
    });
    if (!removed.changed || removed.entryCount === null) {
      return { status: "not_entered" };
    }
    const entryCount = removed.entryCount;

    await audit({
      guildId: raffle.guildId,
      raffleId,
      category: LogCategory.ENTRY,
      action: "ENTRY_REMOVE",
      message: `${member.user.username} left raffle #${raffleId}`,
      actorId: member.id,
    });

    return { status: "left", entryCount };
  } catch (err) {
    logger.error({ err, raffleId, userId: member.id }, "leaveRaffle failed");
    return { status: "error" };
  }
}

async function entryWeightForMember(
  raffle: { guildId: string; useRoleWeights: boolean },
  member: GuildMember,
): Promise<number> {
  if (!raffle.useRoleWeights) return 1;
  const roleIds = [...member.roles.cache.keys()];
  if (roleIds.length === 0) return 1;
  const conn = await prisma.guildConnection.findUnique({
    where: { guildId: raffle.guildId },
    select: { organizationId: true },
  });
  if (!conn) return 1;
  const weights = await prisma.roleWeight.findMany({
    where: {
      organizationId: conn.organizationId,
      guildId: raffle.guildId,
      roleId: { in: roleIds },
    },
    select: { multiplier: true },
  });
  return Math.max(
    1,
    ...weights.map((w) => Math.max(1, Math.min(100, w.multiplier))),
  );
}

/**
 * Task Engine gate (Phase 3). Returns the titles of REQUIRED verification
 * tasks the user hasn't completed. Discord tasks are auto-verified inline —
 * the bot is holding the member object, so join/role checks are free — which
 * means a raffle gated only on Discord tasks needs zero dashboard round-trip.
 */
async function checkRequiredTasks(
  raffleId: number,
  member: GuildMember,
  requirements: unknown,
): Promise<MissingEntryTask[]> {
  const links = await prisma.raffleTask.findMany({
    where: { raffleId, required: true, task: { active: true } },
    include: { task: true },
  });
  const missing: MissingEntryTask[] = [];

  if (links.length > 0) {
    const completions = await prisma.taskCompletion.findMany({
      where: { userId: member.id, taskId: { in: links.map((l) => l.taskId) } },
      select: { taskId: true, status: true },
    });
    const statusByTask = new Map(completions.map((c) => [c.taskId, c.status]));

    for (const { task } of links) {
      if (statusByTask.get(task.id) === "VERIFIED") {
        await awardTaskPoints({
          organizationId: task.organizationId,
          userId: member.id,
          taskId: task.id,
          taskTitle: task.title,
          points: task.points,
        });
        continue;
      }

      // Inline auto-verify for Discord tasks in THIS guild.
      const cfg = (task.config ?? {}) as { guildId?: string; roleId?: string };
      const inThisGuild = cfg.guildId === member.guild.id;
      const passes =
        inThisGuild &&
        (task.type === "DISCORD_JOIN" ||
          (task.type === "DISCORD_ROLE" &&
            cfg.roleId &&
            member.roles.cache.has(cfg.roleId)));

      if (passes) {
        await prisma.taskCompletion
          .upsert({
            where: { taskId_userId: { taskId: task.id, userId: member.id } },
            create: {
              taskId: task.id,
              userId: member.id,
              status: "VERIFIED",
              verifiedAt: new Date(),
              evidence: {
                method: "bot_inline_check",
                guildId: cfg.guildId,
                at: new Date().toISOString(),
              },
            },
            update: {
              status: "VERIFIED",
              verifiedAt: new Date(),
              evidence: {
                method: "bot_inline_check",
                guildId: cfg.guildId,
                at: new Date().toISOString(),
              },
            },
          })
          .catch(() => undefined);
        await awardTaskPoints({
          organizationId: task.organizationId,
          userId: member.id,
          taskId: task.id,
          taskTitle: task.title,
          points: task.points,
        });
        continue;
      }

      missing.push({
        kind: "task",
        raffleId,
        taskId: task.id,
        label: task.title,
        url: taskActionUrl(task.type, (task.config ?? {}) as TaskConfig),
        points: task.points,
      });
    }
  }

  const legacyTasks = legacySocialTasks(raffleId, requirements);
  if (legacyTasks.length > 0) {
    const logs = await prisma.log.findMany({
      where: {
        actorId: member.id,
        action: "SOCIAL_TASK_VERIFY",
      },
      select: { metadata: true },
    });
    const followsChecked = await followChecksOn(prisma);
    missing.push(
      ...legacyTasks.filter(
        (task) => !raffleStepDone(task, logs, followsChecked),
      ),
    );
  }

  return missing;
}

/** Whether one of these steps is a checked follow and the member has no X yet. */
async function needsXAccount(
  tasks: MissingEntryTask[],
  userId: string,
): Promise<boolean> {
  if (!tasks.some((task) => task.kind === "legacy" && task.followHandle))
    return false;
  if (!(await followChecksOn(prisma))) return false;
  const linked = await prisma.connectedAccount.findUnique({
    where: { userId_provider: { userId, provider: "X" } },
    select: { id: true },
  });
  return linked === null;
}

export async function verifyLegacyRaffleTaskForMember({
  raffleId,
  index,
  hash,
  member,
}: {
  raffleId: number;
  index: number;
  hash: string;
  member: GuildMember;
}): Promise<
  | { ok: true; label: string }
  | {
      ok: false;
      error: string;
      /** Set when the member can fix it and try the same step again. */
      retry?: { task: MissingLegacyTask; needsX: boolean };
    }
> {
  const raffle = await prisma.raffle.findUnique({
    where: { id: raffleId },
    select: { id: true, guildId: true, status: true, requirements: true },
  });
  if (!raffle || raffle.guildId !== member.guild.id) {
    return { ok: false, error: "Task not found for this server." };
  }
  if (raffle.status !== RaffleStatus.LIVE) {
    return { ok: false, error: "This raffle is not open for entries." };
  }

  const task = legacySocialTasks(raffle.id, raffle.requirements).find(
    (t) => t.index === index && t.hash === hash,
  );
  if (!task) return { ok: false, error: "Task not found for this raffle." };

  await upsertUser({
    id: member.id,
    username: member.user.username,
    globalName: member.user.globalName,
    avatarUrl: member.user.displayAvatarURL(),
  });

  const followsChecked = await followChecksOn(prisma);
  const confirmations = await prisma.log.findMany({
    where: {
      actorId: member.id,
      action: "SOCIAL_TASK_VERIFY",
      OR: [
        {
          raffleId: raffle.id,
          metadata: { path: ["taskKey"], equals: task.key },
        },
        ...(task.sharedKey
          ? [{ metadata: { path: ["sharedTaskKey"], equals: task.sharedKey } }]
          : []),
      ],
    },
    select: { metadata: true },
  });
  if (raffleStepDone(task, confirmations, followsChecked))
    return { ok: true, label: task.label };

  let method = "discord_click_attest";
  let follow: { target: string; outcome: string; xHandle: string | null } | null =
    null;
  if (followsChecked && task.followHandle) {
    const check = await checkFollowStep(prisma, {
      userId: member.id,
      targetHandle: task.followHandle,
      raffleId: raffle.id,
      guildId: raffle.guildId,
    });
    if (!check.ok)
      return {
        ok: false,
        error: check.reason,
        retry: { task, needsX: check.action === "link_x" },
      };
    method = check.method;
    follow = {
      target: task.followHandle,
      outcome: check.outcome,
      xHandle: check.xHandle,
    };
  }

  await audit({
    guildId: raffle.guildId,
    raffleId: raffle.id,
    category: LogCategory.ENTRY,
    action: "SOCIAL_TASK_VERIFY",
    message: `${member.user.username} verified "${task.label}" for raffle #${raffle.id}`,
    actorId: member.id,
    metadata: {
      taskKey: task.key,
      sharedTaskKey: task.sharedKey,
      label: task.label,
      url: task.url,
      method,
      ...(follow ? { follow } : {}),
    },
  });

  return { ok: true, label: task.label };
}

export function legacySocialTasks(
  raffleId: number,
  requirements: unknown,
): MissingLegacyTask[] {
  const tasks = parseRequirements(requirements).tasks ?? [];
  return tasks.flatMap((task, index) => {
    if (!task.label.trim()) return [];
    const url = task.url?.trim() || null;
    const hash = createHash("sha1")
      .update(`${task.label.trim()}\n${url ?? ""}`)
      .digest("hex")
      .slice(0, 12);
    return [
      {
        kind: "legacy" as const,
        raffleId,
        index,
        hash,
        key: `legacy:${raffleId}:${index}:${hash}`,
        sharedKey: url ? legacyTaskSharedKey(url) : null,
        label: task.label.trim(),
        url: raffleStepUrl(task.label, url),
        followHandle: followStepHandle(task.label, url),
      },
    ];
  });
}

function legacyTaskSharedKey(url: string): string {
  return `legacy-url:${createHash("sha1").update(url.trim()).digest("hex").slice(0, 16)}`;
}
