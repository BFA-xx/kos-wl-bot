import { NextRequest } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { middleware } from "../middleware";
import { SIGN_IN_MS, signSession, verifySession } from "./session";

const SECRET = "session-test-secret";
const DAY = 24 * 60 * 60 * 1000;
const START = Date.UTC(2026, 11, 25);

const open = async (
  path: string,
  cookie: string | undefined,
  headers: Record<string, string> = {},
) => {
  const res = await middleware(
    new NextRequest(`https://mazli.xyz${path}`, {
      headers: {
        host: "mazli.xyz",
        accept: "text/html",
        "sec-fetch-mode": "navigate",
        ...(cookie ? { cookie: `kos_session=${cookie}` } : {}),
        ...headers,
      },
    }),
  );
  return { res, renewed: res.cookies.get("kos_session") };
};

describe("staying signed in", () => {
  beforeEach(() => {
    process.env.DASHBOARD_SESSION_TOKEN = SECRET;
    process.env.DASHBOARD_URL = "https://mazli.xyz";
    vi.useRealTimers();
    vi.useFakeTimers({ now: START, toFake: ["Date"] });
  });

  it("keeps someone signed in for as long as they keep visiting", async () => {
    let cookie = await signSession({ sub: "42", name: "Ada" }, SECRET);
    for (let visit = 1; visit <= 12; visit++) {
      vi.setSystemTime(START + visit * 180 * DAY);
      const { res, renewed } = await open("/me", cookie);
      expect(res.headers.get("x-middleware-next")).toBe("1");
      cookie = renewed!.value;
    }
    expect(await verifySession(cookie, SECRET)).toEqual({
      sub: "42",
      name: "Ada",
      exp: Date.now() + SIGN_IN_MS,
    });
  });

  it("extends sign-ins that were made with the 7-day limit", async () => {
    const old = await signSession({ sub: "42" }, SECRET, 2 * DAY);
    for (const path of ["/me", "/", "/r/12", "/terms"]) {
      const { renewed } = await open(path, old);
      expect(renewed).toMatchObject({
        httpOnly: true,
        sameSite: "lax",
        path: "/",
        maxAge: 400 * 24 * 60 * 60,
      });
    }
  });

  it("renews at most once a day", async () => {
    const cookie = await signSession({ sub: "42" }, SECRET);
    vi.setSystemTime(START + DAY - 1000);
    expect((await open("/me", cookie)).renewed).toBeUndefined();
    vi.setSystemTime(START + DAY + 1000);
    expect((await open("/me", cookie)).renewed).toBeDefined();
  });

  it("never renews in the background, so signing out can't be undone", async () => {
    const old = await signSession({ sub: "42" }, SECRET, 2 * DAY);
    for (const [path, headers] of [
      ["/api/me/notifications", { "sec-fetch-mode": "cors", accept: "*/*" }],
      ["/api/me/notifications", {}],
      ["/api/auth/logout", {}],
      ["/me", { rsc: "1" }],
      ["/me", { "sec-fetch-mode": "cors" }],
    ] as const)
      expect((await open(path, old, headers)).renewed).toBeUndefined();
  });

  it("doesn't renew sign-ins that ended, were made up, or are missing", async () => {
    for (const cookie of [
      await signSession({ sub: "42" }, SECRET, -1),
      await signSession({ sub: "42" }, "someone-else", DAY),
      undefined,
    ]) {
      expect((await open("/", cookie)).renewed).toBeUndefined();
      const { res, renewed } = await open("/me", cookie, {
        cookie: `kos_carried=done${cookie ? `; kos_session=${cookie}` : ""}`,
      });
      expect(renewed).toBeUndefined();
      expect(res.headers.get("location")).toContain("/login?next=%2Fme");
    }
  });

  it("doesn't renew at the old address, only brings people over", async () => {
    const old = await signSession({ sub: "42" }, SECRET, 2 * DAY);
    const { res, renewed } = await open("/me", old, {
      host: "raffle.koslabs.app",
    });
    expect(renewed).toBeUndefined();
    expect(res.headers.get("location")).toBe(
      "https://mazli.xyz/api/auth/carry?next=%2Fme",
    );
  });
});
