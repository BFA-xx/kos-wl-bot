import {
  cutPath,
  drawCover,
  drawLogo,
  fitFontSize,
  loadPicture,
  startSheet,
} from "./share-image";

const WIDTH = 1080;
const HEIGHT = 1350;
const EDGE = 60;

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
  const [sheet, banner] = await Promise.all([
    startSheet(WIDTH, HEIGHT),
    loadPicture(input.bannerUrl),
  ]);
  if (!sheet) return null;
  const { ctx, color, font } = sheet;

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
  if (banner) {
    drawCover(ctx, banner, EDGE, EDGE, w, artHeight);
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

  drawLogo(ctx, WIDTH - EDGE - 60, HEIGHT - EDGE - 60, 236);
  return sheet.done();
}
