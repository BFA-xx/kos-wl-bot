import { promises as fs } from "node:fs";
import path from "node:path";
import { type Client, AttachmentBuilder } from "discord.js";
import { prisma, LogCategory } from "@kos/db";
import { config } from "../config.js";
import { KOS } from "../theme.js";
import { logger } from "../logger.js";
import { getRaffle, fetchTextChannel } from "./raffleService.js";
import { getWinnerWallets } from "./walletService.js";
import { audit } from "./auditService.js";
import { renderProofPdf } from "../proof/pdf.js";
import { renderWinnerCard } from "../proof/card.js";
import { winnersCsv } from "../proof/csv.js";
import { buildProofEmbed } from "../embeds/proofEmbed.js";
import { encryptSecret } from "../utils/crypto.js";
import { cleanLogo } from "../utils/shrinkPicture.js";

function encryptedArtifact(data: Buffer): Buffer {
  return Buffer.from(encryptSecret(data.toString("base64")), "utf8");
}

/**
 * Generate the full proof package (PDF + CSV + PNG card), persist artifacts to
 * disk, record a Proof row, and deliver everything to the raffle's proof
 * channel. Idempotent enough to re-run after a reroll.
 */
export async function generateAndDeliverProof(
  client: Client,
  raffleId: number,
  messageLink: string | null,
  options: { deliver?: boolean } = {},
): Promise<void> {
  const raffle = await getRaffle(raffleId);
  if (!raffle) return;

  const winnerRows = await prisma.winner.findMany({
    where: { raffleId, replaced: false },
    orderBy: { position: "asc" },
    select: { position: true, username: true, userId: true },
  });

  const walletRows = await getWinnerWallets(raffleId);
  const connection = await prisma.guildConnection.findUnique({
    where: { guildId: raffle.guildId },
    select: {
      organization: { select: { name: true, logoUrl: true } },
    },
  });
  const brandName = connection?.organization.name ?? KOS.name;
  // Prefer the community logo, then configured KOS branding, then the bot's
  // own avatar so generated proofs are always recognizably branded.
  const logoUrl =
    connection?.organization.logoUrl ??
    KOS.logoUrl ??
    client.user?.displayAvatarURL({ extension: "png", size: 256 }) ??
    null;
  const logoBuffer = await fetchLogo(logoUrl);

  // 1. Render artifacts.
  const [pdf, card] = await Promise.all([
    renderProofPdf({
      raffleId: raffle.id,
      projectName: raffle.projectName,
      title: raffle.title,
      startAt: raffle.startAt,
      endAt: raffle.endAt,
      drawnAt: raffle.drawnAt,
      roleMatchMode: raffle.roleMatchMode,
      eligibleRoles: raffle.eligibleRoles.map((r) => r.roleName),
      spots: raffle.spots,
      winners: winnerRows,
      messageLink,
      drawSeedHash: raffle.drawSeedHash,
      brandName,
      logoBuffer,
    }),
    renderWinnerCard({
      projectName: raffle.projectName,
      title: raffle.title,
      spots: raffle.spots,
      winners: winnerRows,
      timestamp: raffle.drawnAt ?? new Date(),
      brandName,
      logoBuffer,
      raffleId: raffle.id,
      commitment: raffle.drawSeedHash,
    }),
  ]);
  const csv = winnersCsv(walletRows);

  // 2. Persist to disk.
  const dir = path.resolve(config.PROOF_OUTPUT_DIR, `raffle-${raffleId}`);
  await fs.mkdir(dir, { recursive: true });
  const pdfPath = path.join(dir, `proof-${raffleId}.pdf`);
  const csvPath = path.join(dir, `winners-${raffleId}.csv`);
  const cardPath = path.join(dir, `card-${raffleId}.png`);
  await Promise.all([
    fs.writeFile(pdfPath, pdf),
    fs.writeFile(csvPath, csv, "utf8"),
    fs.writeFile(cardPath, card),
  ]);

  // 3. Record proof row.
  await prisma.proof.upsert({
    where: { raffleId },
    create: {
      raffleId,
      messageLink,
      pdfPath,
      csvPath,
      cardPath,
      pdfData: encryptedArtifact(pdf),
      csvData: encryptedArtifact(Buffer.from(csv, "utf8")),
      cardData: encryptedArtifact(card),
      artifactsStoredAt: new Date(),
      artifactSyncAttemptedAt: new Date(),
    },
    update: {
      messageLink: messageLink ?? undefined,
      pdfPath,
      csvPath,
      cardPath,
      pdfData: encryptedArtifact(pdf),
      csvData: encryptedArtifact(Buffer.from(csv, "utf8")),
      cardData: encryptedArtifact(card),
      artifactsStoredAt: new Date(),
      artifactSyncAttemptedAt: new Date(),
      generatedAt: new Date(),
    },
  });

  // 4. Deliver to proof channel.
  const channelId =
    raffle.proofChannelId ?? raffle.announceChannelId ?? raffle.channelId;
  if (options.deliver !== false && channelId) {
    const channel = await fetchTextChannel(client, channelId);
    if (channel) {
      const embed = buildProofEmbed({
        id: raffle.id,
        projectName: raffle.projectName,
        startAt: raffle.startAt,
        endAt: raffle.endAt,
        winnerCount: winnerRows.length,
        messageLink,
        drawSeedHash: raffle.drawSeedHash,
        workspaceUrl: config.DASHBOARD_URL
          ? `${config.DASHBOARD_URL}/raffles/${raffle.id}`
          : null,
      });
      const files = [
        new AttachmentBuilder(card, { name: `mazli-winners-${raffleId}.png` }),
        new AttachmentBuilder(pdf, { name: `mazli-proof-${raffleId}.pdf` }),
        new AttachmentBuilder(Buffer.from(csv, "utf8"), {
          name: `mazli-winners-${raffleId}.csv`,
        }),
      ];
      embed.setImage(`attachment://mazli-winners-${raffleId}.png`);

      await channel
        .send({ embeds: [embed], files })
        .catch((err) =>
          logger.warn({ err, raffleId }, "proof delivery failed"),
        );
    }
  }

  await audit({
    guildId: raffle.guildId,
    raffleId,
    category: LogCategory.SYSTEM,
    action:
      options.deliver === false ? "PROOF_ARTIFACTS_REBUILT" : "PROOF_GENERATED",
    message:
      options.deliver === false
        ? `Rebuilt portable proof artifacts for raffle #${raffleId}`
        : `Generated proof package for raffle #${raffleId}`,
    metadata: {
      winners: winnerRows.length,
      delivered: options.deliver !== false,
    },
  });
}

