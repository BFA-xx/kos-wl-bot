/** Where the site lived before it moved. Its links are out in the world. */
export const OLD_HOSTS = ["raffle.koslabs.app"];

/** Sign-ins have to start on the address they come back to. */
const SIGN_INS =
  /^\/api\/(?:auth\/discord\/login|connect\/x\/start|connect\/x\/telegram\/start)$/u;

/**
 * The same page on the current address, for someone who opens an old one.
 * `current` is DASHBOARD_URL, so nothing moves until that setting does.
 *
 * Bots, webhooks and other API callers keep their old address, and so do
 * banner pictures, which Discord and Telegram fetch by themselves.
 */
export function addressAfterMove(
  request: { method: string; url: string; host: string },
  current: string | undefined,
): string | null {
  if (!current || (request.method !== "GET" && request.method !== "HEAD"))
    return null;
  const host = request.host.toLowerCase();
  if (!OLD_HOSTS.includes(host)) return null;
  let origin: string;
  try {
    const target = new URL(current);
    if (target.protocol !== "https:" || OLD_HOSTS.includes(target.host))
      return null;
    origin = target.origin;
  } catch {
    return null;
  }
  const { pathname, search } = new URL(request.url);
  if (pathname.startsWith("/api/") && !SIGN_INS.test(pathname)) return null;
  if (/^\/r\/\d+\/(?:banner|preview)$/u.test(pathname)) return null;
  return `${origin}${pathname}${search}`;
}
