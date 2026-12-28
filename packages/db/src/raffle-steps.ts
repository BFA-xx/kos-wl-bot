/**
 * "Follow @name", and nothing else that could change what is being followed:
 * "Follow @name on Telegram" is not an X account.
 */
const FOLLOW_ON_X =
  /^[^\p{L}\p{N}_@]*(?:please\s+)?follow\s*:?\s*@([a-z0-9_]{1,15})(?:\s+on\s+(?:x|twitter))?(?::\s+undefined)?[^\p{L}\p{N}_@]*$/iu;

/** The first part of an x.com address when it is a page of X, not an account. */
const X_PAGES = new Set(
  "about compose download explore hashtag home i intent jobs login logout messages notifications privacy search settings share signup tos".split(
    " ",
  ),
);

/** The account an X link opens: its profile, or X's own follow window. */
function xAccountOf(link: string): { name: string; follows: boolean } | null {
  let url: URL;
  try {
    url = new URL(link);
  } catch {
    return null;
  }
  if (!/^(?:www\.|mobile\.)?(?:x|twitter)\.com$/iu.test(url.hostname)) return null;
  const parts = url.pathname.split("/").filter(Boolean);
  const follows = parts[0] === "intent" && /^(?:follow|user)$/u.test(parts[1] ?? "");
  if (!follows && (parts.length !== 1 || X_PAGES.has(parts[0]!.toLowerCase())))
    return null;
  const name = (follows ? url.searchParams.get("screen_name") : parts[0])
    ?.trim()
    .replace(/^@/u, "");
  return name && /^[a-z0-9_]{1,15}$/iu.test(name) ? { name, follows } : null;
}

/** The account named by a follow step that has no saved link. */
function accountInLabel(label: string): string | null {
  const text = label.trim();
  const named = FOLLOW_ON_X.exec(text)?.[1];
  if (named) return named;
  // "Follow https://x.com/name": the link was typed into the step itself.
  const links = text.match(/https?:\/\/\S+/giu) ?? [];
  return links.length === 1 && /\bfollow\b/iu.test(text)
    ? (xAccountOf(links[0])?.name ?? null)
    : null;
}

/**
 * The X account a step asks members to follow, or null when it asks for
 * something else or doesn't say clearly. The saved link wins over the wording,
 * because that is the account members are sent to. A link to a post is never
 * read as a follow: its author may not be who the team means.
 */
export function followStepHandle(
  label: string,
  url?: string | null,
): string | null {
  const saved = url?.trim();
  if (!saved) return accountInLabel(label);
  const account = xAccountOf(saved);
  if (!account) return null;
  return account.follows || /\bfollow\b/iu.test(label) ? account.name : null;
}

/** How a follow step was confirmed, kept with the confirmation. */
export const FOLLOW_CHECKED = "x_follow_checked";
/** X could not answer, so the member's word was taken, as for other steps. */
export const FOLLOW_UNCHECKED = "x_follow_unavailable";

export interface RaffleStepRef {
  key: string;
  sharedKey: string | null;
  followHandle: string | null;
}

/**
 * Whether a member has done a step, going by their saved confirmations.
 *
 * While follows are checked, a follow step only counts once it has been through
 * the check for this raffle. Taking someone's word, here or on an earlier raffle
 * with the same link, is what the check replaces.
 */
export function raffleStepDone(
  step: RaffleStepRef,
  confirmations: readonly { metadata: unknown }[],
  followsChecked: boolean,
): boolean {
  const mustBeChecked = followsChecked && step.followHandle !== null;
  return confirmations.some(({ metadata }) => {
    const saved = (metadata ?? {}) as {
      taskKey?: unknown;
      sharedTaskKey?: unknown;
      method?: unknown;
    };
    if (mustBeChecked)
      return (
        saved.taskKey === step.key &&
        (saved.method === FOLLOW_CHECKED || saved.method === FOLLOW_UNCHECKED)
      );
    return (
      saved.taskKey === step.key ||
      (step.sharedKey !== null && saved.sharedTaskKey === step.sharedKey)
    );
  });
}

/**
 * Where a raffle step leads. Teams often type "Follow @name" and leave the link
 * out, which would let members confirm it without ever opening the account, so
 * the link is worked out from the name. Other steps keep whatever they have.
 *
 * Never use this for a step's stored key. Those are made from the link as it was
 * saved, and changing them would undo what members have already confirmed.
 */
export function raffleStepUrl(
  label: string,
  url?: string | null,
): string | null {
  const saved = url?.trim();
  if (saved) return saved;
  const name = accountInLabel(label);
  return name ? `https://twitter.com/intent/follow?screen_name=${name}` : null;
}