/**
 * Copy legacy EC2 proof files into PostgreSQL in small batches. This makes
 * pre-Phase-4 proof packages downloadable from Vercel without exposing the bot
 * host or requiring another shared storage credential.
 */
export async function backfillProofArtifacts(
  client: Client,
  limit = 10,
): Promise<number> {
  const retryBefore = new Date(Date.now() - 5 * 60 * 1000);
  const proofs = await prisma.proof.findMany({
    where: {
      artifactsStoredAt: null,
      pdfPath: { not: null },
      csvPath: { not: null },
      cardPath: { not: null },
      OR: [
        { artifactSyncAttemptedAt: null },
        { artifactSyncAttemptedAt: { lt: retryBefore } },
      ],
    },
    select: {
      id: true,
      raffleId: true,
      messageLink: true,
      pdfPath: true,
      csvPath: true,
      cardPath: true,
    },
    orderBy: { generatedAt: "asc" },
    take: Math.max(1, Math.min(50, limit)),
  });
  let stored = 0;
  for (const proof of proofs) {
    const attemptedAt = new Date();
    try {
      const [pdfData, csvData, cardData] = await Promise.all([
        fs.readFile(proof.pdfPath!),
        fs.readFile(proof.csvPath!),
        fs.readFile(proof.cardPath!),
      ]);
      await prisma.proof.update({
        where: { id: proof.id },
        data: {
          pdfData: encryptedArtifact(pdfData),
          csvData: encryptedArtifact(csvData),
          cardData: encryptedArtifact(cardData),
          artifactsStoredAt: attemptedAt,
          artifactSyncAttemptedAt: attemptedAt,
        },
      });
      stored += 1;
    } catch (readError) {
      try {
        await generateAndDeliverProof(
          client,
          proof.raffleId,
          proof.messageLink,
          { deliver: false },
        );
        stored += 1;
        logger.info(
          { raffleId: proof.raffleId },
          "regenerated missing legacy proof artifacts",
        );
      } catch (rebuildError) {
        await prisma.proof
          .update({
            where: { id: proof.id },
            data: { artifactSyncAttemptedAt: attemptedAt },
          })
          .catch(() => undefined);
        logger.warn(
          { readError, rebuildError, raffleId: proof.raffleId },
          "legacy proof artifact backfill and regeneration failed",
        );
      }
    }
  }
  return stored;
}

/** The biggest logo file worth fetching. */
const MAX_LOGO_BYTES = 10 * 1024 * 1024;

/** The logo as a small, safe PNG, or null to go without one. */
async function fetchLogo(url: string | null): Promise<Buffer | null> {
  if (!url) return null;
  try {
    const res = await fetch(url, { signal: AbortSignal.timeout(12_000) });
    if (!res.ok || !res.body) throw new Error(`status ${res.status}`);
    const chunks: Uint8Array[] = [];
    let size = 0;
    for await (const chunk of res.body) {
      size += chunk.byteLength;
      if (size > MAX_LOGO_BYTES) throw new Error("logo file is too big");
      chunks.push(chunk);
    }
    return await cleanLogo(Buffer.concat(chunks));
  } catch (err) {
    logger.warn({ err }, "proof goes without a logo");
    return null;
  }
}
