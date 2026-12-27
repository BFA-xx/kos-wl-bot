import { NextResponse } from "next/server";
import { SESSION_COOKIE } from "@/lib/auth";
import { sitePage } from "@/lib/site-page";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function POST(req: Request) {
  const res = NextResponse.redirect(sitePage("/login", req));
  res.cookies.set(SESSION_COOKIE, "", { path: "/", maxAge: 0 });
  return res;
}
