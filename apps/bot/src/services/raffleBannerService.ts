import { prisma } from "@kos/db";
import { config } from "../config.js";
import {
  MAX_PICTURE_PIXELS,
  pictureSize,
  shrinkPicture,
} from "../utils/shrinkPicture.js";

/** Bigger banners are shrunk to fit. Telegram refuses photo links over this. */
export const MAX_BANNER_BYTES = 5 * 1024 * 1024;
/** The biggest file worth fetching to shrink. */
export const MAX_DOWNLOAD_BYTES = 25 * 1024 * 1024;
const ALLOWED_IMAGE_TYPES = new Set([
  "image/avif",
  "image/gif",
  "image/jpeg",
  "image/png",
  "image/webp",
]);
const DISCORD_MEDIA_HOSTS = new Set([
  "cdn.discordapp.com",
  "media.discordapp.net",
]);

/** A problem with the picture itself, worded for the person who attached it. */
export class BannerProblem extends Error {
  override name = "BannerProblem";
}

/** What to tell the host when a banner could not be saved. */
export function bannerProblemText(error: unknown): string {
  return error instanceof BannerProblem
    ? error.message
    : "I couldn't save that banner. Try again in a minute.";
}

const TOO_BIG = `That banner is over ${MAX_DOWNLOAD_BYTES / 1024 / 1024} MB, which is too big for me to shrink. Use a smaller picture.`;
const UNREADABLE =
  "I can't open that banner. Use a PNG, JPEG, GIF or WebP picture.";

export function isDiscordAttachmentUrl(value: string | null): boolean {
  if (!value) return false;
  try {
    const url = new URL(value);
    return (
      url.protocol === "https:" &&
      DISCORD_MEDIA_HOSTS.has(url.hostname.toLowerCase()) &&
      /^\/(?:ephemeral-)?attachments\//u.test(url.pathname)
    );
  } catch {
    return false;
  }
}

export function durableRaffleBannerUrl(
  dashboardUrl: string,
  raffleId: number,
  version: number,
): string {
  return `${dashboardUrl.replace(/\/+$/u, "")}/r/${raffleId}/banner?v=${version}`;
}

async function readBoundedImage(response: Response): Promise<Buffer> {
  const declared = Number(response.headers.get("content-length"));
  if (Number.isFinite(declared) && declared > MAX_DOWNLOAD_BYTES) {
    await response.body?.cancel();
    throw new BannerProblem(TOO_BIG);
  }
  if (!response.body) throw new BannerProblem(UNREADABLE);

  const chunks: Uint8Array[] = [];
  let size = 0;
  const reader = response.body.getReader();
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > MAX_DOWNLOAD_BYTES) {
        await reader.cancel();
        throw new BannerProblem(TOO_BIG);
      }
      chunks.push(value);
    }
  } finally {
    reader.releaseLock();
  }
  if (!size) throw new BannerProblem(UNREADABLE);
  return Buffer.concat(
    chunks.map((chunk) => Buffer.from(chunk)),
    size,
  );
}

/** Make a banner small enough to store. One that already fits is untouched. */
async function fitBanner(
  data: Buffer,
  contentType: string,
): Promise<{ data: Buffer; contentType: string }> {
  if (data.byteLength <= MAX_BANNER_BYTES) return { data, contentType };
  const size = pictureSize(data);
  if (!size) throw new BannerProblem(UNREADABLE);
  if (size.width * size.height > MAX_PICTURE_PIXELS) {
    throw new BannerProblem(
      `That banner is ${size.width} × ${size.height} pixels, which is too big for me to shrink. Use a smaller picture.`,
    );
  }
  const smaller = await shrinkPicture(data, MAX_BANNER_BYTES).catch((cause) => {
    throw new BannerProblem(UNREADABLE, { cause });
  });
  if (!smaller) throw new BannerProblem(TOO_BIG);
  return { data: smaller, contentType: "image/jpeg" };
}

/** Fetch a Discord attachment, shrunk if it is too big to store. */
export async function downloadBanner(
  sourceUrl: string,
): Promise<{ data: Buffer; contentType: string }> {
  const response = await fetch(sourceUrl, {
    redirect: "error",
    signal: AbortSignal.timeout(12_000),
  });
  if (!response.ok) {
    throw new BannerProblem(
      `Discord didn't give me that banner (error ${response.status}). Attach it again.`,
    );
  }
  const contentType = response.headers
    .get("content-type")
    ?.split(";", 1)[0]
    ?.trim()
    .toLowerCase();
  if (!contentType || !ALLOWED_IMAGE_TYPES.has(contentType)) {
    throw new BannerProblem(UNREADABLE);
  }
  return fitBanner(await readBoundedImage(response), contentType);
}

/**
 * Copy a Discord interaction attachment into shared durable storage before the
 * raffle post is published. External and existing durable URLs pass through.
 */
export async function persistDiscordRaffleBanner(
  raffleId: number,
  sourceUrl: string | null,
): Promise<string | null> {
  if (!sourceUrl || !isDiscordAttachmentUrl(sourceUrl)) return sourceUrl;
  const { data, contentType } = await downloadBanner(sourceUrl);
  const storedAt = Date.now();
  const publicUrl = durableRaffleBannerUrl(
    config.PUBLIC_RAFFLE_ORIGIN,
    raffleId,
    storedAt,
  );

  await prisma.$transaction([
    prisma.raffleBannerAsset.upsert({
      where: { raffleId },
      create: {
        raffleId,
        sourceUrl,
        contentType,
        byteLength: data.byteLength,
        data,
      },
      update: {
        sourceUrl,
        contentType,
        byteLength: data.byteLength,
        data,
      },
    }),
    prisma.raffle.update({
      where: { id: raffleId },
      data: { bannerUrl: publicUrl },
    }),
  ]);
  return publicUrl;
}
