/**
 * The full address of one of this site's pages, for sending someone there.
 *
 * A request can't be asked for it: our web server passes requests on to the
 * app, so the app sees them arrive at localhost.
 */
export function sitePage(path: string, request: { url: string }): URL {
  return new URL(path, process.env.DASHBOARD_URL?.trim() || request.url);
}
