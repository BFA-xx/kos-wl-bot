import type { PrismaClient } from "@prisma/client";
import { FOLLOW_CHECKED, FOLLOW_UNCHECKED } from "./raffle-steps.js";
import { xRecheckCooldownMs } from "./x-usage.js";
import { verifyXFollow, type XFollowOutcome } from "./x-verify.js";

/**
 * Checks a raffle's typed "Follow @name" step against X.
 *
 * Discord, the site and Telegram all confirm steps through this, so a raffle has
 * the same rule wherever someone enters. It only says no when X gave a clear
 * answer or the member has no working X connection. When the problem is ours or
 * X's, the step falls back to the member's word instead of closing the raffle.
 */
export type FollowStepCheck =
  | {
      ok: true;
      method: typeof FOLLOW_CHECKED | typeof FOLLOW_UNCHECKED;
      outcome: XFollowOutcome;
      xHandle: string | null;
    }
  | { ok: false; reason: string; action: "link_x" | null };

/** When someone may ask X about the same account again, after a "no". */
const askAgainAt = new Map<string, number>();
const running = new Set<string>();

export async function checkFollowStep(
  db: PrismaClient,
  input: {
    userId: string;
    targetHandle: string;
    raffleId: number;
    guildId: string;
  },
): Promise<FollowStepCheck> {
  const { targetHandle: target } = input;
  const key = `${input.userId}:${target.toLowerCase()}`;
  const now = Date.now();
  for (const [name, at] of askAgainAt) if (at <= now) askAgainAt.delete(name);

  const no = (reason: string, action: "link_x" | null = null) =>
    ({ ok: false, reason, action }) as const;
  if (running.has(key)) return no("Already checking. Give it a moment.");
  const wait = askAgainAt.get(key);
  if (wait)
    return no(`Just checked. Try again in ${Math.ceil((wait - now) / 1000)}s.`);

  running.add(key);
  try {
    // Whose raffle this is, so each team's checks can be told apart.
    const team = await db.guildConnection.findUnique({
      where: { guildId: input.guildId },
      select: { organizationId: true },
    });
    const check = await verifyXFollow(db, {
      userId: input.userId,
      targetHandle: target,
      raffleId: input.raffleId,
      organizationId: team?.organizationId,
    });
    switch (check.outcome) {
      case "following":
      // A private account can only show a sent request: the member did their part.
      case "follow_pending":
        return {
          ok: true,
          method: FOLLOW_CHECKED,
          outcome: check.outcome,
          xHandle: check.handle ?? null,
        };
      case "not_following":
        askAgainAt.set(key, Date.now() + xRecheckCooldownMs());
        return no(
          check.handle
            ? `Your X account @${check.handle} isn’t following @${target} yet. Follow it, then try again.`
            : `You’re not following @${target} yet. Follow it, then try again.`,
        );
      case "unlinked":
        return no(
          "Connect your X account to Mazli first, then try again.",
          "link_x",
        );
      case "token_expired":
        return no(
          "Your X connection has expired. Connect X to Mazli again, then try again.",
          "link_x",
        );
      default:
        return {
          ok: true,
          method: FOLLOW_UNCHECKED,
          outcome: check.outcome,
          xHandle: check.handle ?? null,
        };
    }
  } finally {
    running.delete(key);
  }
}
