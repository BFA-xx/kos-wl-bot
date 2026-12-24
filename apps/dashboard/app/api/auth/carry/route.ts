import { NextResponse, type NextRequest } from "next/server";
import { SESSION_COOKIE, sessionSecret } from "@/lib/auth";
import {
  afterCarry,
  CARRY_COOKIE,
  CARRY_COOKIE_AGE,
  CARRY_UNTIL,
  newOrigin,
  samePagePath,
} from "@/lib/carry-sign-in";
import { OLD_HOSTS } from "@/lib/old-address";
import { verifySession } from "@/lib/session";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/** Step 1, at the new address: mark this browser and ask the old address. */
export async function GET(req: NextRequest) {
  const next = samePagePath(req.nextUrl.searchParams.get("next"));
  const origin = newOrigin(process.env.DASHBOARD_URL);
  const secret = sessionSecret();
  const go = (to: string | URL) => {
    const res = NextResponse.redirect(to, 307);
    res.headers.set("cache-control", "no-store");
    return res;
  };
  if (!origin || !secret) return go(new URL(next, req.url));

  const session = await verifySession(
    req.cookies.get(SESSION_COOKIE)?.value,
    secret,
  );
  if (session) return go(`${origin}${afterCarry(next)}`);
  if (req.cookies.has(CARRY_COOKIE) || Date.now() >= CARRY_UNTIL)
    return go(`${origin}${next}`);

  const mark = crypto.randomUUID();
  const old = new URL(`https://${OLD_HOSTS[0]}/api/auth/carry/from`);
  old.searchParams.set("mark", mark);
  old.searchParams.set("next", next);
  const res = go(old);
  res.cookies.set(CARRY_COOKIE, mark, {
    httpOnly: true,
    sameSite: "lax",
    secure: true,
    path: "/",
    maxAge: CARRY_COOKIE_AGE,
  });
  return res;
}
