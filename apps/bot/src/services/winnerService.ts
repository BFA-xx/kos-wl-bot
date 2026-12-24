import { type Client } from "discord.js";
import {
  prisma,
  LogCategory,
  Prisma,
  RaffleStatus,
  enqueueTelegramRaffleEvent,
  evaluateTelegramEligibility,
  raffleManualReplacementWhere,
  raffleReplacementWhere,
  type RerollOptions,
} from "@kos/db";
import {
  verifiableSample,
  verifiableWeightedSample,
  generateDrawSeed,
} from "../utils/random.js";
import { buildWinnerPosts } from "../embeds/winnerPost.js";
import {
  getRaffle,
  fetchTextChannel,
  refreshRaffleMessage,
} from "./raffleService.js";
import { asCard } from "../embeds/card.js";
import { dmWinnersForWallets } from "./walletService.js";
import { isBlacklisted } from "./blacklistService.js";
import { audit } from "./auditService.js";
import { generateAndDeliverProof } from "./proofService.js";
import { logger } from "../logger.js";
import { publicRafflePath } from "../utils/raffleShare.js";
import { syncCollaborationForRaffle } from "./collaborationService.js";
import { config } from "../config.js";

interface DrawnWinner {
  userId: string;
  username: string;
  participantId: number;
  weight: number;
}

/**
 * Close a raffle and draw winners. Idempotent: if the raffle is already
 * ENDED/CANCELLED it does nothing. Held raffles stop after the private draw;
 * standard raffles continue through the result-publishing pipeline.
 */
export async function closeAndDraw(
  client: Client,
  raffleId: number,
  actorId?: string,
): Promise<boolean> {
  const raffle = await getRaffle(raffleId);
  if (!raffle) return false;
  if (
    raffle.status === RaffleStatus.ENDED ||
    raffle.status === RaffleStatus.CANCELLED
  ) {
    return false;
  }

  // Eligible pool = entered users who are not currently blacklisted.
  const participants = await prisma.participant.findMany({
    where: { raffleId },
    select: { id: true, userId: true, username: true, weight: true },
  });
  const hasTelegramDrawRules =
    (await prisma.raffleEligibilityRule.count({
      where: {
        raffleId,
        provider: { in: ["TELEGRAM", "KOS"] },
        checkAt: { in: ["DRAW", "BOTH"] },
      },
    })) > 0;
  const pool: DrawnWinner[] = [];
  for (const p of participants) {
    if (await isBlacklisted(raffle.guildId, p.userId)) continue;
    if (hasTelegramDrawRules) {
      const telegram = await evaluateTelegramEligibility(prisma, {
        raffleId,
        userId: p.userId,
        checkAt: "DRAW",
        botToken: config.TELEGRAM_BOT_TOKEN,
      });
      if (telegram.status === "unavailable") {
        throw new Error(
          `Telegram draw eligibility unavailable for raffle #${raffleId}`,
        );
      }
      if (telegram.status === "ineligible") continue;
    }
    pool.push({
      userId: p.userId,
      username: p.username,
      participantId: p.id,
      weight: p.weight,
    });
  }

  const { seed, hash } = generateDrawSeed();
  const drawn = raffle.useRoleWeights
    ? verifiableWeightedSample(
        pool,
        raffle.spots,
        seed,
        (p) => p.userId,
        (p) => p.weight,
      )
    : verifiableSample(pool, raffle.spots, seed, (p) => p.userId);

  const endedAt =
    raffle.endAt.getTime() < Date.now() ? raffle.endAt : new Date();

  const drawnAt = new Date();
  const claimed = await prisma.$transaction(async (tx) => {
    const transition = await tx.raffle.updateMany({
      where: { id: raffleId, status: raffle.status },
      data: {
        status: RaffleStatus.ENDED,
        endedAt,
        drawnAt,
        drawSeed: seed,
        drawSeedHash: hash,
      },
    });
    if (transition.count === 0) return false;
    if (drawn.length > 0) {
      await tx.winner.createMany({
        data: drawn.map((w, i) => ({
          raffleId,
          userId: w.userId,
          username: w.username,
          position: i + 1,
          participantId: w.participantId,
        })),
      });
    }
    return true;
  });
  if (!claimed) {
    logger.info(
      { raffleId },
      "draw skipped because another worker already claimed the raffle",
    );
    return false;
  }

  await audit({
    guildId: raffle.guildId,
    raffleId,
    category: LogCategory.WINNER,
    action: "RAFFLE_DRAW",
    message: `Drew ${drawn.length} winner(s) from ${pool.length} eligible entries`,
    actorId: actorId ?? null,
    metadata: {
      drawSeedHash: hash,
      spots: raffle.spots,
      weighted: raffle.useRoleWeights,
      heldForReview: raffle.holdResults,
      totalWeight: pool.reduce((sum, p) => sum + Math.max(1, p.weight), 0),
    },
  });

  // Lock the entry controls immediately. A held raffle shows that its result is
  // under team review without exposing the provisional winners.
  await refreshRaffleMessage(client, raffleId).catch(() => undefined);
  if (raffle.holdResults) {
    await audit({
      guildId: raffle.guildId,
      raffleId,
      category: LogCategory.WINNER,
      action: "RAFFLE_RESULTS_HELD",
      message: "Provisional winners drawn and held for team review",
      actorId: actorId ?? null,
    });
    return true;
  }

  await publishRaffleResults(client, raffleId, actorId);
  return true;
}

