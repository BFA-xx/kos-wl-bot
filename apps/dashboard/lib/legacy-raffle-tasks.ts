import { createHash } from "crypto";
import { followStepHandle, raffleStepUrl } from "@kos/db/raffle-steps";

export const LEGACY_TASK_CLICK = "SOCIAL_TASK_CLICK";
export const LEGACY_TASK_VERIFY = "SOCIAL_TASK_VERIFY";
export const TASK_DEFINITION_CLICK = "TASK_DEFINITION_CLICK";

export interface LegacyRaffleTask {
  id: string;
  key: string;
  sharedKey: string | null;
  label: string;
  url: string | null;
  /** The X account to follow, when that is what the step asks. */
  followHandle: string | null;
}

/** Hide the missing URL placeholder written by older Discord drafts. */
export function legacyTaskDisplayLabel(label: string, url: string | null): string {
  const trimmed = label.trim();
  return url ? trimmed : trimmed.replace(/:\s+undefined(?=\s|$)/gu, "").trim() || trimmed;
}

/** Legacy raffle social/link tasks are stored in `raffle.requirements.tasks`. */
export function getLegacyRaffleTasks(raffleId: number, requirements: unknown): LegacyRaffleTask[] {
  const req = (requirements ?? {}) as { tasks?: unknown };
  if (!Array.isArray(req.tasks)) return [];

  return req.tasks.flatMap((task, index) => {
    if (!task || typeof task !== "object") return [];
    const t = task as { label?: unknown; url?: unknown };
    if (typeof t.label !== "string" || !t.label.trim()) return [];

    const label = t.label.trim();
    const url = typeof t.url === "string" && t.url.trim() ? t.url.trim() : null;
    const hash = legacyTaskHash(label, url);
    return [
      {
        id: `social-${raffleId}-${index}-${hash}`,
        key: legacyTaskKey(raffleId, index, hash),
        sharedKey: url ? legacyTaskSharedKey(url) : null,
        label: legacyTaskDisplayLabel(label, url),
        url: raffleStepUrl(label, url),
        followHandle: followStepHandle(label, url),
      },
    ];
  });
}

export function parseLegacyTaskId(id: string): { raffleId: number; index: number; hash: string } | null {
  const match = /^social-(\d+)-(\d+)-([a-f0-9]{12})$/.exec(id);
  if (!match) return null;
  return { raffleId: Number(match[1]), index: Number(match[2]), hash: match[3] };
}

export function legacyTaskKey(raffleId: number, index: number, hash: string): string {
  return `legacy:${raffleId}:${index}:${hash}`;
}

export function legacyTaskSharedKey(url: string): string {
  return `legacy-url:${createHash("sha1").update(normalizeTaskUrl(url)).digest("hex").slice(0, 16)}`;
}

function normalizeTaskUrl(url: string): string {
  return url.trim();
}

function legacyTaskHash(label: string, url: string | null): string {
  return createHash("sha1").update(`${label}\n${url ?? ""}`).digest("hex").slice(0, 12);
}
