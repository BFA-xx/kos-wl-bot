import { NextResponse, type NextRequest } from "next/server";
import { CARRY_COOKIE, CARRY_TRIED, shouldCarry } from "@/lib/carry-sign-in";
import { addressAfterMove } from "@/lib/old-address";
import {
  isPageVisit,
  sessionCookie,
  shouldRenew,
  signSession,
  verifySession,
} from "@/lib/session";

const SESSION_COOKIE = "kos_session";

/**
 * Gate every page/route behind a signed session (issued by Discord OAuth or the
 * password login). The home and login pages and the auth API are always reachable. If
 * DASHBOARD_SESSION_TOKEN is unset, auth is disabled (trusted network only).
 */
export async function middleware(req: NextRequest) {
  const { pathname } = req.nextUrl;

  const moved = addressAfterMove(
    {
      method: req.method,
      url: req.url,
      host: req.headers.get("host") ?? req.nextUrl.host,
    },
    process.env.DASHBOARD_URL,
  );
  const secret = process.env.DASHBOARD_SESSION_TOKEN;
  if (moved) {
    // Someone still signed in here takes that along (lib/carry-sign-in.ts).
    if (
      secret &&
      !pathname.startsWith("/api/") &&
      (await verifySession(req.cookies.get(SESSION_COOKIE)?.value, secret))
    ) {
      const to = new URL("/api/auth/carry", moved);
      to.searchParams.set("next", `${pathname}${req.nextUrl.search}`);
      return NextResponse.redirect(to, 307);
    }
    return NextResponse.redirect(moved, 308);
  }

  /**
   * Show the page, and renew the sign-in of whoever opens it. Only on opening
   * a page: a request still running in the background while someone signs out
   * would otherwise sign them in again.
   */
  const show = async () => {
    const res = NextResponse.next();
    if (!secret || !isPageVisit(req.method, req.headers)) return res;
    const session = await verifySession(
      req.cookies.get(SESSION_COOKIE)?.value,
      secret,
    );
    if (session && shouldRenew(session)) {
      const { sub, name } = session;
      res.cookies.set(
        SESSION_COOKIE,
        await signSession({ sub, name }, secret),
        sessionCookie(),
      );
    }
    return res;
  };

  /** Look for a sign-in at the old address before asking for a new one. */
  const carry = () => {
    if (
      !shouldCarry(
        {
          method: req.method,
          host: req.headers.get("host") ?? req.nextUrl.host,
          pathname,
          search: req.nextUrl.searchParams,
          headers: req.headers,
          tried: req.cookies.has(CARRY_COOKIE),
        },
        process.env.DASHBOARD_URL,
      )
    )
      return null;
    const to = new URL("/api/auth/carry", process.env.DASHBOARD_URL);
    to.searchParams.set("next", `${pathname}${req.nextUrl.search}`);
    return NextResponse.redirect(to, 307);
  };
  if (pathname === "/login" || pathname === "/api/auth/discord/login") {
    const there = secret ? carry() : null;
    if (there) return there;
  }

  const isDiscordMemberFeed =
    /^\/api\/[^/]+\/integrations\/discord-members$/u.test(pathname);

  // The X link flow a Telegram member walks carries its own authentication and
  // must NOT require a dashboard session: they open it in Telegram's in-app
  // browser, where no kos_session cookie exists. `start` is authorized by a
  // signed single-use link token in ?t, `callback` by the OAuth state matching
  // an httpOnly cookie plus PKCE, and the result page only renders a status
  // code. Same reasoning as /api/auth, which is allowlisted for the Discord
  // OAuth flow. Without this the middleware answers {"error":"unauthorized"}
  // before the route runs, and only members who had previously signed into the
  // dashboard in that same in-app browser get through.
  const isXLinkFlow =
    pathname === "/api/connect/x/telegram/start" ||
    pathname === "/api/connect/x/callback" ||
    pathname === "/connect/x/telegram";

  // Routes the Discord bot calls on behalf of a raffle manager. The bot is a
  // server, not a browser, so it has no kos_session cookie; gated here, the
  // middleware answers before the route runs and the command can never reach
  // it. Same reasoning as the member feed above.
  //
  // CONTRACT for anything added under /api/internal/: it is NOT behind the
  // dashboard session and must authenticate itself — every route here compares
  // a BOT_API_TOKEN bearer in constant time and refuses outright when that
  // token is unset. Do not put a session-authenticated route under this prefix.
  const isBotInternal = pathname.startsWith("/api/internal/");

  if (
    // The home page introduces KOS to visitors and sends members on.
    pathname === "/" ||
    pathname.startsWith("/login") ||
    pathname === "/about" ||
    pathname === "/privacy" ||
    pathname === "/terms" ||
    pathname === "/docs" ||
    pathname.startsWith("/r/") ||
    pathname.startsWith("/api/auth") ||
    pathname === "/api/integrations/telegram/webhook" ||
    isXLinkFlow ||
    isBotInternal ||
    isDiscordMemberFeed ||
    pathname.startsWith("/_next") ||
    pathname === "/favicon.ico" ||
    pathname === "/icon.png" ||
    pathname === "/apple-icon.png" ||
    pathname === "/opengraph-image.png"
  ) {
    return pathname.startsWith("/api/") ? NextResponse.next() : show();
  }

  if (!secret) return NextResponse.next(); // auth disabled

  const session = await verifySession(
    req.cookies.get(SESSION_COOKIE)?.value,
    secret,
  );
  if (session)
    return pathname.startsWith("/api/") ? NextResponse.next() : show();

  if (pathname.startsWith("/api/")) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }
  const there = carry();
  if (there) return there;
  const url = req.nextUrl.clone();
  url.pathname = "/login";
  url.search = "";
  const wanted = new URLSearchParams(req.nextUrl.search);
  const looked = wanted.has(CARRY_TRIED);
  wanted.delete(CARRY_TRIED);
  const search = looked ? wanted.toString() : req.nextUrl.search.slice(1);
  url.searchParams.set("next", `${pathname}${search ? `?${search}` : ""}`);
  if (looked) url.searchParams.set(CARRY_TRIED, "0");
  return NextResponse.redirect(url);
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"],
};
