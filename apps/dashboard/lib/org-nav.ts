/** The team sidebar: five groups, each opening on its first page. */
export type OrgNavItem = {
  seg: string;
  label: string;
  /** Hidden unless the member owns the organization or has this permission. */
  permission?: string;
};

export type OrgNavGroup = {
  id: "home" | "raffles" | "community" | "partners" | "settings";
  label: string;
  items: OrgNavItem[];
};

// Billing is intentionally hidden until paid plans launch (page still exists).
export const ORG_NAV: OrgNavGroup[] = [
  {
    id: "home",
    label: "Home",
    items: [
      { seg: "dashboard", label: "Dashboard" },
      { seg: "analytics", label: "Analytics" },
      { seg: "reports", label: "Reports" },
    ],
  },
  {
    id: "raffles",
    label: "Raffles",
    items: [
      { seg: "raffles", label: "All raffles" },
      { seg: "calendar", label: "Calendar" },
      { seg: "tasks", label: "Tasks" },
      { seg: "wallets", label: "Wallets" },
      { seg: "team-wallet-pool", label: "Team wallets" },
    ],
  },
  {
    id: "community",
    label: "Community",
    items: [
      { seg: "participants", label: "Participants" },
      { seg: "points", label: "Points" },
      { seg: "rewards", label: "Rewards" },
      { seg: "raids", label: "Raids", permission: "raid:view" },
      { seg: "campaigns", label: "Campaigns", permission: "campaign:view" },
    ],
  },
  {
    id: "partners",
    label: "Partners",
    items: [{ seg: "collabs", label: "Collab Hub", permission: "collab:view" }],
  },
  {
    id: "settings",
    label: "Settings",
    items: [
      { seg: "settings", label: "General" },
      { seg: "team", label: "Team" },
      { seg: "support", label: "Support" },
    ],
  },
];

export function visibleOrgNav(access: {
  isOwner: boolean;
  permissions: readonly string[];
}): OrgNavGroup[] {
  return ORG_NAV.map((group) => ({
    ...group,
    items: group.items.filter(
      (item) =>
        !item.permission ||
        access.isOwner ||
        access.permissions.includes(item.permission),
    ),
  })).filter((group) => group.items.length > 0);
}

/** Matches whole path segments, so /team-wallet-pool is not also /team. */
export function isOrgNavActive(
  pathname: string,
  slug: string,
  seg: string,
): boolean {
  const href = `/${slug}/${seg}`;
  return pathname === href || pathname.startsWith(`${href}/`);
}
