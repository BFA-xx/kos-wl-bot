import { randomBytes } from "node:crypto";
import { mkdir, readFile, rename, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import { PUBLIC_RAFFLE_ORIGIN } from "./raffle-share";

/**
 * Files people upload, kept on the server's own disk under UPLOAD_DIR:
 *
 *   public/   pictures, open to anyone at /uploads/...
 *   private/  collaboration files, only sent out by a route that checks access
 */
type Shelf = "public" | "private";

/** How a private file is written down in the database. It is not an address. */
const PRIVATE = "private:";

const PICTURES: Record<string, string> = {
  "image/png": "png",
  "image/jpeg": "jpg",
  "image/gif": "gif",
  "image/webp": "webp",
  "image/avif": "avif",
  "image/svg+xml": "svg",
};
const TYPES: Record<string, string> = {
  ...Object.fromEntries(
    Object.entries(PICTURES).map(([type, extension]) => [extension, type]),
  ),
  jpeg: "image/jpeg",
  jfif: "image/jpeg",
};

/** How a picture starts, with a character for every byte. SVG is text. */
const STARTS: [type: string, start: RegExp][] = [
  ["image/png", /^\x89PNG\r\n\x1a\n/u],
  ["image/jpeg", /^\xff\xd8\xff/u],
  ["image/gif", /^GIF8[79]a/u],
  ["image/webp", /^RIFF[^]{4}WEBP/u],
  // Its first part lists the formats it follows, in any order.
  ["image/avif", /^[^]{4}ftyp[^]{0,48}avi[fs]/u],
];
/** What an SVG may have before its first tag. */
const BEFORE_SVG =
  /\xef\xbb\xbf|\s+|<\?[^]*?\?>|<!--[^]*?-->|<!DOCTYPE[^[>]*(?:\[[^]*?\]\s*)?>/guy;
/** Enough for the notes a drawing app writes at the top of an SVG. */
const START_BYTES = 64 * 1024;

/**
 * Sent with every uploaded file. They share the site's address, so a file that
 * is opened by itself must not be able to run anything as the person looking.
 */
export const UPLOAD_HEADERS = {
  "content-security-policy":
    "default-src 'none'; style-src 'unsafe-inline'; img-src data:; sandbox",
  "x-content-type-options": "nosniff",
};

function root(): string | null {
  return process.env.UPLOAD_DIR?.trim() || null;
}

export function uploadsReady(): boolean {
  return root() !== null;
}

/** Where a file is on disk, or null for a name that isn't plainly one of ours. */
function onDisk(shelf: Shelf, name: string): string | null {
  const base = root();
  if (!base) return null;
  const parts = name.split("/");
  const plain = parts.every(
    (part) => /^[A-Za-z0-9._-]{1,200}$/u.test(part) && !/^\.+$/u.test(part),
  );
  return plain ? path.join(base, shelf, ...parts) : null;
}

/** A new name in `folder`: the time, a random part, then the file's own name. */
function newName(folder: string, original: string, extension?: string) {
  const clean = original.replace(/[^a-z0-9._-]+/giu, "-").slice(-60);
  const last = extension
    ? `${clean.replace(/\.[^.]*$/u, "") || "picture"}.${extension}`
    : clean || "file";
  return `${folder}/${Date.now()}-${randomBytes(6).toString("hex")}-${last}`;
}

async function save(shelf: Shelf, name: string, file: File): Promise<void> {
  const target = onDisk(shelf, name);
  if (!target) throw new Error("This file can't be stored.");
  await mkdir(path.dirname(target), { recursive: true });
  // Written beside its place first, so nobody is ever sent half a file.
  const part = `${target}.part`;
  try {
    await writeFile(part, new Uint8Array(await file.arrayBuffer()));
    await rename(part, target);
  } catch (error) {
    await rm(part, { force: true });
    throw error;
  }
}

async function read(shelf: Shelf, name: string) {
  const target = onDisk(shelf, name);
  if (!target) return null;
  try {
    return new Uint8Array(await readFile(target));
  } catch {
    return null;
  }
}

/**
 * What kind of picture a file is, going by its first bytes and not by what it
 * is called. Null when it isn't one browsers can show.
 */
export async function pictureType(file: File): Promise<string | null> {
  const bytes = await file.slice(0, START_BYTES).arrayBuffer();
  const start = Buffer.from(bytes).toString("latin1");
  if (/^<svg[\s/>]/u.test(start.replace(BEFORE_SVG, "")))
    return "image/svg+xml";
  return STARTS.find(([, pattern]) => pattern.test(start))?.[0] ?? null;
}

/** Store a picture anyone may see, and give back its address. */
export async function savePicture(folder: string, file: File): Promise<string> {
  const type = await pictureType(file);
  if (!type) throw new Error("This picture can't be stored.");
  const name = newName(folder, file.name, PICTURES[type]);
  await save("public", name, file);
  return `${PUBLIC_RAFFLE_ORIGIN}/uploads/${name}`;
}

export async function readPictureFile(name: string) {
  const extension = path.extname(name).slice(1).toLowerCase();
  if (!Object.hasOwn(TYPES, extension)) return null;
  const contentType = TYPES[extension];
  const data = await read("public", name);
  return data ? { data, contentType } : null;
}

/** The name of a picture stored here, or null for any other address. */
export function uploadedPicture(address: URL): string | null {
  if (address.origin !== PUBLIC_RAFFLE_ORIGIN) return null;
  return /^\/uploads\/(.+)$/u.exec(address.pathname)?.[1] ?? null;
}

/** Store a file for a team, and give back what to write in the database. */
export async function savePrivateFile(
  folder: string,
  file: File,
): Promise<string> {
  const name = newName(folder, file.name);
  await save("private", name, file);
  return `${PRIVATE}${name}`;
}

export async function readPrivateFile(stored: string) {
  return stored.startsWith(PRIVATE)
    ? read("private", stored.slice(PRIVATE.length))
    : null;
}

export async function deletePrivateFile(stored: string): Promise<void> {
  if (!stored.startsWith(PRIVATE)) return;
  const target = onDisk("private", stored.slice(PRIVATE.length));
  if (target) await rm(target, { force: true });
}
