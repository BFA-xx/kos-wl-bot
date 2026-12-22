export function fmtDate(d: Date | string | null): string {
  if (!d) return "—";
  const date = typeof d === "string" ? new Date(d) : d;
  return date.toLocaleString(undefined, {
    year: "numeric",
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export type StatusTone = "ok" | "warn" | "bad" | "next" | "quiet";

/** The colour of a status dot. */
export function statusTone(status: string): StatusTone {
  switch (status) {
    case "LIVE":
    case "ACTIVE":
    case "SENT":
    case "VALID":
    case "AVAILABLE":
    case "FULFILLED":
    case "VERIFIED":
    case "COMPLETED":
    case "APPROVED":
      return "ok";
    case "UPCOMING":
    case "SCHEDULED":
    case "DUPLICATE":
      return "next";
    case "FAILED":
    case "INVALID":
    case "REJECTED":
    case "PAST_DUE":
      return "bad";
    case "PENDING":
    case "DRAFT":
    case "RESERVED":
    case "PAUSED":
      return "warn";
    default:
      return "quiet";
  }
}

/** "IN_REVIEW" as people write it: "In review". */
export function statusWord(status: string): string {
  const words = status.replaceAll("_", " ").toLowerCase();
  return words.charAt(0).toUpperCase() + words.slice(1);
}

/** "3 entries", "1 entry". Pass the plural when it isn't just an s. */
export function plural(count: number, one: string, many = `${one}s`): string {
  return `${count.toLocaleString("en-US")} ${count === 1 ? one : many}`;
}

/** "+30" or "−25". */
export function signed(value: number): string {
  const size = Math.abs(value).toLocaleString("en-US");
  return value < 0 ? `−${size}` : `+${size}`;
}

/** "just now", "12m ago", "5h ago", "3d ago", then the date. */
export function ago(value: string | Date, now: number): string {
  const date = new Date(value);
  const minutes = Math.floor((now - date.getTime()) / 60_000);
  if (minutes < 1) return "just now";
  if (minutes < 60) return `${minutes}m ago`;
  if (minutes < 1440) return `${Math.floor(minutes / 60)}h ago`;
  if (minutes < 10_080) return `${Math.floor(minutes / 1440)}d ago`;
  return date.toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    ...(date.getFullYear() === new Date(now).getFullYear()
      ? {}
      : { year: "numeric" }),
  });
}

export function shortId(id: number): string {
  return `#${id}`;
}
