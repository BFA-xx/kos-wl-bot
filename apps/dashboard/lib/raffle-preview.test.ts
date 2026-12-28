import { describe, expect, it } from "vitest";
import {
  PREVIEW_ROOM,
  PREVIEW_SIDE,
  bannerSource,
  previewLayout,
  previewNameSize,
  rafflePreviewPath,
  readPicture,
} from "./raffle-preview";
import { PUBLIC_RAFFLE_ORIGIN } from "./raffle-share";

const raffle = {
  raffleId: 12,
  projectName: "Low Orbit",
  title: "GTD",
  community: "KOS",
  bannerUrl: null,
};

describe("the picture under a shared raffle link", () => {
  it("gets a new address when what is on it changes", () => {
    const first = rafflePreviewPath(raffle);
    expect(first).toMatch(/^\/r\/12\/preview\?v=[0-9a-f]{10}$/u);
    expect(rafflePreviewPath(raffle)).toBe(first);
    expect(rafflePreviewPath({ ...raffle, title: "FCFS" })).not.toBe(first);
  });

  it("reads banners from the site or a known host only", () => {
    expect(bannerSource("https://raffle.koslabs.app/r/7/banner?v=1")).toEqual({
      raffleId: 7,
    });
    expect(
      bannerSource(`${PUBLIC_RAFFLE_ORIGIN}/uploads/orgs/kos/1-banner.png`),
    ).toEqual({ upload: "orgs/kos/1-banner.png" });
    const picture = "https://pbs.twimg.com/a.png";
    expect(bannerSource(picture)).toEqual({ url: picture });
    for (const url of [
      "https://example.com/uploads/orgs/kos/1-banner.png",
      "https://abc123.public.blob.vercel-storage.com/banner.png",
      null,
      "not an address",
      "http://pbs.twimg.com/a.png",
      "https://pbs.twimg.com:8443/a.png",
      "https://pbs.twimg.com.example.com/a.png",
      "https://127.0.0.1/a.png",
      "https://169.254.169.254/latest",
      "https://x.com/project",
    ])
      expect(bannerSource(url)).toBeNull();
  });

  it("reads the size of a PNG and a JPEG", () => {
    const png = new Uint8Array(32);
    png.set([0x89, 0x50, 0x4e, 0x47]);
    new DataView(png.buffer).setUint32(16, 1500);
    new DataView(png.buffer).setUint32(20, 500);
    expect(readPicture(png)).toEqual({
      type: "image/png",
      width: 1500,
      height: 500,
    });
    const jpeg = new Uint8Array([
      0xff, 0xd8, 0xff, 0xe0, 0, 4, 1, 1, 0xff, 0xc2, 0, 17, 8, 2, 0, 4, 0, 3,
      0,
    ]);
    expect(readPicture(jpeg)).toEqual({
      type: "image/jpeg",
      width: 1024,
      height: 512,
    });
  });

  it("does not guess at anything else", () => {
    expect(readPicture(new Uint8Array())).toBeNull();
    expect(
      readPicture(new TextEncoder().encode("<html>not a picture")),
    ).toBeNull();
    expect(
      readPicture(new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0, 0])),
    ).toBeNull();
  });

  it("shows a 3:1 banner whole and puts a square one beside the words", () => {
    expect(previewLayout({ width: 1500, height: 500 })).toEqual({
      kind: "top",
      width: 1200,
      height: 400,
    });
    expect(previewLayout({ width: 800, height: 800 })).toEqual({
      kind: "side",
      width: 440,
      height: 440,
    });
    expect(previewLayout(null)).toEqual({ kind: "words" });
  });

  it("shows a 3:2 picture whole instead of cutting it at the top", () => {
    expect(previewLayout({ width: 1536, height: 1024 })).toEqual({
      kind: "side",
      width: 480,
      height: 320,
    });
  });

  it("keeps the words inside the part X shows in messages", () => {
    // X showed the middle 980 of the 1200 pixels on 2026-12-28.
    expect(PREVIEW_SIDE).toBeGreaterThan((1200 - 980) / 2);
    expect(PREVIEW_ROOM + 2 * PREVIEW_SIDE).toBe(1200);
    for (const ratio of [0.4, 1, 1.16, 1.5, 1.69]) {
      const layout = previewLayout({ width: 1000 * ratio, height: 1000 });
      expect(layout.kind).toBe("side");
      if (layout.kind === "side")
        expect(PREVIEW_ROOM - layout.width).toBeGreaterThan(400);
    }
  });

  it("makes a name in capitals smaller, so no word is broken", () => {
    const beside = { room: 376, lines: 1.9, largest: 84 };
    const capitals = previewNameSize("BIGGREENRH", beside);
    expect(capitals).toBeLessThan(previewNameSize("biggreenrh", beside));
    expect(capitals).toBe(53);
    expect(previewNameSize("Owls", beside)).toBe(84);
    expect(previewNameSize("", beside)).toBe(84);
    expect(previewNameSize("A".repeat(200), beside)).toBe(40);
  });
});
