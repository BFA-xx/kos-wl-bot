import assert from "node:assert/strict";
import test from "node:test";
import { randomFillSync } from "node:crypto";
import { createCanvas } from "@napi-rs/canvas";
import {
  BannerProblem,
  MAX_BANNER_BYTES,
  MAX_DOWNLOAD_BYTES,
  bannerProblemText,
  downloadBanner,
  durableRaffleBannerUrl,
  isDiscordAttachmentUrl,
} from "./raffleBannerService.js";

test("accepts only Discord attachment hosts and paths", () => {
  assert.equal(
    isDiscordAttachmentUrl(
      "https://cdn.discordapp.com/ephemeral-attachments/1/2/banner.png?ex=1",
    ),
    true,
  );
  assert.equal(
    isDiscordAttachmentUrl(
      "https://media.discordapp.net/attachments/1/2/banner.webp",
    ),
    true,
  );
  assert.equal(
    isDiscordAttachmentUrl("https://cdn.discordapp.com/icons/1/logo.png"),
    false,
  );
  assert.equal(
    isDiscordAttachmentUrl(
      "https://cdn.discordapp.com.evil.example/attachments/1/banner.png",
    ),
    false,
  );
});

test("builds a versioned public banner URL", () => {
  assert.equal(
    durableRaffleBannerUrl("https://raffle.koslabs.app/", 61, 1234),
    "https://raffle.koslabs.app/r/61/banner?v=1234",
  );
});

const LINK = "https://cdn.discordapp.com/ephemeral-attachments/1/2/banner.png";

function answerWith(
  t: { mock: { method: typeof test.mock.method } },
  body: Uint8Array,
  headers: Record<string, string> = { "content-type": "image/png" },
  status = 200,
) {
  t.mock.method(
    globalThis,
    "fetch",
    async () => new Response(body, { status, headers }),
  );
}

/** What the host would be told. */
async function refusal(): Promise<string> {
  try {
    await downloadBanner(LINK);
  } catch (error) {
    assert.ok(error instanceof BannerProblem);
    return bannerProblemText(error);
  }
  assert.fail("the banner was accepted");
}

test("keeps a banner that already fits exactly as it was", async (t) => {
  const png = await createCanvas(30, 30).encode("png");
  answerWith(t, png);
  const banner = await downloadBanner(LINK);
  assert.equal(banner.contentType, "image/png");
  assert.ok(banner.data.equals(png));
});

test("shrinks a banner over the limit instead of refusing it", async (t) => {
  const canvas = createCanvas(1600, 1200);
  const ctx = canvas.getContext("2d");
  const pixels = ctx.createImageData(1600, 1200);
  randomFillSync(pixels.data);
  ctx.putImageData(pixels, 0, 0);
  const png = await canvas.encode("png");
  assert.ok(png.byteLength > MAX_BANNER_BYTES);
  answerWith(t, png);
  const banner = await downloadBanner(LINK);
  assert.equal(banner.contentType, "image/jpeg");
  assert.ok(banner.data.byteLength <= MAX_BANNER_BYTES);
});

test("says why a banner can't be used", async (t) => {
  await t.test("too many bytes", async (t) => {
    answerWith(t, new Uint8Array(1), {
      "content-type": "image/png",
      "content-length": String(MAX_DOWNLOAD_BYTES + 1),
    });
    assert.match(await refusal(), /over 25 MB/u);
  });
  await t.test("too many bytes, with no length given", async (t) => {
    answerWith(t, new Uint8Array(MAX_DOWNLOAD_BYTES + 1));
    assert.match(await refusal(), /over 25 MB/u);
  });
  await t.test("too many pixels, refused before opening it", async (t) => {
    const png = Buffer.alloc(MAX_BANNER_BYTES + 1);
    png.writeUInt32BE(0x89504e47, 0);
    png.writeUInt32BE(30_000, 16);
    png.writeUInt32BE(20_000, 20);
    answerWith(t, png);
    assert.match(await refusal(), /30000 × 20000 pixels/u);
  });
  await t.test("not a picture", async (t) => {
    answerWith(t, new Uint8Array(10), { "content-type": "text/html" });
    assert.match(await refusal(), /can't open that banner/u);
  });
  await t.test("damaged", async (t) => {
    const png = Buffer.alloc(MAX_BANNER_BYTES + 1);
    png.writeUInt32BE(0x89504e47, 0);
    png.writeUInt32BE(300, 16);
    png.writeUInt32BE(200, 20);
    answerWith(t, png);
    assert.match(await refusal(), /can't open that banner/u);
  });
  await t.test("gone from Discord", async (t) => {
    answerWith(t, new Uint8Array(0), {}, 404);
    assert.match(await refusal(), /error 404/u);
  });
});

test("doesn't show the host an error that isn't about the picture", () => {
  assert.equal(
    bannerProblemText(new Error("connection to db-1.internal refused")),
    "I couldn't save that banner. Try again in a minute.",
  );
});
