import { createCanvas, loadImage } from "@napi-rs/canvas";

/**
 * Runs as its own short process, started by shrinkPicture.ts: a picture comes
 * in on stdin and a smaller one goes out on stdout. The job is "logo" for a
 * small PNG, or the most bytes a JPEG may have. Nothing else may be printed.
 */

/** Tried in order until the result is small enough. */
const ATTEMPTS = [
  { side: 2000, quality: 85 },
  { side: 1600, quality: 75 },
  { side: 1200, quality: 60 },
];

/** Discord's dark card colour, behind pictures with see-through parts. */
const BACKDROP = "#2b2d31";

/** Logos are shown at 40, so this stays sharp when a PDF is zoomed. */
const LOGO_SIDE = 256;

const job = process.argv[2];
const chunks: Buffer[] = [];
for await (const chunk of process.stdin) chunks.push(chunk as Buffer);
const image = await loadImage(Buffer.concat(chunks));

/** The picture, no bigger than `side`, see-through where it has no backdrop. */
function draw(side: number, backdrop?: string) {
  const scale = Math.min(1, side / Math.max(image.width, image.height));
  const width = Math.max(1, Math.round(image.width * scale));
  const height = Math.max(1, Math.round(image.height * scale));
  const canvas = createCanvas(width, height);
  const ctx = canvas.getContext("2d");
  if (backdrop) {
    ctx.fillStyle = backdrop;
    ctx.fillRect(0, 0, width, height);
  }
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(image, 0, 0, width, height);
  return canvas;
}

if (job === "logo") {
  const logo = draw(LOGO_SIDE);
  const { data } = logo
    .getContext("2d")
    .getImageData(0, 0, logo.width, logo.height);
  // Some damaged files open without a word, as nothing at all.
  if (data.every((value, at) => at % 4 !== 3 || value === 0))
    throw new Error("There is nothing in this picture");
  process.stdout.write(await logo.encode("png"));
} else {
  for (const { side, quality } of ATTEMPTS) {
    const jpeg = await draw(side, BACKDROP).encode("jpeg", quality);
    if (jpeg.byteLength <= Number(job)) {
      process.stdout.write(jpeg);
      break;
    }
  }
}
