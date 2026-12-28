import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import { tmpdir } from "node:os";
import path from "node:path";
import test, { after, before, mock } from "node:test";
import { crc32, deflateSync } from "node:zlib";
import { createCanvas, loadImage } from "@napi-rs/canvas";
import type { AttachmentBuilder, Client } from "discord.js";
import { privateAddresses } from "../utils/fetchPublic.js";

const output = mkdtempSync(path.join(tmpdir(), "mazli-proof-"));
process.env.PROOF_OUTPUT_DIR = output;

const raffle = {
  id: 12,
  guildId: "guild",
  projectName: "Matheon",
  title: "GTD",
  spots: 1,
  startAt: new Date("2026-12-23T09:00:00Z"),
  endAt: new Date("2026-12-24T09:00:00Z"),
  drawnAt: new Date("2026-12-24T09:00:00Z"),
  roleMatchMode: "ANY",
  eligibleRoles: [],
  walletChains: [],
  drawSeedHash: null,
  proofChannelId: "1",
};
let logoUrl: string | null = null;
const attempts: unknown[] = [];

// Supply the same singleton the bot uses, without opening a real connection.
Object.assign(globalThis, {
  prisma: {
    raffle: { findUnique: async () => raffle },
    winner: {
      findMany: async () => [
        { position: 1, username: "winner", userId: "2", wallet: null },
      ],
    },
    walletProfile: { findMany: async () => [] },
    guildConnection: {
      findUnique: async () => ({ organization: { name: "Team", logoUrl } }),
    },
    proof: {
      findMany: async () => [
        {
          id: 1,
          raffleId: raffle.id,
          messageLink: null,
          pdfPath: path.join(output, "gone.pdf"),
          csvPath: path.join(output, "gone.csv"),
          cardPath: path.join(output, "gone.png"),
        },
      ],
      upsert: async () => ({}),
      update: async (args: unknown) => attempts.push(args),
    },
    log: { create: async () => ({}) },
  },
});

/** What the logo's address answers with; null is a missing file. */
let logo: Buffer | null = null;
let asked = 0;
const server = createServer((_request, response) => {
  asked += 1;
  response.statusCode = logo ? 200 : 404;
  response.end(logo ?? undefined);
});
// It is on this computer, which the bot otherwise never asks for a logo.
const allowed = mock.method(privateAddresses, "check", () => false);
before(
  () =>
    new Promise<void>((done) => server.listen(0, "127.0.0.1", () => done())),
);
after(() => {
  server.close();
  rmSync(output, { recursive: true, force: true });
});

/** The card and PDF a team gets, from the draw to the Discord post. */
async function proof(from: "no logo" | Buffer | null) {
  const { generateAndDeliverProof } = await import("./proofService.js");
  logo = Buffer.isBuffer(from) ? from : null;
  logoUrl =
    from === "no logo"
      ? null
      : `http://127.0.0.1:${(server.address() as AddressInfo).port}/logo.png`;
  let files: AttachmentBuilder[] = [];
  const channel = {
    isTextBased: () => true,
    isDMBased: () => false,
    send: async (post: { files: AttachmentBuilder[] }) => {
      files = post.files;
    },
  };
  const client = { channels: { fetch: async () => channel } };
  await generateAndDeliverProof(client as unknown as Client, raffle.id, null);
  const [card, pdf] = files.map((file) => file.attachment as Buffer);
  assert.ok(card && pdf, "the proof was not posted");
  assert.equal(pdf.toString("latin1", 0, 5), "%PDF-");
  return { card, pdf };
}

const hasPicture = (pdf: Buffer) => pdf.includes("/Subtype /Image");

/** A PNG whose parts are well formed, whatever they claim or hold. */
function png(side: number, pixels: Buffer) {
  const part = (name: string, data: Buffer) => {
    const body = Buffer.concat([Buffer.from(name, "latin1"), data]);
    const framed = Buffer.alloc(body.length + 8);
    framed.writeUInt32BE(data.length, 0);
    body.copy(framed, 4);
    framed.writeUInt32BE(crc32(body), body.length + 4);
    return framed;
  };
  const header = Buffer.from([0, 0, 0, 0, 0, 0, 0, 0, 8, 6, 0, 0, 0]);
  header.writeUInt32BE(side, 0);
  header.writeUInt32BE(side, 4);
  return Buffer.concat([
    Buffer.from("89504e470d0a1a0a", "hex"),
    part("IHDR", header),
    part("IDAT", pixels),
    part("IEND", Buffer.alloc(0)),
  ]);
}

/** Only the first 8 bytes are right. Opening it crashes the picture library. */
const damaged = Buffer.alloc(1000);
damaged.write("89504e470d0a1a0a", "hex");

function redPng() {
  const canvas = createCanvas(600, 600);
  const ctx = canvas.getContext("2d");
  ctx.fillStyle = "#ff0000";
  ctx.fillRect(0, 0, 600, 600);
  return canvas.encode("png");
}

test("a team's logo is on the card and in the PDF", async () => {
  const svg =
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 9 9"><rect width="9" height="9" fill="#f00"/></svg>';
  for (const good of [await redPng(), Buffer.from(svg)]) {
    const { card, pdf } = await proof(good);
    const seen = createCanvas(1200, 675).getContext("2d");
    seen.drawImage(await loadImage(card), 0, 0);
    assert.deepEqual(
      [...seen.getImageData(76, 64, 1, 1).data],
      [255, 0, 0, 255],
    );
    assert.ok(hasPicture(pdf));
  }
});

test("a logo that can't be opened is left out, and the bot stays up", async () => {
  const plain = await proof("no logo");
  assert.ok(!hasPicture(plain.pdf));
  const logos = {
    damaged,
    // These two get past the PDF library's first look and stop the bot later.
    "broken pixels": png(10, Buffer.from("not packed pixels")),
    "false size": png(100_000, deflateSync(Buffer.alloc(100))),
    "not a picture": Buffer.from("<html>"),
    "nothing to see": Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"/>'),
    "too many bytes": Buffer.alloc(11 * 1024 * 1024),
    empty: Buffer.alloc(0),
    missing: null,
  };
  for (const [name, bad] of Object.entries(logos)) {
    const { card, pdf } = await proof(bad);
    assert.ok(card.equals(plain.card), `${name}: not the card without a logo`);
    assert.ok(!hasPicture(pdf), name);
  }
});

test("rebuilding an old proof gets past a damaged logo", async () => {
  const { backfillProofArtifacts } = await import("./proofService.js");
  await proof(damaged);
  assert.equal(await backfillProofArtifacts({} as Client), 1);
  assert.deepEqual(attempts, []);
});

// Last, because the tests above need this computer to be allowed.
test("a logo on a private address is never asked for", async () => {
  const picture = await redPng();
  assert.ok(hasPicture((await proof(picture)).pdf));
  allowed.mock.restore();
  asked = 0;
  assert.ok(!hasPicture((await proof(picture)).pdf));
  assert.equal(asked, 0);
});
