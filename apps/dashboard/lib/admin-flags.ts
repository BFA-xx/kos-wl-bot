import { FOLLOW_CHECKS_FLAG, xVerifyConfigured } from "@kos/db";

export interface AdminFlag {
  key: string;
  enabled: boolean;
  description: string | null;
}

/**
 * The flags to list for a super admin: the saved ones, and the switches the
 * code already has that nobody has used yet, shown the way they work now.
 */
export function withKnownFlags(saved: AdminFlag[]): AdminFlag[] {
  const known: AdminFlag[] = [
    {
      key: FOLLOW_CHECKS_FLAG,
      enabled: xVerifyConfigured(),
      description: "Check follows on X before members can enter",
    },
  ];
  const byKey = new Map(saved.map((flag) => [flag.key, flag]));
  for (const flag of known) {
    const own = byKey.get(flag.key);
    byKey.set(flag.key, own ? { ...own, description: flag.description } : flag);
  }
  return [...byKey.values()].sort((a, b) => a.key.localeCompare(b.key));
}
