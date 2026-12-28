import { AccessError } from "./access";
import { sanitizeHttpUrl } from "./raffle-input";

/** A picture's address as it is saved: a web address, or null for none. */
export function pictureAddress(value: unknown): string | null {
  if (!value || !String(value).trim()) return null;
  const address = sanitizeHttpUrl(value);
  if (!address)
    throw new AccessError(
      400,
      "A picture link must start with http:// or https://.",
    );
  return address;
}