/**
 * Release an ended raffle's current winners to every member-facing surface.
 * The DB claim makes this idempotent, so scheduler retries or repeated command
 * clicks cannot publish duplicate announcements.
 */
export async function publishRaffleResults(
  client: Client,
  raffleId: number,
  actorId?: string,
): Promise<boolean> {
  const raffle = await getRaffle(raffleId);
  if (!raffle || raffle.status !== RaffleStatus.ENDED) return false;

  const publishedAt = new Date();
  const winners = await prisma.$transaction(async (tx) => {
    const transition = await tx.raffle.updateMany({
      where: {
        id: raffleId,
        status: RaffleStatus.ENDED,
        resultsPublishedAt: null,
        rerollRequestedAt: null,
      },
      data: {
        resultsPublishedAt: publishedAt,
        resultsPublishRequestedAt: null,
        resultsPublishRequestedBy: null,
      },
    });
    if (transition.count === 0) return null;

    const activeWinners = await tx.winner.findMany({
      where: { raffleId, replaced: false },
      orderBy: { position: "asc" },
      select: { userId: true, username: true, manuallySelected: true },
    });
    const reward = await tx.kosRewardDefinition.findUnique({
      where: { event: "RAFFLE_WON" },
    });
    if (reward?.enabled && activeWinners.length > 0) {
      const identities = await tx.kosIdentity.findMany({
        where: {
          legacyUserId: {
            in: activeWinners.map((winner) => winner.userId),
          },
        },
        select: { id: true, legacyUserId: true },
      });
      if (identities.length > 0) {
        await tx.kosPointTransaction.createMany({
          data: identities.map((identity) => ({
            identityId: identity.id,
            event: "RAFFLE_WON",
            amount: reward.points,
            reason: `Won Mazli raffle #${raffleId}`,
            source: "kos_raffle_winner",
            referenceId: `${raffleId}:${identity.legacyUserId}`,
          })),
          skipDuplicates: true,
        });
      }
    }
    return activeWinners;
  });
  if (!winners) return false;

  await audit({
    guildId: raffle.guildId,
    raffleId,
    category: LogCategory.WINNER,
    action: "RAFFLE_RESULTS_PUBLISHED",
    message: `Published ${winners.length} final winner(s)`,
    actorId: actorId ?? null,
    metadata: { heldForReview: raffle.holdResults },
  });

  const eventMarker = publishedAt.toISOString();
  await enqueueTelegramRaffleEvent(prisma, {
    raffleId,
    event: "RAFFLE_COMPLETED",
    marker: eventMarker,
  }).catch((err) =>
    logger.warn({ err, raffleId }, "Telegram completion event queue failed"),
  );
  await enqueueTelegramRaffleEvent(prisma, {
    raffleId,
    event: "WINNER_SELECTED",
    marker: eventMarker,
  }).catch((err) =>
    logger.warn({ err, raffleId }, "Telegram winner event queue failed"),
  );

  const participants = await prisma.participant.findMany({
    where: { raffleId },
    select: { userId: true },
  });
  // Web-parity notifications: winners get a WIN, other entrants a RESULT.
  await notifyRaffleResults(
    raffleId,
    raffle.guildId,
    raffle.projectName,
    winners,
    participants,
  ).catch((err) =>
    logger.warn({ err, raffleId }, "result notifications failed"),
  );

  // Replace the held-review message, if any, with the final ended state.
  await refreshRaffleMessage(client, raffleId).catch(() => undefined);

  // Announce winners.
  const messageLink = await announceWinners(client, raffleId, winners);

  // Wallet collection DMs.
  if (raffle.collectWallets && winners.length > 0) {
    await dmWinnersForWallets(client, raffle, winners).catch((err) =>
      logger.warn({ err, raffleId }, "wallet DM step failed"),
    );
  }

  // Proof generation + delivery.
  await generateAndDeliverProof(client, raffleId, messageLink).catch((err) =>
    logger.error({ err, raffleId }, "proof generation failed"),
  );

  await syncCollaborationForRaffle(raffleId).catch((err) =>
    logger.warn({ err, raffleId }, "Collab Hub sync failed"),
  );
  return true;
}

