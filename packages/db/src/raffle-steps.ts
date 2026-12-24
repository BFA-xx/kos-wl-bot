/**
 * "Follow @name", and nothing else that could change what is being followed:
 * "Follow @name on Telegram" is not an X account.
 */
const FOLLOW_ON_X =
  /^[^\p{L}\p{N}_@]*(?:please\s+)?follow\s+@([a-z0-9_]{1,15})(?:\s+on\s+(?:x|twitter))?(?::\s+undefined)?[^\p{L}\p{N}_@]*$/iu;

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
  const name = FOLLOW_ON_X.exec(label.trim())?.[1];
  return name ? `https://twitter.com/intent/follow?screen_name=${name}` : null;
}
