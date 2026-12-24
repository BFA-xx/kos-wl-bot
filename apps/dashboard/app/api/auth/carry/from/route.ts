import { NextResponse, type NextRequest } from "next/server";
import { SESSION_COOKIE, sessionSecret } from "@/lib/auth";
import {
  CARRY_UNTIL,
  newOrigin,
  samePagePath,
  signPass,
} from "@/lib/carry-sign-in";
import { OLD_HOSTS } from "@/lib/old-address";
import { verifySession } from "@/lib/session";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/** Step 2, at the old address: hand over the sign-in this browser has here. */
export async function GET(req: NextRequest) {
  const host = (req.headers.get("host") ?? "").toLowerCase();
  const origin = newOrigin(process.env.DASHBOARD_URL);
  const secret = sessionSecret();
  if (!origin || !secret || !OLD_HOSTS.includes(host))
    return NextResponse.json({ error: "not_found" }, { status: 404 });

  const back = new URL("/api/auth/carry/in", origin);
  back.searchParams.set(
    "next",
    samePagePath(req.nextUrl.searchParams.get("next")),
  );
  const mark = req.nextUrl.searchParams.get("mark");
  const session = await verifySession(
    req.cookies.get(SESSION_COOKIE)?.value,
    secret,
  );
  if (session && mark && Date.now() < CARRY_UNTIL)
    back.searchParams.set("pass", await signPass(session, mark, secret));

  const res = NextResponse.redirect(back, 307);
  res.headers.set("cache-control", "no-store");
  return res;
}
