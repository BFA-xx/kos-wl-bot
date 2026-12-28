import { spawn } from "node:child_process";
import { extname } from "node:path";
import { fileURLToPath } from "node:url";

/**
 * Opening a picture takes 4 bytes a pixel whatever its file size: 160 MB at
 * this limit. The bot has 450 MB on its server and idles around 110 MB.
 */
export const MAX_PICTURE_PIXELS = 40_000_000;

const TIMEOUT_MS = 20_000;
/**
 * What opening a logo may take, in KB. A logo's size can't always be read
 * first (SVG, AVIF), and if the bot and this process pass the server's 450 MB
 * together, both are stopped. Linux only: a Mac ignores it.
 */
const LOGO_MEMORY_KB = 300 * 1024;
/** Beside this file: .js once built, .ts under tsx. */
const WORKER = fileURLToPath(
  new URL(`./shrinkWorker${extname(import.meta.url)}`, import.meta.url),
);

/** Width and height from a picture's first bytes, without opening it. */
export function pictureSize(
  data: Buffer,
): { width: number; height: number } | null {
  const sized = (width: number, height: number) =>
    width > 0 && height > 0 ? { width, height } : null;
  if (data.length < 30) return null;

  if (data.readUInt32BE(0) === 0x89504e47)
    return sized(data.readUInt32BE(16), data.readUInt32BE(20));

  if (data.toString("latin1", 0, 4) === "GIF8")
    return sized(data.readUInt16LE(6), data.readUInt16LE(8));

  if (
    data.toString("latin1", 0, 4) === "RIFF" &&
    data.toString("latin1", 8, 12) === "WEBP"
  ) {
    const kind = data.toString("latin1", 12, 16);
    if (kind === "VP8X")
      return sized(data.readUIntLE(24, 3) + 1, data.readUIntLE(27, 3) + 1);
    if (kind === "VP8L") {
      const bits = data.readUInt32LE(21);
      return sized((bits & 0x3fff) + 1, ((bits >>> 14) & 0x3fff) + 1);
    }
    if (kind === "VP8 ")
      return sized(
        data.readUInt16LE(26) & 0x3fff,
        data.readUInt16LE(28) & 0x3fff,
      );
    return null;
  }

  if (data.readUInt16BE(0) === 0xffd8) {
    let at = 2;
    while (at + 9 < data.length && data[at] === 0xff) {
      const marker = data[at + 1]!;
      if (marker === 0xff) {
        at += 1;
        continue;
      }
      if (
        marker >= 0xc0 &&
        marker <= 0xcf &&
        ![0xc4, 0xc8, 0xcc].includes(marker)
      )
        return sized(data.readUInt16BE(at + 7), data.readUInt16BE(at + 5));
      at += 2 + data.readUInt16BE(at + 2);
    }
  }
  return null;
}

function runWorker(
  data: Buffer,
  job: string,
  memoryKb?: number,
): Promise<Buffer | null> {
  const node = [process.execPath, ...process.execArgv, WORKER, job];
  // The shell sets the limit, then becomes the worker.
  const limit = ["/bin/sh", "-c", 'ulimit -d "$0"; exec "$@"'];
  const [command, ...args] = memoryKb
    ? [...limit, String(memoryKb), ...node]
    : node;
  return new Promise((resolve, reject) => {
    const worker = spawn(command!, args, {
      // It opens a stranger's file, so it gets none of the bot's secrets.
      env: {},
      stdio: ["pipe", "pipe", "ignore"],
      timeout: TIMEOUT_MS,
      killSignal: "SIGKILL",
    });
    const chunks: Buffer[] = [];
    worker.stdout.on("data", (chunk: Buffer) => chunks.push(chunk));
    // It may stop before reading everything; how it ended says enough.
    worker.stdin.on("error", () => undefined);
    worker.on("error", reject);
    worker.on("close", (code, signal) => {
      if (code === 0) resolve(chunks.length ? Buffer.concat(chunks) : null);
      else reject(new Error(`Picture worker stopped: ${signal ?? code}`));
    });
    worker.stdin.end(data);
  });
}

let queue: Promise<unknown> = Promise.resolve();

/** One at a time, so two big pictures are never open together. */
function inTurn<T>(work: () => Promise<T>): Promise<T> {
  const result = queue.then(work);
  queue = result.catch(() => undefined);
  return result;
}

/**
 * A JPEG copy of the picture that is no bigger than `maxBytes`, or null when
 * it can't be made that small. JPEG because the raffle preview card reads only
 * PNG and JPEG. An animated picture becomes its first frame.
 *
 * In a process of its own, because the picture library crashes outright on
 * some damaged files and is slow to give memory back.
 */
export function shrinkPicture(
  data: Buffer,
  maxBytes: number,
): Promise<Buffer | null> {
  return inTurn(() => runWorker(data, String(maxBytes)));
}

/**
 * A small PNG copy of a team's logo that is safe for the bot to open itself.
 * Rejects when the file is damaged or takes too much to open.
 */
export async function cleanLogo(data: Buffer): Promise<Buffer> {
  const logo = await inTurn(() => runWorker(data, "logo", LOGO_MEMORY_KB));
  if (!logo) throw new Error("Picture worker sent nothing back");
  return logo;
}
