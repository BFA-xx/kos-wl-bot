import { createHash } from "node:crypto";
import { uploadedPicture } from "./uploads";

/** Hosts teams' banners really come from. Nothing else is fetched. */
const BANNER_HOSTS =
  /^(?:pbs\.twimg\.com|cdn\.discordapp\.com|media\.discordapp\.net)$/u;

/** Where a banner can be read from: this site's store, or a known host. */
export function bannerSource(
  bannerUrl: string | null,
): { raffleId: number } | { upload: string } | { url: string } | null {
  if (!bannerUrl) return null;
  try {
    const url = new URL(bannerUrl);
    const own = /^\/r\/(\d+)\/banner$/u.exec(url.pathname);
    if (own) return { raffleId: Number(own[1]) };
    const upload = uploadedPicture(url);
    if (upload) return { upload };
    return url.protocol === "https:" && !url.port && BANNER_HOSTS.test(url.host)
      ? { url: url.toString() }
      : null;
  } catch {
    return null;
  }
}

/**
 * The picture a shared raffle link shows. The version changes with what is on
 * it, because apps keep the picture of an address they have seen.
 */
export function rafflePreviewPath(input: {
  raffleId: number;
  projectName: string;
  title: string;
  community: string;
  bannerUrl: string | null;
}): string {
  const version = createHash("sha256")
    .update(
      JSON.stringify([
        input.projectName,
        input.title,
        input.community,
        input.bannerUrl,
      ]),
    )
    .digest("hex")
    .slice(0, 10);
  return `/r/${input.raffleId}/preview?v=${version}`;
}

export type PictureType = "image/png" | "image/jpeg";

/** Type and size of a PNG or JPEG, read from its first bytes. */
export function readPicture(
  data: Uint8Array,
): { type: PictureType; width: number; height: number } | null {
  const view = new DataView(data.buffer, data.byteOffset, data.byteLength);
  const sized = (type: PictureType, width: number, height: number) =>
    width > 0 && height > 0 ? { type, width, height } : null;

  if (data.length > 24 && view.getUint32(0) === 0x89504e47)
    return sized("image/png", view.getUint32(16), view.getUint32(20));

  if (data.length > 4 && view.getUint16(0) === 0xffd8) {
    let at = 2;
    while (at + 9 < data.length && view.getUint8(at) === 0xff) {
      const marker = view.getUint8(at + 1);
      if (marker === 0xff) {
        at += 1;
        continue;
      }
      const frame =
        marker >= 0xc0 &&
        marker <= 0xcf &&
        ![0xc4, 0xc8, 0xcc].includes(marker);
      if (frame)
        return sized(
          "image/jpeg",
          view.getUint16(at + 7),
          view.getUint16(at + 5),
        );
      at += 2 + view.getUint16(at + 2);
    }
  }
  return null;
}

/**
 * How the banner sits on the 1200 x 630 card: across the top, as tall as it
 * needs, or beside the words when it is close to square.
 */
export function previewLayout(
  picture: { width: number; height: number } | null,
): { kind: "words" } | { kind: "top" | "side"; width: number; height: number } {
  if (!picture) return { kind: "words" };
  const ratio = picture.width / picture.height;
  if (ratio < 1.4)
    return {
      kind: "side",
      width: Math.round(Math.max(420, Math.min(630, 630 * ratio))),
      height: 630,
    };
  return {
    kind: "top",
    width: 1200,
    height: Math.round(Math.max(360, Math.min(470, 1200 / ratio))),
  };
}
