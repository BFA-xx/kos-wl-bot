import { KOS_LOGO_PATHS } from "@/components/KosLogo";

const WIDTH = 1080;
const HEIGHT = 1350;
const EDGE = 60;

/** Font size at which `text` fits in `max` pixels, within limits. */
export function fitFontSize(
  measure: (size: number) => number,
  max: number,
  largest: number,
  smallest: number,
): number {
  const width = measure(largest);
  if (width <= max) return largest;
  return Math.max(smallest, Math.floor((largest * max) / width));
}

/** The banner, if its host lets a page read it. Otherwise null. */
function loadBanner(src: string | null): Promise<HTMLImageElement | null> {
  if (!src) return Promise.resolve(null);
  return new Promise((resolve) => {
    const image = new Image();
    image.crossOrigin = "anonymous";
    const timer = window.setTimeout(() => resolve(null), 6000);
    const done = (result: HTMLImageElement | null) => {
      window.clearTimeout(timer);
      resolve(result);
    };
    image.onload = () => done(image);
    image.onerror = () => done(null);
    image.src = src;
  });
}

function cutPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  cut: number,
) {
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(x + w - cut, y);
  ctx.lineTo(x + w, y + cut);
  ctx.lineTo(x + w, y + h);
  ctx.lineTo(x + cut, y + h);
  ctx.lineTo(x, y + h - cut);
  ctx.closePath();
}

/**
 * The winner card as a picture, in the colours of the theme on screen. It
 * carries the raffle and the place only: no username and no wallet.
 */
export async function drawWinnerImage(input: {
  projectName: string;
  spot: string;
  place: string;
  bannerUrl: string | null;
}): Promise<Blob | null> {
  const canvas = document.createElement("canvas");
  canvas.width = WIDTH;
  canvas.height = HEIGHT;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;

  const root = getComputedStyle(document.documentElement);
  const color = (name: string) => `rgb(${root.getPropertyValue(name).trim()})`;
  const family = getComputedStyle(document.body).fontFamily;
  const font = (size: number, weight = 600) => `${weight} ${size}px ${family}`;
  const [banner] = await Promise.all([
    loadBanner(input.bannerUrl),
    document.fonts.load(font(90)).catch(() => []),
  ]);

  ctx.fillStyle = color("--kos-bg");
  ctx.fillRect(0, 0, WIDTH, HEIGHT);

  const w = WIDTH - EDGE * 2;
  const h = HEIGHT - EDGE * 2;
  ctx.save();
  cutPath(ctx, EDGE, EDGE, w, h, 90);
  ctx.clip();
  ctx.fillStyle = color("--kos-primary");
  ctx.fillRect(EDGE, EDGE, w, h);

  const artHeight = 760;
  if (banner && banner.naturalWidth > 0) {
    const scale = Math.max(
      w / banner.naturalWidth,
      artHeight / banner.naturalHeight,
    );
    const dw = banner.naturalWidth * scale;
    const dh = banner.naturalHeight * scale;
    ctx.save();
    ctx.beginPath();
    ctx.rect(EDGE, EDGE, w, artHeight);
    ctx.clip();
    ctx.drawImage(
      banner,
      EDGE + (w - dw) / 2,
      EDGE + (artHeight - dh) / 2,
      dw,
      dh,
    );
    ctx.restore();
  } else {
    ctx.fillStyle = color("--kos-card");
    ctx.fillRect(EDGE, EDGE, w, artHeight);
    ctx.fillStyle = color("--kos-fg");
    ctx.font = font(430);
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(
      input.projectName.slice(0, 2).toUpperCase(),
      WIDTH / 2,
      EDGE + artHeight / 2 + 20,
    );
  }
  ctx.restore();

  const left = EDGE + 110;
  const textWidth = WIDTH - left - EDGE - 60;
  ctx.fillStyle = color("--kos-on");
  ctx.textAlign = "left";
  ctx.textBaseline = "alphabetic";
  const size = fitFontSize(
    (px) => {
      ctx.font = font(px);
      return ctx.measureText(input.projectName).width;
    },
    textWidth,
    104,
    40,
  );
  ctx.font = font(size);
  const base = EDGE + artHeight;
  ctx.fillText(input.projectName, left, base + 160, textWidth);
  ctx.font = font(44, 500);
  ctx.fillText(input.spot, left, base + 240, textWidth);
  ctx.fillText(input.place, left, base + 300, textWidth);

  const logoWidth = 170;
  const logoScale = logoWidth / 391;
  ctx.translate(
    WIDTH - EDGE - 60 - logoWidth,
    HEIGHT - EDGE - 60 - 123 * logoScale,
  );
  ctx.scale(logoScale, logoScale);
  for (const d of KOS_LOGO_PATHS) ctx.fill(new Path2D(d), "evenodd");

  return new Promise((resolve) => canvas.toBlob(resolve, "image/png"));
}
