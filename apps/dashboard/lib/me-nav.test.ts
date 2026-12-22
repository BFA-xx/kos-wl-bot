import { describe, expect, it } from "vitest";
import { ME_NAV, activeMeTab, isMePageActive, isRaffleScreen } from "./me-nav";

describe("member navigation", () => {
  it("still links every member page", () => {
    const hrefs = ME_NAV.flatMap((tab) => tab.pages.map((page) => page.href));
    expect(hrefs.sort()).toEqual([
      "/me",
      "/me/campaigns",
      "/me/communities",
      "/me/history",
      "/me/points",
      "/me/profile",
      "/me/raffles",
      "/me/rewards",
      "/me/wallets",
    ]);
  });

  it("marks one tab for each page, and Home only for itself", () => {
    expect(activeMeTab("/me")?.id).toBe("home");
    expect(activeMeTab("/me/raffles/42")?.id).toBe("raffles");
    expect(activeMeTab("/me/history")?.id).toBe("raffles");
    expect(activeMeTab("/me/rewards")?.id).toBe("earn");
    expect(activeMeTab("/me/tasks")?.id).toBe("earn");
    expect(activeMeTab("/me/wallets")?.id).toBe("profile");
    expect(isMePageActive("/me/raffles", "/me")).toBe(false);
  });

  it("recognises a single raffle", () => {
    expect(isRaffleScreen("/me/raffles/42")).toBe(true);
    expect(isRaffleScreen("/me/raffles")).toBe(false);
  });
});
