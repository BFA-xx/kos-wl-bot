import { checkFollowStep, followChecksOn, raffleStepDone } from "@kos/db";
import { LogCategory } from "@prisma/client";
import { prisma } from "@/lib/db";
import {
  LEGACY_TASK_VERIFY,
  type LegacyRaffleTask,
} from "@/lib/legacy-raffle-tasks";

/** Whether this member's saved confirmations already cover the step. */
export async function legacyTaskConfirmed(
  userId: string,
  raffleId: number,
  task: LegacyRaffleTask,
): Promise<boolean> {
  const confirmations = await prisma.log.findMany({
    where: {
      actorId: userId,
      action: LEGACY_TASK_VERIFY,
      OR: [
        { raffleId, metadata: { path: ["taskKey"], equals: task.key } },
        ...(task.sharedKey
          ? [{ metadata: { path: ["sharedTaskKey"], equals: task.sharedKey } }]
          : []),
      ],
    },
    select: { metadata: true },
  });
  return raffleStepDone(task, confirmations, await followChecksOn(prisma));
}

export type LegacyTaskConfirmation =
  | { ok: true }
  | { ok: false; reason: string; action: "link_x" | null };

/**
 * Confirm a step for a member who says it is done: a follow is checked with X,
 * anything else takes their word. Not for steps `legacyTaskConfirmed` covers.
 */
export async function confirmLegacyRaffleTask(input: {
  guildId: string;
  raffleId: number;
  userId: string;
  username: string;
  task: LegacyRaffleTask;
  /** Where they said so, kept when nothing else backs the confirmation. */
  method: "telegram_attest" | "click_attest";
}): Promise<LegacyTaskConfirmation> {
  const { task } = input;
  let proof: object = { method: input.method };
  if (task.followHandle && (await followChecksOn(prisma))) {
    const check = await checkFollowStep(prisma, {
      userId: input.userId,
      targetHandle: task.followHandle,
      raffleId: input.raffleId,
      guildId: input.guildId,
    });
    if (!check.ok) return check;
    proof = {
      method: check.method,
      follow: {
        target: task.followHandle,
        outcome: check.outcome,
        xHandle: check.xHandle,
      },
    };
  }

  await prisma.log.create({
    data: {
      guildId: input.guildId,
      raffleId: input.raffleId,
      actorId: input.userId,
      category: LogCategory.ENTRY,
      action: LEGACY_TASK_VERIFY,
      message: `${input.username} verified "${task.label}" for raffle #${input.raffleId}`,
      metadata: {
        taskId: task.id,
        taskKey: task.key,
        sharedTaskKey: task.sharedKey,
        label: task.label,
        url: task.url,
        ...proof,
      },
    },
  });
  return { ok: true };
}
