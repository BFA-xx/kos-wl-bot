import { NextRequest } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  afterCarry,
  CARRY_UNTIL,
  readPass,
  samePagePath,
  signPass,
} from "./carry-sign-in";
import { signSession, verifySession } from "./session";

vi.mock("@/lib/db", () => ({ prisma: {} }));

const NEW = "https://mazli.xyz";
const OLD = "https://raffle.koslabs.app";
const SECRET = "session-test-secret";

/** A browser that opens pages on both addresses and keeps their cookies. */
async function browser({ keepsCookies = true } = {}) {
  const { middleware } = await import("../middleware");
  const start = (await import("../app/api/auth/carry/route")).GET;
  const from = (await import("../app/api/auth/carry/from/route")).GET;
  const into = (await import("../app/api/auth/carry/in/route")).GET;
  const jars: Record<string, Map<string, string>> = {
    [NEW]: new Map(),
    [OLD]: new Map(),
  };
  const request = (url: string, headers: Record<string, string> = {}) => {
    const { origin, host } = new URL(url);
    const cookie = [...(jars[origin] ?? [])].map((c) => c.join("=")).join("; ");
    return new NextRequest(url, {
      headers: {
        host,
        accept: "text/html",
        "sec-fetch-mode": "navigate",
        ...(cookie ? { cookie } : {}),
        ...headers,
      },
    });
  };
  const open = async (url: string) => {
    const path = [url];
    for (let hop = 0; hop < 12; hop++) {
      const req = request(url);
      let res = await middleware(req);
      const { pathname, origin } = new URL(url);
      if (res.headers.get("x-middleware-next")) {
        const route = {
          "/api/auth/carry": start,
          "/api/auth/carry/from": from,
          "/api/auth/carry/in": into,
        }[pathname];
        if (!route) return { url, path };
        res = await route(req);
      }
      if (keepsCookies)
        for (const { name, value } of res.cookies.getAll())
          jars[origin]!.set(name, value);
      const location = res.headers.get("location");
      if (!location) return { url, path };
      url = new URL(location, url).toString();
      path.push(url);
    }
    throw new Error(`went round in circles: ${path.join(" > ")}`);
  };
  return { jars, open, request, middleware, into };
}

const signedIn = (ttl?: number) =>
  signSession({ sub: "42", name: "Ada" }, SECRET, ttl);

