import { NextResponse, type NextRequest } from "next/server";
import { SESSION_COOKIE, sessionSecret } from "@/lib/auth";
import {
  afterCarry,
  CARRY_COOKIE,
  CARRY_COOKIE_AGE,
  newOrigin,
  readPass,
  samePagePath,
  withoutCarry,
} from "@/lib/carry-sign-in";
import { signSession } from "@/lib/session";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/** Step 3, back at the new address: check the pass and sign the person in. */
export async function GET(req: NextRequest) {
  const next = samePagePath(req.nextUrl.searchParams.get("next"));
  const base = newOrigin(process.env.DASHBOARD_URL) ?? req.url;
  const secret = sessionSecret();
  const pass = secret
    ? await readPass(
        req.nextUrl.searchParams.get("pass"),
        req.cookies.get(CARRY_COOKIE)?.value,
        secret,
      )
    : null;

  const res = NextResponse.redirect(
    new URL(
      pass
        ? afterCarry(next)
        : withoutCarry(next, req.cookies.has(CARRY_COOKIE)),
      base,
    ),
    307,
  );
  res.headers.set("cache-control", "no-store");
  const cookie = {
    httpOnly: true,
    sameSite: "lax" as const,
    secure: true,
    path: "/",
  };
  // The mark is used up, but stays so that this is only tried once.
  res.cookies.set(CARRY_COOKIE, "done", {
    ...cookie,
    maxAge: CARRY_COOKIE_AGE,
  });
  if (pass && secret) {
    // The sign-in keeps the end date it already had.
    const left = pass.until - Date.now();
    res.cookies.set(
      SESSION_COOKIE,
      await signSession({ sub: pass.sub, name: pass.name }, secret, left),
      { ...cookie, maxAge: Math.floor(left / 1000) },
    );
  }
  return res;
}
