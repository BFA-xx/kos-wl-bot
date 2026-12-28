import assert from "node:assert/strict";
import { randomFillSync } from "node:crypto";
import test from "node:test";
import { createCanvas, loadImage } from "@napi-rs/canvas";
import { pictureSize, shrinkPicture } from "./shrinkPicture.js";

const LIMIT = 5 * 1024 * 1024;

/** Random dots, which no format can pack small. */
function noise(width: number, height: number) {
  const canvas = createCanvas(width, height);
  const ctx = canvas.getContext("2d");
  const pixels = ctx.createImageData(width, height);
  randomFillSync(pixels.data);
  for (let at = 3; at < pixels.data.length; at += 4) pixels.data[at] = 255;
  ctx.putImageData(pixels, 0, 0);
  return canvas;
}

test("reads the size of every format it can shrink", async () => {
  const canvas = noise(60, 34);
  const pictures = {
    png: await canvas.encode("png"),
    jpeg: await canvas.encode("jpeg", 90),
    webp: await canvas.encode("webp", 90),
    webpLossless: await canvas.encode("webp", 100),
    gif: await canvas.encode("gif"),
  };
  for (const [name, data] of Object.entries(pictures))
    assert.deepEqual(pictureSize(data), { width: 60, height: 34 }, name);

  const extended = Buffer.alloc(30);
  extended.write("RIFF", 0, "latin1");
  extended.write("WEBPVP8X", 8, "latin1");
  extended.writeUIntLE(59, 24, 3);
  extended.writeUIntLE(33, 27, 3);
  assert.deepEqual(pictureSize(extended), { width: 60, height: 34 });

  assert.equal(pictureSize(Buffer.alloc(0)), null);
  assert.equal(pictureSize(Buffer.from("<html>".repeat(20))), null);
});

test("shrinks a big picture and keeps its shape", async () => {
  const png = await noise(2400, 1200).encode("png");
  assert.ok(png.byteLength > LIMIT);
  const jpeg = await shrinkPicture(png, LIMIT);
  assert.ok(jpeg && jpeg.byteLength <= LIMIT);
  assert.deepEqual(pictureSize(jpeg), { width: 2000, height: 1000 });
});

test("tries smaller sizes, then gives up", async () => {
  const png = await noise(1800, 900).encode("png");
  const first = await shrinkPicture(png, LIMIT);
  assert.ok(first);
  const second = await shrinkPicture(png, first.byteLength - 1);
  assert.ok(second && second.byteLength < first.byteLength);
  assert.equal(pictureSize(second)?.width, 1600);
  assert.equal(await shrinkPicture(png, 1000), null);
});

test("puts see-through parts on the card colour, not black", async () => {
  const clear = await createCanvas(20, 20).encode("png");
  const jpeg = await shrinkPicture(clear, LIMIT);
  assert.ok(jpeg);
  const canvas = createCanvas(20, 20);
  const ctx = canvas.getContext("2d");
  ctx.drawImage(await loadImage(jpeg), 0, 0);
  const [red, green, blue] = ctx.getImageData(10, 10, 1, 1).data;
  for (const [seen, wanted] of [
    [red!, 0x2b],
    [green!, 0x2d],
    [blue!, 0x31],
  ] as const)
    assert.ok(Math.abs(seen - wanted) <= 3, `${seen} is not near ${wanted}`);
});

test("a picture that can't be opened doesn't block the next one", async () => {
  const good = await noise(40, 40).encode("png");
  // Opening this one crashes the picture library, not just the call.
  const damaged = Buffer.alloc(1000);
  damaged.writeUInt32BE(0x89504e47, 0);
  const [crash, bad, next] = await Promise.allSettled([
    shrinkPicture(damaged, LIMIT),
    shrinkPicture(Buffer.from("not a picture"), LIMIT),
    shrinkPicture(good, LIMIT),
  ]);
  assert.equal(crash.status, "rejected");
  assert.equal(bad.status, "rejected");
  assert.equal(next.status, "fulfilled");
});
