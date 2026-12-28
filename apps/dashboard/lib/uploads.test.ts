import { mkdtemp, readdir, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { GET } from "../app/uploads/[...path]/route";
import { PUBLIC_RAFFLE_ORIGIN } from "./raffle-share";
import {
  deletePrivateFile,
  isPicture,
  readPictureFile,
  readPrivateFile,
  savePicture,
  savePrivateFile,
  uploadedPicture,
  uploadsReady,
} from "./uploads";

const file = (name: string, type: string, text = "content") =>
  new File([text], name, { type });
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
      file("My banner (1).PNG", "image/png"),
    );
    expect(new URL(address).origin).toBe(PUBLIC_RAFFLE_ORIGIN);
    expect(new URL(address).pathname).toMatch(
      /^\/uploads\/orgs\/kos\/\d+-[0-9a-f]{12}-My-banner-1-\.png$/u,
    );
    const response = await open(address);
    expect(response.status).toBe(200);
    expect(response.headers.get("content-type")).toBe("image/png");
    expect(await response.text()).toBe("content");
    expect(uploadedPicture(new URL(address))).toBe(
      new URL(address).pathname.slice("/uploads/".length),
    );
    const left = await readdir(path.join(folder, "public/orgs/kos"));
    expect(left.filter((name) => name.endsWith(".part"))).toEqual([]);
  });

  it("names a file after what it is, not what it is called", async () => {
    const address = await savePicture(
      "orgs/kos",
      file("page.html", "image/png"),
    );
    expect(address).toMatch(/-page\.png$/u);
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

  it("takes only pictures browsers can show", async () => {
    for (const type of ["text/html", "image/x-anything", "", "constructor"]) {
      expect(isPicture(type)).toBe(false);
      await expect(
        savePicture("orgs/kos", file("a.png", type)),
      ).rejects.toThrow();
    }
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
    await expect(
      savePicture("orgs/kos", file("a.png", "image/png")),
    ).rejects.toThrow();
  });
});
