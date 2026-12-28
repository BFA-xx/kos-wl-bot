import { createCanvas, loadImage } from "@napi-rs/canvas";

/**
 * Runs as its own short process, started by shrinkPicture: a picture comes in
 * on stdin and a JPEG no bigger than the given number of bytes goes out on
 * stdout. Nothing else may be printed there.
 */

/** Tried in order until the result is small enough. */
const ATTEMPTS = [
  { side: 2000, quality: 85 },
  { side: 1600, quality: 75 },
  { side: 1200, quality: 60 },
];

/** Discord's dark card colour, behind pictures with see-through parts. */
const BACKDROP = "#2b2d31";

const maxBytes = Number(process.argv[2]);
const chunks: Buffer[] = [];
for await (const chunk of process.stdin) chunks.push(chunk as Buffer);
const image = await loadImage(Buffer.concat(chunks));

for (const { side, quality } of ATTEMPTS) {
  const scale = Math.min(1, side / Math.max(image.width, image.height));
  const width = Math.max(1, Math.round(image.width * scale));
  const height = Math.max(1, Math.round(image.height * scale));
  const canvas = createCanvas(width, height);
  const ctx = canvas.getContext("2d");
  ctx.fillStyle = BACKDROP;
  ctx.fillRect(0, 0, width, height);
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(image, 0, 0, width, height);
  const jpeg = await canvas.encode("jpeg", quality);
  if (jpeg.byteLength <= maxBytes) {
    process.stdout.write(jpeg);
    break;
  }
}
