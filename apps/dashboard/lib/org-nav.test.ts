import { describe, expect, it } from "vitest";
import { ORG_NAV, isOrgNavActive, visibleOrgNav } from "./org-nav";

const pages = (groups: typeof ORG_NAV) =>
  groups.flatMap((group) => group.items.map((item) => item.seg)).sort();

describe("team sidebar", () => {
  it("reaches every team page", () => {
    expect(pages(ORG_NAV)).toEqual(
      [
        "dashboard",
        "raids",
        "campaigns",
        "collabs",
        "raffles",
        "calendar",
        "tasks",
        "participants",
        "points",
        "rewards",
        "wallets",
        "team-wallet-pool",
        "analytics",
        "reports",
        "settings",
        "team",
        "support",
      ].sort(),
    );
  });

  it("hides pages the member may not view, and groups left empty", () => {
    const groups = visibleOrgNav({ isOwner: false, permissions: [] });
    expect(groups.map((group) => group.id)).not.toContain("partners");
    expect(pages(groups)).not.toContain("raids");
    expect(pages(groups)).not.toContain("campaigns");
    expect(
      pages(visibleOrgNav({ isOwner: false, permissions: ["raid:view"] })),
    ).toContain("raids");
    expect(pages(visibleOrgNav({ isOwner: true, permissions: [] }))).toEqual(
      pages(ORG_NAV),
    );
  });

  it("does not mark Team as open on the team wallet pool", () => {
    expect(isOrgNavActive("/kos/team-wallet-pool", "kos", "team")).toBe(false);
    expect(isOrgNavActive("/kos/raffles/12", "kos", "raffles")).toBe(true);
  });
});
