/**
 * Brings people who were signed in at the old address over to the new one, so
 * the move to mazli.xyz doesn't sign them out. A cookie belongs to one address,
 * so the old address has to hand the sign-in over:
 *
 *   new  /api/auth/carry        leaves a random mark in this browser
 *   old  /api/auth/carry/from   reads the old sign-in, signs a one-minute pass
 *   new  /api/auth/carry/in     checks pass and mark, then signs them in
 *
 * The mark ties a pass to the browser that asked for it, so a pass is no use
 * to anyone else and a link can't sign someone into another person's account.
 *
 * A sign-in lasts 7 days and none can start at the old address any more, so
 * this has nothing left to do after CARRY_UNTIL. Delete it then.
 */
import { OLD_HOSTS } from "./old-address";
import { signSession, verifySession, type SessionPayload } from "./session";

export const CARRY_UNTIL = Date.UTC(2027, 0, 1);
/** The mark. It stays after the try, so signing out isn't undone by a retry. */
export const CARRY_COOKIE = "kos_carried";
export const CARRY_COOKIE_AGE = 60 * 60 * 24 * 8;
/** Added to the address of a browser that keeps no cookies. */
export const CARRY_TRIED = "carried";

const PASS_MS = 60_000;

/** The new address, once the site has moved to one. */
export function newOrigin(current: string | undefined): string | null {
  try {
    const url = new URL(current ?? "");
    return url.protocol === "https:" && !OLD_HOSTS.includes(url.host)
      ? url.origin
      : null;
  } catch {
    return null;
  }
}

/** Only pages of this site. "/\\host" and "//host" would leave it. */
export function samePagePath(path: string | null | undefined): string {
  return path && /^\/(?![/\\])/u.test(path) ? path : "/";
}

/** Whether to look for an old sign-in before showing this to a visitor. */
export function shouldCarry(
  request: {
    method: string;
    host: string;
    pathname: string;
    search: URLSearchParams;
    headers: Headers;
    tried: boolean;
  },
  current: string | undefined,
  now = Date.now(),
): boolean {
  const origin = newOrigin(current);
  if (!origin || now >= CARRY_UNTIL || request.tried) return false;
  if (request.method !== "GET") return false;
  if (request.host.toLowerCase() !== new URL(origin).host) return false;
  if (request.search.has(CARRY_TRIED) || request.search.has("error"))
    return false;
  if (
    request.pathname.startsWith("/api/") &&
    request.pathname !== "/api/auth/discord/login"
  )
    return false;
  // Someone opening a page, not the app loading one in the background.
  const mode = request.headers.get("sec-fetch-mode");
  return (
    (request.headers.get("accept") ?? "").includes("text/html") &&
    !request.headers.has("rsc") &&
    (mode === null || mode === "navigate")
  );
}

const isSignIn = (path: string) =>
  /^\/(?:login|api\/auth\/discord\/login)(?:\?|$)/u.test(path);

/** Where someone goes once signed in: past the sign-in page, if that was it. */
export function afterCarry(next: string): string {
  if (!isSignIn(next)) return next;
  const wanted = new URL(next, "https://x.invalid").searchParams.get("next");
  const path = samePagePath(wanted);
  return isSignIn(path) ? "/" : path;
}

/**
 * The page someone asked for, when there was no sign-in to bring over. A
 * browser that keeps no cookies can't remember that we looked, so the address
 * has to say it, or it would be sent round again and again.
 */
export function withoutCarry(next: string, cookiesWork: boolean): string {
  if (cookiesWork) return next;
  const url = new URL(next, "https://x.invalid");
  url.searchParams.set(CARRY_TRIED, "0");
  return `${url.pathname}${url.search}`;
}

interface Pass {
  sub: string;
  name?: string;
  mark: string;
  until: number;
}

// Its own key, so a pass can't be used as a sign-in or the other way round.
const passKey = (secret: string) => `${secret}:carry-sign-in`;

export function signPass(
  session: SessionPayload,
  mark: string,
  secret: string,
): Promise<string> {
  const pass: Pass = {
    sub: session.sub,
    name: session.name,
    mark,
    until: session.exp,
  };
  return signSession(pass, passKey(secret), PASS_MS);
}

export async function readPass(
  token: string | null,
  mark: string | undefined,
  secret: string,
): Promise<Pass | null> {
  if (!token || !mark) return null;
  const pass = (await verifySession(token, passKey(secret))) as
    | (SessionPayload & Pass)
    | null;
  if (!pass?.sub || pass.mark !== mark || !(pass.until > Date.now()))
    return null;
  return pass;
}
