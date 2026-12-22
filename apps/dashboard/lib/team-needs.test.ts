import { describe, expect, it } from "vitest";
import {
  needText,
  needsHeading,
  postFailureReason,
  walletGaps,
} from "./team-needs";

const raffle = { id: 7, projectName: "Night Kiosk", bannerUrl: null };
const now = new Date(2026, 11, 22, 12, 0).getTime();

describe("team needs", () => {
  it("counts a saved wallet only on a chain the raffle accepts", () => {
    const winners = ["a", "b", "c"].map((userId) => ({ userId, wallet: null }));
    const base = { ...raffle, walletChains: ["ETHEREUM"], winners };
    const saved = [
      { userId: "a", chain: "ETHEREUM" },
      { userId: "b", chain: "SOLANA" },
    ];
    expect(walletGaps([base], saved)).toEqual([
      { kind: "wallets", raffle, count: 2, total: 3 },
    ]);
    const done = [{ userId: "a", wallet: { chain: "ETHEREUM" } }];
    expect(walletGaps([{ ...base, winners: done }], [])).toEqual([]);
  });

  it("writes one plain line for each kind", () => {
    expect(
      needText({ kind: "wallets", raffle, count: 4, total: 20 }, now),
    ).toEqual({
      title: "4 Night Kiosk winners have no wallet",
      meta: "16 of 20 are ready to send to the project",
      action: "See winners",
      path: "raffles/7",
    });
    expect(
      needText({ kind: "wallets", raffle, count: 1, total: 1 }, now).title,
    ).toBe("1 Night Kiosk winner has no wallet");
    const at = new Date(2026, 11, 23, 18, 0).toISOString();
    expect(needText({ kind: "banner", raffle, count: 1, at }, now)).toEqual({
      title: "Night Kiosk has no banner yet",
      meta: "Opens tomorrow at 18:00",
      action: "Add banner",
      path: "raffles/7?edit=1",
    });
    expect(needText({ kind: "task-proofs", count: 1 }, now).title).toBe(
      "1 task proof to check",
    );
  });

  it("only repeats a posting error that says something", () => {
    const line = "Dashboard raffle could not be posted: ";
    expect(
      postFailureReason(`${line}I'm missing **Embed Links** in <#123456>.`),
    ).toBe("The bot is missing Embed Links in the raffle channel.");
    expect(postFailureReason(`${line}unknown`)).toBeNull();
    expect(postFailureReason(`${line}internal error`)).toBeNull();
  });

  it("counts in the heading", () => {
    expect([0, 1, 3].map(needsHeading)).toEqual([
      "Nothing needs you right now",
      "1 thing needs you",
      "3 things need you",
    ]);
  });
});
