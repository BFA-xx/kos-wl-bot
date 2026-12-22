/** Member navigation: four tabs, each opening on its first page. */
export type MeTabId = "home" | "raffles" | "earn" | "profile";

export type MeTab = {
  id: MeTabId;
  label: string;
  pages: { href: string; label: string }[];
};

export const ME_NAV: MeTab[] = [
  { id: "home", label: "Home", pages: [{ href: "/me", label: "Home" }] },
  {
    id: "raffles",
    label: "Raffles",
    pages: [
      { href: "/me/raffles", label: "Raffles" },
      { href: "/me/communities", label: "Communities" },
      { href: "/me/history", label: "History" },
    ],
  },
  {
    id: "earn",
    label: "Earn",
    pages: [
      { href: "/me/points", label: "Points" },
      { href: "/me/rewards", label: "Rewards" },
      { href: "/me/campaigns", label: "Campaigns" },
    ],
  },
  {
    id: "profile",
    label: "Profile",
    pages: [
      { href: "/me/profile", label: "Profile" },
      { href: "/me/wallets", label: "Wallets" },
    ],
  },
];

/** /me is a prefix of every member page, so it only matches itself. */
export function isMePageActive(pathname: string, href: string): boolean {
  if (href === "/me") return pathname === "/me";
  return pathname === href || pathname.startsWith(`${href}/`);
}

export function activeMeTab(pathname: string): MeTab | undefined {
  // The tasks page is reached from Points and has no link of its own.
  if (isMePageActive(pathname, "/me/tasks"))
    return ME_NAV.find((tab) => tab.id === "earn");
  return ME_NAV.find((tab) =>
    tab.pages.some((page) => isMePageActive(pathname, page.href)),
  );
}

/** One raffle fills the phone screen, so the tab bar steps aside for it. */
export function isRaffleScreen(pathname: string): boolean {
  return /^\/me\/raffles\/\d+\/?$/u.test(pathname);
}
