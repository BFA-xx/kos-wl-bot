import type { WalletChain } from "@prisma/client";
import { normalizeXHandle, xProfileUrl } from "./organization-social";
import { sanitizeHttpUrl } from "./raffle-input";
import { inferRaffleKind } from "./raffle-share";
import { WALLET_CHAIN_META } from "./wallet-validation";

export interface ProjectLink {
  kind: "site" | "x";
  label: string;
  href: string;
}

/** What a raffle page can say about the project, all of it already public. */
export interface RaffleProject {
  logoUrl: string | null;
  /** The project's own words, from its X profile. */
  bio: string | null;
  links: ProjectLink[];
}

/** Only what the project says in public: never the team's notes or contacts. */
export const projectPartnerSelect = {
  collaboration: {
    select: {
      partner: {
        select: { logoUrl: true, bio: true, websiteUrl: true, xUrl: true },
      },
    },
  },
} as const;

/** The account an X profile or "follow" link points at. Posts have none. */
export function followHandle(value: unknown): string | null {
  const href = sanitizeHttpUrl(value);
  if (!href) return null;
  const url = new URL(href);
  const host = url.hostname.toLowerCase().replace(/^(?:www|mobile)\./u, "");
  if (host !== "x.com" && host !== "twitter.com") return null;
  const path = url.pathname.split("/").filter(Boolean);
  if (path[0] === "intent")
    return path[1] === "follow" || path[1] === "user"
      ? normalizeXHandle(url.searchParams.get("screen_name"))
      : null;
  return path.length === 1 ? normalizeXHandle(path[0]) : null;
}

const plain = (value: string) => value.toLowerCase().replace(/[^a-z0-9]/gu, "");

/** Whether a handle looks like the project's: "Bad Teeth Club", BadTeethClubRH. */
function resembles(name: string, handle: string): boolean {
  const [short, long] = [plain(name), plain(handle)].sort(
    (a, b) => a.length - b.length,
  ) as [string, string];
  const enough = Math.max(4, Math.ceil(short.length * 0.6));
  for (let at = 0; at + enough <= short.length; at += 1)
    if (long.includes(short.slice(at, at + enough))) return true;
  return false;
}

function siteLabel(href: string): string {
  const url = new URL(href);
  const host = url.hostname.replace(/^www\./u, "");
  const path = url.pathname.replace(/\/+$/u, "");
  return host.length + path.length <= 30 ? host + path : host;
}

export function raffleProject({
  projectName,
  hostHandle,
  externalUrl,
  followUrls = [],
  partner,
}: {
  projectName: string;
  /** The community's own X account, which is never the project's. */
  hostHandle?: string | null;
  externalUrl?: string | null;
  /** Links from the entry steps. One often leads to the project's X. */
  followUrls?: unknown[];
  partner?: {
    logoUrl: string | null;
    bio: string | null;
    websiteUrl: string | null;
    xUrl: string | null;
  } | null;
}): RaffleProject {
  const host = normalizeXHandle(hostHandle)?.toLowerCase();
  const notHost = (handle: string | null) =>
    handle && handle.toLowerCase() !== host ? handle : null;

  const external = sanitizeHttpUrl(externalUrl);
  const externalHandle = followHandle(external);
  const site =
    external && !externalHandle
      ? external
      : sanitizeHttpUrl(partner?.websiteUrl);
  const x =
    notHost(externalHandle) ??
    notHost(normalizeXHandle(partner?.xUrl)) ??
    followUrls
      .map(followHandle)
      .find((handle) => notHost(handle) && resembles(projectName, handle!)) ??
    null;

  return {
    logoUrl: sanitizeHttpUrl(partner?.logoUrl),
    bio: partner?.bio?.trim() || null,
    links: [
      ...(site
        ? [{ kind: "site" as const, label: siteLabel(site), href: site }]
        : []),
      ...(x
        ? [{ kind: "x" as const, label: `@${x}`, href: xProfileUrl(x) }]
        : []),
    ],
  };
}

/**
 * A write-up as paragraphs. Many open with the project's name on a line of its
 * own, which the page already shows as its title.
 */
export function paragraphs(
  text: string | null | undefined,
  projectName: string,
): string[] {
  const parts = (text ?? "")
    .split(/\r?\n\s*\n/u)
    .map((part) => part.trim())
    .filter(Boolean);
  return parts.length > 1 && plain(parts[0]!) === plain(projectName)
    ? parts.slice(1)
    : parts;
}

/** What a winner gets, from the raffle's title: "GTD spots" is a guarantee. */
export function prizeText(title: string): string {
  const said = title.trim();
  const both = /\bGTD\b/iu.test(said) && /\bFCFS\b/iu.test(said);
  const rest = said.replace(/\b(?:GTD|FCFS|spots?|WL)\b/giu, "").trim();
  if (both || rest) return said;
  const kind = inferRaffleKind(said);
  return kind === "GTD"
    ? "Guaranteed spot"
    : kind === "FCFS"
      ? "FCFS spot"
      : said;
}

export interface RaffleFact {
  label: string;
  /** A number counts up; text just shows. */
  value: string | number;
}

/** The few things worth knowing at a glance. Unknown ones are left out. */
export function raffleFacts(raffle: {
  title: string;
  spots: number;
  /** Null when the team hides it, or when entries are not open. */
  entryCount: number | null;
  /** Chains winners are asked for, or empty when none are. */
  chains: string[];
}): RaffleFact[] {
  const chains = raffle.chains.map((chain) =>
    (WALLET_CHAIN_META[chain as WalletChain]?.label ?? chain).replace(
      / \([^)]*\)$/u,
      "",
    ),
  );
  return [
    { label: "Spots", value: raffle.spots },
    ...(raffle.title.trim()
      ? [{ label: "Prize", value: prizeText(raffle.title) }]
      : []),
    ...(raffle.entryCount === null
      ? []
      : [{ label: "Entered", value: raffle.entryCount }]),
    ...(chains.length
      ? [
          {
            label: "Wallet",
            value:
              chains.length <= 2
                ? chains.join(" or ")
                : `${chains[0]} or ${chains.length - 1} others`,
          },
        ]
      : []),
  ];
}
