import { describe, expect, it } from "vitest";
import { ORG_NAV } from "./org-nav";
import { searchItems, type SearchResults } from "./team-search";

const now = new Date(2026, 11, 22, 12).getTime();
const results: SearchResults = {
  raffles: [
    {
      id: 12,
      projectName: "Paper Tigers",
      title: "FCFS",
      status: "LIVE",
      entryCount: 642,
      startAt: new Date(now - 3_600_000).toISOString(),
      endAt: new Date(now + 30 * 3_600_000).toISOString(),
      bannerUrl: null,
    },
  ],
  partners: [{ id: "c1", projectName: "Paper Tigers studio", raffles: 2 }],
  people: [{ userId: "9", username: "paperboat", entered: 14, won: 2 }],
};
const search = (query: string, more = {}) =>
  searchItems({
    query,
    results,
    pages: ORG_NAV,
    canCreate: true,
    canCollab: true,
    now,
    ...more,
  });

describe("team search", () => {
  it("offers a new raffle and every page before anything is typed", () => {
    const items = search("", { results: null });
    expect(items[0]!.path).toBe("raffles/new");
    expect(items).toHaveLength(
      1 + ORG_NAV.flatMap((group) => group.items).length,
    );
  });

  it("lists matches first, then ways to go further", () => {
    expect(search("paper").map((item) => [item.title, item.path])).toEqual([
      ["Paper Tigers", "raffles/12"],
      ["Paper Tigers studio", "collabs/c1"],
      ["paperboat", "participants/9"],
      ["New raffle like Paper Tigers", "raffles/new?from=12"],
      ["Search all raffles for “paper”", "raffles?q=paper"],
      ["Search the Collab Hub for “paper”", "collabs?q=paper"],
    ]);
    expect(search("paper")[0]!.meta).toBe(
      "#12 FCFS. Live, 642 entries, 1d 6h left",
    );
  });

  it("opens a page by its name, as the old search box did", () => {
    const first = (query: string) => search(query)[0]!.path;
    expect(first("raids")).toBe("raids");
    expect(first("Settings")).toBe("settings");
    const none = { results: null };
    for (const [typed, path] of [
      ["home", "dashboard"],
      ["raid", "raids"],
      ["campaign", "campaigns"],
      ["collab", "collabs"],
      ["collaborations", "collabs"],
      ["partners", "collabs"],
      ["participant", "participants"],
      ["reward", "rewards"],
      ["report", "reports"],
    ])
      expect(search(typed!, none)[0]!.path).toBe(path);
  });

  it("leaves out what the member can’t do", () => {
    const paths = search("paper", { canCreate: false, canCollab: false }).map(
      (item) => item.path,
    );
    expect(paths).not.toContain("raffles/new?from=12");
    expect(paths).not.toContain("collabs?q=paper");
  });

  it("keeps odd characters out of the address", () => {
    expect(search("a&b=c", { results: null }).at(-2)!.path).toBe(
      "raffles?q=a%26b%3Dc",
    );
  });
});
