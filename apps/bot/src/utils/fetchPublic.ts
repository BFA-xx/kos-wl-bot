import { lookup } from "node:dns";
import http, { type IncomingMessage } from "node:http";
import https from "node:https";
import { BlockList, isIP, type LookupFunction } from "node:net";

const MAX_REDIRECTS = 5;

/** Addresses that don't belong to a server on the public internet. */
export const privateAddresses = new BlockList();
for (const [network, prefix] of [
  ["0.0.0.0", 8],
  ["10.0.0.0", 8],
  ["100.64.0.0", 10],
  ["127.0.0.0", 8],
  ["169.254.0.0", 16],
  ["172.16.0.0", 12],
  ["192.0.0.0", 24],
  ["192.168.0.0", 16],
  ["198.18.0.0", 15],
  ["224.0.0.0", 4],
  ["240.0.0.0", 4],
  ["::", 96],
  ["fc00::", 7],
  ["fe80::", 10],
  ["fec0::", 10],
  ["ff00::", 8],
  // These carry an IPv4 address inside, which could be any of the above.
  ["64:ff9b::", 96],
  ["64:ff9b:1::", 48],
  ["2001::", 32],
  ["2002::", 16],
] as const)
  privateAddresses.addSubnet(network, prefix, family(network));

function family(address: string): "ipv4" | "ipv6" {
  return isIP(address) === 6 ? "ipv6" : "ipv4";
}

/** Throws for an address the bot must not connect to. */
function refusePrivate(address: string): void {
  if (privateAddresses.check(address, family(address)))
    throw new Error("The address is not on the public internet");
}

/**
 * Looks a name up and checks where it leads. The connection is made to the
 * very answer checked here, so it can't change in between.
 */
const lookupPublic: LookupFunction = (hostname, options, callback) =>
  lookup(hostname, options, (error, address, ipFamily) => {
    try {
      if (!error)
        for (const found of Array.isArray(address) ? address : [{ address }])
          refusePrivate(found.address);
    } catch (refused) {
      error = refused as Error;
    }
    callback(error, address, ipFamily);
  });

function get(url: URL, signal: AbortSignal): Promise<IncomingMessage> {
  return new Promise((resolve, reject) => {
    // An address written in numbers is connected to without a lookup.
    const host = url.hostname.replace(/^\[|\]$/gu, "");
    if (isIP(host)) refusePrivate(host);
    (url.protocol === "https:" ? https : http)
      .get(url, {
        // A connection of its own, never one opened without these checks.
        agent: false,
        lookup: lookupPublic,
        signal,
        // As fetch sends them: some picture hosts refuse a request without.
        headers: {
          accept: "*/*",
          "accept-encoding": "identity",
          "user-agent": "node",
        },
      })
      .on("response", resolve)
      .on("error", reject);
  });
}

/**
 * Fetch an address someone else chose. Only `http:` and `https:` servers on the
 * public internet are asked, and every redirect is checked the same way.
 */
export async function fetchPublic(
  address: string,
  signal: AbortSignal,
): Promise<IncomingMessage> {
  let url = new URL(address);
  for (let redirects = 0; redirects <= MAX_REDIRECTS; redirects += 1) {
    const response = await get(url, signal);
    const { statusCode = 0, headers } = response;
    if (statusCode >= 200 && statusCode < 300) return response;
    response.destroy();
    if (statusCode < 300 || statusCode >= 400 || !headers.location)
      throw new Error(`status ${statusCode}`);
    url = new URL(headers.location, url);
  }
  throw new Error("too many redirects");
}
