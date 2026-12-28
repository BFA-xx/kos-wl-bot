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

/** Goes up when the picture's design changes, so apps fetch it again. */
const PREVIEW_DESIGN = 2;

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
        PREVIEW_DESIGN,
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
 * X cuts about 110 pixels off each side of the 1200 x 630 card in messages, so
 * the name, the logo and a square picture stay this far from both.
 */
export const PREVIEW_SIDE = 150;
export const PREVIEW_ROOM = 1200 - 2 * PREVIEW_SIDE;

/**
 * How the banner sits on the card: across the top, as tall as it needs, or
 * whole and beside the words when the top would cut too much of it away.
 */
export function previewLayout(
  picture: { width: number; height: number } | null,
): { kind: "words" } | { kind: "top" | "side"; width: number; height: number } {
  if (!picture) return { kind: "words" };
  const ratio = picture.width / picture.height;
  if (ratio < 1.7) {
    const width = Math.round(Math.max(300, Math.min(480, 440 * ratio)));
    return {
      kind: "side",
      width,
      height: Math.min(440, Math.round(width / ratio)),
    };
  }
  return {
    kind: "top",
    width: 1200,
    height: Math.round(Math.max(360, Math.min(420, 1200 / ratio))),
  };
}

/** Roughly how wide a word is, in letter heights. Never less than it is. */
function wordWidth(word: string): number {
  return [...word].reduce((sum, letter) => {
    if (letter.charCodeAt(0) > 0x2e7f) return sum + 1;
    if (/[MW@%]/u.test(letter)) return sum + 0.9;
    return sum + (/[\p{Lu}\p{N}mw]/u.test(letter) ? 0.7 : 0.58);
  }, 0);
}

/** The name's size: all of it fits, with no word broken over two lines. */
export function previewNameSize(
  name: string,
  { room, lines, largest }: { room: number; lines: number; largest: number },
): number {
  const width = Math.max(
    wordWidth(name) / lines,
    ...name.split(/(?<=[\s-])/u).map((word) => wordWidth(word.trim())),
  );
  return Math.max(40, Math.min(largest, Math.floor(room / (width || 1))));
}