/**
 * Create in-app notifications for a completed draw (shown in the website's
 * bell). Winners get a WIN; everyone else who entered gets a RESULT. Links go
 * to the community's public raffle page when the guild is connected to an org.
 */
async function notifyRaffleResults(
  raffleId: number,
  guildId: string,
  projectName: string,
  winners: { userId: string }[],
  participants: { userId: string }[],
): Promise<void> {
  const conn = await prisma.guildConnection.findUnique({
    where: { guildId },
    include: { organization: { select: { slug: true } } },
  });
  const link = conn
    ? publicRafflePath(raffleId, conn.organization.slug, projectName)
    : "/me/history";

  const winnerIds = new Set(winners.map((w) => w.userId));
  const losers = participants.filter((p) => !winnerIds.has(p.userId));

  await prisma.notification.createMany({
    data: [
      ...winners.map((w) => ({
        userId: w.userId,
        type: "WIN",
        title: `You won ${projectName}! 🎉`,
        body: "Congratulations — check the raffle for details and make sure your wallet is registered.",
        link,
      })),
      ...losers.map((p) => ({
        userId: p.userId,
        type: "RESULT",
        title: `Results are in for ${projectName}`,
        body: "Winners have been drawn — better luck next time.",
        link,
      })),
    ],
  });
}

async function announceWinners(
  client: Client,
  raffleId: number,
  winners: { userId: string; username: string; manuallySelected: boolean }[],
): Promise<string | null> {
  const raffle = await getRaffle(raffleId);
  if (!raffle) return null;
  const channelId = raffle.announceChannelId ?? raffle.channelId;
  if (!channelId) return null;

  const channel = await fetchTextChannel(client, channelId);
  if (!channel) return null;

  const connection = await prisma.guildConnection.findUnique({
    where: { guildId: raffle.guildId },
    select: { organization: { select: { name: true, slug: true } } },
  });
  const community = connection?.organization;

  const posts = buildWinnerPosts({
    id: raffle.id,
    communityName: community?.name ?? channel.guild.name,
    projectName: raffle.projectName,
    title: raffle.title,
    spots: raffle.spots,
    entryCount: raffle.hideEntries ? undefined : raffle.entryCount,
    endedAt: raffle.endedAt ?? new Date(),
    winners,
    drawSeedHash: raffle.drawSeedHash,
    bannerUrl: raffle.bannerUrl,
    pageUrl: community
      ? new URL(
          publicRafflePath(raffle.id, community.slug, raffle.projectName),
          config.PUBLIC_RAFFLE_ORIGIN,
        ).toString()
      : null,
  });

  let first: string | null = null;
  for (const { components, notify } of posts) {
    const message = await channel
      .send({ ...asCard(components), allowedMentions: { users: notify } })
      .catch((err) => {
        logger.warn({ err, raffleId }, "winner announcement failed");
        return null;
      });
    if (!message) break;
    first ??= `https://discord.com/channels/${raffle.guildId}/${channel.id}/${message.id}`;
  }
  return first;
}