describe("bringing a sign-in over from the old address", () => {
  beforeEach(() => {
    process.env.DASHBOARD_SESSION_TOKEN = SECRET;
    process.env.DASHBOARD_URL = NEW;
    vi.useRealTimers();
    vi.useFakeTimers({ now: Date.UTC(2026, 11, 25), toFake: ["Date"] });
  });

  it("signs someone in who opens an old link", async () => {
    const b = await browser();
    b.jars[OLD]!.set("kos_session", await signedIn());
    expect((await b.open(`${OLD}/r/kos-x-low-orbit-12?ref=x`)).url).toBe(
      `${NEW}/r/kos-x-low-orbit-12?ref=x`,
    );
    const session = await verifySession(
      b.jars[NEW]!.get("kos_session"),
      SECRET,
    );
    expect(session).toMatchObject({ sub: "42", name: "Ada" });
  });

  it("signs someone in who opens a new link", async () => {
    const b = await browser();
    b.jars[OLD]!.set("kos_session", await signedIn());
    expect((await b.open(`${NEW}/me/wallets?tab=2`)).url).toBe(
      `${NEW}/me/wallets?tab=2`,
    );
  });

  it.each(["/login?next=%2Fme", "/api/auth/discord/login?next=%2Fme"])(
    "skips Discord when they press sign in (%s)",
    async (path) => {
      const b = await browser();
      b.jars[OLD]!.set("kos_session", await signedIn());
      expect((await b.open(`${NEW}${path}`)).url).toBe(`${NEW}/me`);
    },
  );

  it("keeps the end date the sign-in already had", async () => {
    const b = await browser();
    b.jars[OLD]!.set("kos_session", await signedIn(3_600_000));
    await b.open(`${NEW}/me`);
    const session = await verifySession(
      b.jars[NEW]!.get("kos_session"),
      SECRET,
    );
    expect(session!.exp - Date.now()).toBeLessThanOrEqual(3_600_000);
  });

  it("asks a new visitor to sign in, and looks only once", async () => {
    const b = await browser();
    const first = await b.open(`${NEW}/me`);
    expect(first.url).toBe(`${NEW}/login?next=%2Fme`);
    expect((await b.open(`${NEW}/me`)).path).toHaveLength(2);
    expect((await b.open(`${NEW}/login`)).path).toHaveLength(1);
  });

  it("doesn't undo signing out", async () => {
    const b = await browser();
    b.jars[OLD]!.set("kos_session", await signedIn());
    await b.open(`${NEW}/me`);
    b.jars[NEW]!.delete("kos_session");
    expect((await b.open(`${NEW}/me`)).url).toBe(`${NEW}/login?next=%2Fme`);
    expect((await b.open(`${OLD}/r/12`)).url).toBe(`${NEW}/r/12`);
    expect(b.jars[NEW]!.has("kos_session")).toBe(false);
  });

  it("doesn't go round in circles without cookies", async () => {
    const b = await browser({ keepsCookies: false });
    expect((await b.open(`${NEW}/me?tab=2`)).url).toBe(
      `${NEW}/login?next=%2Fme%3Ftab%3D2&carried=0`,
    );
    b.jars[OLD]!.set("kos_session", await signedIn());
    expect((await b.open(`${NEW}/me`)).url).toBe(
      `${NEW}/login?next=%2Fme&carried=0`,
    );
  });

  it("ignores old sign-ins that ended or were made up", async () => {
    for (const token of [
      await signedIn(-1),
      await signSession({ sub: "42" }, "someone-else"),
    ]) {
      const b = await browser();
      b.jars[OLD]!.set("kos_session", token);
      expect((await b.open(`${NEW}/me`)).url).toBe(`${NEW}/login?next=%2Fme`);
    }
  });

  it("refuses a pass in a browser that didn't ask for it", async () => {
    const session = (await verifySession(await signedIn(), SECRET))!;
    const pass = await signPass(session, "mark-a", SECRET);
    expect(await readPass(pass, "mark-a", SECRET)).toMatchObject({ sub: "42" });
    expect(await readPass(pass, "mark-b", SECRET)).toBeNull();
    expect(await readPass(pass, undefined, SECRET)).toBeNull();
    // A pass is not a sign-in, and a sign-in is not a pass.
    expect(await verifySession(pass, SECRET)).toBeNull();
    expect(await readPass(await signedIn(), "mark-a", SECRET)).toBeNull();
    vi.setSystemTime(Date.now() + 61_000);
    expect(await readPass(pass, "mark-a", SECRET)).toBeNull();

    const b = await browser();
    const res = await b.into(
      b.request(`${NEW}/api/auth/carry/in?next=%2Fme&pass=${pass}`),
    );
    expect(res.cookies.get("kos_session")).toBeUndefined();
  });

  it("never leaves the site", async () => {
    for (const bad of ["//evil.test", "/\\evil.test", "https://evil.test", ""])
      expect(samePagePath(bad)).toBe("/");
    expect(afterCarry("/login?next=%2F%2Fevil.test")).toBe("/");
    expect(afterCarry("/login?next=%2Flogin")).toBe("/");
    const b = await browser();
    b.jars[OLD]!.set("kos_session", await signedIn());
    expect(
      (await b.open(`${NEW}/api/auth/carry?next=%2F%2Fevil.test`)).url,
    ).toBe(`${NEW}/`);
  });

  it("leaves background loading, API calls and previews alone", async () => {
    const b = await browser();
    for (const [url, headers] of [
      [`${NEW}/me`, { rsc: "1" }],
      [`${NEW}/me`, { "sec-fetch-mode": "cors" }],
      [`${NEW}/me`, { accept: "*/*" }],
      ["https://preview.vercel.app/me", {}],
    ] as const) {
      const res = await b.middleware(b.request(url, headers));
      expect(res.headers.get("location")).toMatch(/\/login\?next=%2Fme$/u);
    }
    const api = await b.middleware(b.request(`${NEW}/api/me/notifications`));
    expect(api.status).toBe(401);
  });

  it("stops by itself once no old sign-in can be left", async () => {
    vi.setSystemTime(CARRY_UNTIL);
    const b = await browser();
    expect((await b.open(`${NEW}/me`)).path).toHaveLength(2);
  });
});
