import { mkdtemp, readdir, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { GET } from "../app/uploads/[...path]/route";
import { PUBLIC_RAFFLE_ORIGIN } from "./raffle-share";
import {
  deletePrivateFile,
  pictureType,
  readPictureFile,
  readPrivateFile,
  savePicture,
  savePrivateFile,
  uploadedPicture,
  uploadsReady,
} from "./uploads";

const file = (name: string, type: string, text = "content") =>
  new File([text], name, { type });
/** A file holding exactly these bytes, one for each character. */
const bytes = (data: string, name = "a.png", type = "image/png") =>
  new File([Buffer.from(data, "latin1")], name, { type });
const PNG = "\x89PNG\r\n\x1a\n and the rest";
const text = (data: Uint8Array | undefined) => new TextDecoder().decode(data);
const open = (address: string) =>
  GET(new Request(address), {
    params: { path: new URL(address).pathname.split("/").slice(2) },
  });

describe("files kept on the server", () => {
  let folder: string;
  beforeEach(async () => {
    folder = await mkdtemp(path.join(tmpdir(), "mazli-uploads-"));
    process.env.UPLOAD_DIR = folder;
  });
  afterEach(async () => {
    delete process.env.UPLOAD_DIR;
    await rm(folder, { recursive: true, force: true });
  });

  it("stores a picture and shows it at its own address", async () => {
    const address = await savePicture(
      "orgs/kos",
      bytes(PNG, "My banner (1).PNG"),
    );
    expect(new URL(address).origin).toBe(PUBLIC_RAFFLE_ORIGIN);
    expect(new URL(address).pathname).toMatch(
      /^\/uploads\/orgs\/kos\/\d+-[0-9a-f]{12}-My-banner-1-\.png$/u,
    );
    const response = await open(address);
    expect(response.status).toBe(200);
    expect(response.headers.get("content-type")).toBe("image/png");
    expect(Buffer.from(await response.arrayBuffer()).toString("latin1")).toBe(
      PNG,
    );
    expect(uploadedPicture(new URL(address))).toBe(
      new URL(address).pathname.slice("/uploads/".length),
    );
    const left = await readdir(path.join(folder, "public/orgs/kos"));
    expect(left.filter((name) => name.endsWith(".part"))).toEqual([]);
  });

  it("names a file after what it is, not what it is called", async () => {
    for (const type of ["image/png", "image/jpeg", "text/html", ""])
      expect(
        await savePicture("orgs/kos", bytes(PNG, "page.html", type)),
      ).toMatch(/-page\.png$/u);
  });

  it("never lets an uploaded picture run anything", async () => {
    const address = await savePicture(
      "orgs/kos",
      file("a.svg", "image/svg+xml", "<svg><script>alert(1)</script></svg>"),
    );
    const { headers } = await open(address);
    expect(headers.get("content-security-policy")).toContain("sandbox");
    expect(headers.get("content-security-policy")).toContain(
      "default-src 'none'",
    );
    expect(headers.get("x-content-type-options")).toBe("nosniff");
  });

  it.each([
    ["image/png", PNG],
    ["image/jpeg", "\xff\xd8\xff\xe0\0\x10JFIF"],
    ["image/gif", "GIF87a"],
    ["image/gif", "GIF89a"],
    ["image/webp", "RIFF\x10\n\0\0WEBPVP8 "],
    ["image/avif", "\0\0\0\x20ftypavif\0\0\0\0avifmif1miaf"],
    ["image/avif", "\0\0\0\x20ftypmif1\0\0\0\0mif1miafavif"],
    ["image/svg+xml", "<svg/>"],
    ["image/svg+xml", '\xef\xbb\xbf\r\n<svg xmlns="x">'],
    [
      "image/svg+xml",
      '<?xml version="1.0"?>\n<!-- A drawing app > 1 -->\n<!DOCTYPE svg PUBLIC "a" "b" [\n<!ENTITY ns "c">\n]>\n<svg\n>',
    ],
  ])("knows a %s by how it starts", async (type, start) => {
    expect(await pictureType(bytes(start, "a.txt", "text/plain"))).toBe(type);
  });

  it.each([
    ["nothing", ""],
    ["words", "content"],
    ["a web page", "<!DOCTYPE html><html><svg></svg></html>"],
    ["a page that mentions a picture", "<p><svg/></p>"],
    ["another tag", "<svgs>"],
    ["an open comment", `${"<!--".repeat(20_000)}<svg>`],
    ["an app", "MZ\x90\0"],
    ["a PDF", "%PDF-1.7"],
    ["another kind of RIFF file", "RIFF\x10\n\0\0WAVEfmt "],
    ["a video", "\0\0\0\x20ftypisom\0\0\x02\0isomiso2mp41"],
    ["an iPhone photo", "\0\0\0\x18ftypheic\0\0\0\0mif1heic"],
    ["a picture that starts late", ` ${PNG}`],
  ])("refuses %s that is called a picture", async (_what, data) => {
    expect(await pictureType(bytes(data))).toBeNull();
    await expect(savePicture("orgs/kos", bytes(data))).rejects.toThrow();
  });

  it("keeps private files away from the public address", async () => {
    const stored = await savePrivateFile(
      "orgs/kos/collaborations/c1",
      file("Plan für Mai.pdf", "application/pdf", "secret"),
    );
    expect(stored).toMatch(/^private:orgs\/kos\/collaborations\/c1\//u);
    expect(text((await readPrivateFile(stored))!)).toBe("secret");
    const name = stored.slice("private:".length);
    for (const at of [name, `../private/${name}`])
      expect(await readPictureFile(at)).toBeNull();
    await deletePrivateFile(stored);
    expect(await readPrivateFile(stored)).toBeNull();
  });

  it("can't be talked into reading or deleting anything else", async () => {
    const outside = path.join(folder, "secret.png");
    await writeFile(outside, "secret");
    for (const name of [
      "../secret.png",
      "orgs/../../secret.png",
      "orgs//secret.png",
      "/secret.png",
      "./secret.png",
      "..\\secret.png",
      "%2e%2e/secret.png",
      "secret.png\0.png",
      "",
    ]) {
      expect(await readPictureFile(name)).toBeNull();
      expect(await readPrivateFile(`private:${name}`)).toBeNull();
      await deletePrivateFile(`private:${name}`);
    }
    await deletePrivateFile("https://example.com/a.png");
    expect((await readdir(folder)).includes("secret.png")).toBe(true);
    expect(await readPrivateFile("https://example.com/a.png")).toBeNull();
  });

  it("only takes its own address for an uploaded picture", () => {
    expect(
      uploadedPicture(new URL("https://example.com/uploads/orgs/kos/a.png")),
    ).toBeNull();
    expect(uploadedPicture(new URL(`${PUBLIC_RAFFLE_ORIGIN}/me`))).toBeNull();
  });

  it("says so when there is nowhere to keep files", async () => {
    delete process.env.UPLOAD_DIR;
    expect(uploadsReady()).toBe(false);
    expect(await readPictureFile("orgs/kos/a.png")).toBeNull();
    await expect(savePicture("orgs/kos", bytes(PNG))).rejects.toThrow();
  });
});