interface RerollResult {
  replaced: { userId: string; username: string }[];
  added: { userId: string; username: string }[];
}

/** Replace winners through a random draw or a team member's explicit pick. */
export async function rerollWinners(
  client: Client,
  raffleId: number,
  actorId: string,
  options: RerollOptions,
  requestedAt?: Date,
): Promise<RerollResult | null> {
  const manual = options.mode === "manual" ? options : null;
  // Telegram draw checks may call an external API. Do them before taking the lock.
  const eligibility = manual
    ? await evaluateTelegramEligibility(prisma, {
        raffleId,
        userId: manual.replacementUserId,
        checkAt: "DRAW",
        botToken: config.TELEGRAM_BOT_TOKEN,
      })
    : null;

  const reroll = await prisma.$transaction(async (tx) => {
    // Serialize rerolls with each other and with the transition to published.
    await tx.$queryRaw`SELECT id FROM "raffles" WHERE id = ${raffleId} FOR UPDATE`;
    const raffle = await tx.raffle.findUnique({ where: { id: raffleId } });
    if (!raffle || raffle.status !== RaffleStatus.ENDED) return null;

    if (requestedAt) {
      if (raffle.rerollRequestedAt?.getTime() !== requestedAt.getTime())
        return null;
      // Commit the queue acknowledgement with the mutation, so another worker
      // cannot run the same request and a rolled-back transaction can retry.
      await tx.raffle.update({
        where: { id: raffleId },
        data: { rerollRequestedAt: null, rerollRequest: Prisma.DbNull },
      });
    } else if (
      raffle.rerollRequestedAt ||
      raffle.resultsPublishRequestedAt ||
      (!raffle.holdResults && !raffle.resultsPublishedAt)
    ) {
      return null;
    }

    const currentWinners = await tx.winner.findMany({
      where: { raffleId, replaced: false },
      orderBy: { position: "asc" },
    });
    let toReplace = currentWinners;
    if (manual) {
      toReplace = currentWinners.filter(
        (w) => w.userId === manual.winnerUserId,
      );
    } else if (options.mode === "single" || options.mode === "multiple") {
      if (options.userIds?.length) {
        const ids = new Set(options.userIds);
        toReplace = currentWinners.filter((w) => ids.has(w.userId));
      } else if (options.count) {
        toReplace = currentWinners.slice(0, options.count);
      }
    }

    const participants = await tx.participant.findMany({
      where: {
        ...(manual
          ? {
              ...raffleManualReplacementWhere(raffleId, raffle.guildId),
              userId: manual.replacementUserId,
            }
          : raffleReplacementWhere(raffleId, raffle.guildId)),
      },
      select: { id: true, userId: true, username: true, weight: true },
    });
    const pool = participants.map(({ id, ...participant }) => ({
      ...participant,
      participantId: id,
    }));
    let failure: string | null = null;
    if (manual && toReplace.length !== 1) {
      failure = "The winner you selected is no longer active.";
    } else if (toReplace.length === 0) {
      failure = "There are no matching winners to replace.";
    } else if (pool.length === 0) {
      failure =
        "There are no eligible replacement entrants for this selection.";
    } else if (eligibility && eligibility.status !== "eligible") {
      failure = eligibility.reasons.join(" ");
    }
    if (failure !== null) {
      if (requestedAt) {
        await tx.log.create({
          data: {
            guildId: raffle.guildId,
            raffleId,
            actorId,
            category: LogCategory.REROLL,
            action: "RAFFLE_REROLL_REJECTED",
            message: failure,
          },
        });
      }
      return null;
    }

    const seed = manual ? null : generateDrawSeed().seed;
    const replacements =
      seed === null
        ? pool
        : raffle.useRoleWeights
          ? verifiableWeightedSample(
              pool,
              toReplace.length,
              seed,
              (p) => p.userId,
              (p) => p.weight,
            )
          : verifiableSample(pool, toReplace.length, seed, (p) => p.userId);

    const replaced: typeof toReplace = [];
    const added: { id: number; userId: string; username: string }[] = [];
    for (const [i, old] of toReplace.entries()) {
      const repl = replacements[i];
      if (!repl) break;
      const claimed = await tx.winner.updateMany({
        where: { id: old.id, replaced: false },
        data: { replaced: true },
      });
      if (claimed.count === 0) continue;
      replaced.push(old);
      if (manual) {
        // A winner replaced earlier keeps its audit row, which still links the
        // entry. Each entry links to one winner row, so release that link first.
        await tx.winner.updateMany({
          where: { participantId: repl.participantId, replaced: true },
          data: { participantId: null },
        });
      }
      const winner = await tx.winner.create({
        data: {
          raffleId,
          userId: repl.userId,
          username: repl.username,
          position: old.position,
          participantId: repl.participantId,
          fromReroll: true,
          manuallySelected: Boolean(manual),
        },
        select: { id: true, userId: true, username: true },
      });
      if (raffle.resultsPublishedAt) {
        const identity = await tx.kosIdentity.findUnique({
          where: { legacyUserId: repl.userId },
          select: { id: true },
        });
        const reward = identity
          ? await tx.kosRewardDefinition.findUnique({
              where: { event: "RAFFLE_WON" },
            })
          : null;
        if (identity && reward?.enabled) {
          await tx.kosPointTransaction.createMany({
            data: [
              {
                identityId: identity.id,
                event: "RAFFLE_WON",
                amount: reward.points,
                reason: `Won Mazli raffle #${raffleId} by reroll`,
                source: "kos_raffle_winner",
                referenceId: `${raffleId}:${repl.userId}`,
              },
            ],
            skipDuplicates: true,
          });
        }
      }
      added.push(winner);
    }
    const selectedWinner = manual ? added[0] : undefined;
    if (raffle.resultsPublishedAt && selectedWinner) {
      await enqueueTelegramRaffleEvent(tx, {
        raffleId,
        event: "WINNER_SELECTED",
        marker: `replacement-${selectedWinner.id}`,
        payload: { updated: true },
      });
    }
    await tx.log.create({
      data: {
        guildId: raffle.guildId,
        raffleId,
        category: LogCategory.REROLL,
        action: manual ? "RAFFLE_MANUAL_REROLL" : "RAFFLE_REROLL",
        message: manual
          ? "Selected a replacement winner manually"
          : `Rerolled ${replaced.length} winner(s) (${options.mode})`,
        actorId,
        metadata: {
          removed: replaced.map((w) => w.userId),
          added: added.map((w) => w.userId),
          weighted: !manual && raffle.useRoleWeights,
          resultsPublished: Boolean(raffle.resultsPublishedAt),
          totalWeight: pool.reduce((sum, p) => sum + Math.max(1, p.weight), 0),
        },
      },
    });
    return { raffle, replaced, added };
  });
  if (!reroll || reroll.replaced.length === 0) return null;
  const { raffle, replaced, added } = reroll;

  // Notify freshly drawn replacement winners on the web too.
  if (raffle.resultsPublishedAt && added.length > 0) {
    await notifyRaffleResults(
      raffleId,
      raffle.guildId,
      raffle.projectName,
      added,
      [],
    ).catch((err) =>
      logger.warn({ err, raffleId }, "reroll notifications failed"),
    );
  }

  // Announce reroll + wallet DM new winners + refresh proof.
  if (raffle.resultsPublishedAt && added.length > 0) {
    const channelId = raffle.announceChannelId ?? raffle.channelId;
    const channel = channelId
      ? await fetchTextChannel(client, channelId)
      : null;
    if (channel) {
      await channel
        .send({
          content: `🔁 **Reroll** — new winner(s): ${added
            .map((w) => `<@${w.userId}>`)
            .join(" ")}`,
          allowedMentions: { users: added.map((w) => w.userId) },
        })
        .catch(() => undefined);
    }
    if (raffle.collectWallets) {
      await dmWinnersForWallets(client, raffle, added).catch(() => undefined);
    }
  }

  if (raffle.resultsPublishedAt) {
    await generateAndDeliverProof(client, raffleId, null).catch((err) =>
      logger.warn({ err, raffleId }, "proof refresh after reroll failed"),
    );
  }

  return {
    replaced: replaced.map((w) => ({
      userId: w.userId,
      username: w.username,
    })),
    added: added.map(({ userId, username }) => ({ userId, username })),
  };
}
