import { describe, expect, it } from "vitest";
import {
  deckRaffles,
  clockLeft,
  dayAndTime,
  homeRows,
  maskAddress,
  memberWinWhere,
  pickFeatured,
  raffleStage,
  shortTimeLeft,
  spotsText,
  stageText,
  winnerText,
  type MemberRaffle,
  type MemberTask,
} from "./member-raffles";

const NOW = Date.parse("2026-12-22T12:00:00Z");
const inHours = (hours: number) =>
  new Date(NOW + hours * 3_600_000).toISOString();

const task = (over: Partial<MemberTask> = {}): MemberTask => ({
  id: "t",
  type: "X_FOLLOW",
  typeLabel: "Follow",
  title: "Follow",
  description: null,
  required: true,
  points: 0,
  actionUrl: null,
  status: "NOT_STARTED",
  ...over,
});
const raffle = (
  id: number,
  over: Partial<MemberRaffle> = {},
): MemberRaffle => ({
  id,
  org: null,
  projectName: `Raffle ${id}`,
  title: "GTD",
  description: null,
  status: "LIVE",
  startAt: inHours(-24),
  endAt: inHours(24),
  spots: 40,
  entryCount: 10,
  bannerUrl: null,
  drawn: false,
  won: null,
  entered: false,
  tasks: [],
  ...over,
});
const ended = (id: number, over: Partial<MemberRaffle> = {}) =>
  raffle(id, {
    status: "ENDED",
    endAt: inHours(-5),
    drawn: true,
    entered: true,
    ...over,
  });
const win = {
  position: 3,
  needsWallet: false,
  wallet: null,
  chains: ["ETHEREUM"],
};

describe("where a member stands in a raffle", () => {
  it("counts only required steps that are not verified", () => {
    const tasks = [
      task({ status: "VERIFIED" }),
      task({ status: "NEEDS_REVIEW" }),
      task({ required: false }),
    ];
    expect(raffleStage(raffle(1, { tasks }))).toBe("steps");
    expect(stageText(raffle(1, { tasks }))).toBe("1 step left");
    expect(raffleStage(raffle(1, { tasks: [tasks[0]!] }))).toBe("open");
    expect(stageText(raffle(1, { tasks, walletMissing: true }))).toBe(
      "2 steps left",
    );
    expect(raffleStage(raffle(1, { tasks, entered: true }))).toBe("entered");
  });

  it("separates drawing, review and the result", () => {
    expect(raffleStage(ended(1, { drawn: false }))).toBe("drawing");
    expect(raffleStage(ended(1))).toBe("not-picked");
    expect(raffleStage(ended(1, { entered: false }))).toBe("ended");
    expect(raffleStage(ended(1, { won: win }))).toBe("won");
    expect(raffleStage(ended(1, { won: { ...win, needsWallet: true } }))).toBe(
      "won-needs-wallet",
    );
  });

  it("never shows a win while results are held", () => {
    const held = ended(1, { resultsPending: true, won: win });
    expect(raffleStage(held)).toBe("review");
    expect(stageText(held)).toBe("Entered, results in review");
    expect(memberWinWhere("u").raffle).toEqual({
      OR: [{ holdResults: false }, { resultsPublishedAt: { not: null } }],
    });
  });
});

describe("the home screen", () => {
  it("leads with the raffle closing soonest that can still be entered", () => {
    const list = [
      raffle(1, { entered: true, endAt: inHours(1) }),
      raffle(2, { endAt: inHours(30) }),
      raffle(3, { endAt: inHours(2), tasks: [task()] }),
      ended(4, { won: { ...win, needsWallet: true } }),
    ];
    expect(pickFeatured(list)?.id).toBe(3);
    expect(pickFeatured([list[0]!, list[3]!])?.id).toBe(4);
    expect(pickFeatured([ended(5)])).toBeNull();
  });

  it("puts an unclaimed win first and drops old results", () => {
    const list = [
      ended(1),
      ended(2, { endAt: inHours(-24 * 20) }),
      ended(3, {
        endAt: inHours(-24 * 20),
        won: { ...win, needsWallet: true },
      }),
      ended(4, { entered: false, resultsPending: true }),
      raffle(5, { status: "UPCOMING", startAt: inHours(5) }),
      raffle(6, { entered: true }),
      raffle(7),
      raffle(8),
    ];
    expect(homeRows(list, 8, NOW).map((row) => row.id)).toEqual([
      3, 7, 6, 5, 1,
    ]);
    expect(homeRows(list, 8, NOW, 2)).toHaveLength(2);
  });
});

describe("the home screen's cards", () => {
  it("starts with the featured raffle and leaves out what is over", () => {
    const list = [
      ended(1),
      raffle(2, { status: "UPCOMING", startAt: inHours(5) }),
      raffle(3, { entered: true }),
      raffle(4, { endAt: inHours(9) }),
      raffle(5, { endAt: inHours(3) }),
    ];
    const ids = (limit?: number) =>
      deckRaffles(list, list[3]!, limit).map((item) => item.id);
    expect(ids()).toEqual([4, 5, 3, 2]);
    expect(ids(2)).toEqual([4, 5]);
  });
});

describe("labels", () => {
  it("names the kind of spot from the title", () => {
    expect(spotsText({ title: "GTD", spots: 40 })).toBe("40 guaranteed spots");
    expect(spotsText({ title: "FCFS round", spots: 1 })).toBe("1 FCFS spot");
    expect(spotsText({ title: "Holders", spots: 1200 })).toBe("1,200 spots");
    expect(winnerText(win, 40)).toBe("Winner 3 of 40");
    expect(winnerText({ ...win, position: 41 }, 40)).toBe("Winner 41");
  });

  it("formats time left", () => {
    expect(shortTimeLeft(inHours(30), NOW)).toBe("1d 6h");
    expect(shortTimeLeft(inHours(48), NOW)).toBe("2d");
    expect(shortTimeLeft(inHours(2.25), NOW)).toBe("2h 15m");
    expect(shortTimeLeft(inHours(0.001), NOW)).toBe("1m");
    expect(shortTimeLeft(inHours(-1), NOW)).toBe("Closing");
    expect(clockLeft(inHours(2.5), NOW)).toBe("02:30:00");
    expect(clockLeft(inHours(30.5), NOW)).toBe("1d 06h 30m");
    expect(clockLeft(inHours(-1), NOW)).toBe("00:00:00");
  });

  it("names nearby days", () => {
    const local = new Date(2026, 11, 22, 9).getTime();
    const day = (offset: number) =>
      new Date(2026, 11, 22 + offset, 18).toISOString();
    expect(dayAndTime(day(0), local)).toBe("Today, 18:00");
    expect(dayAndTime(day(1), local)).toBe("Tomorrow, 18:00");
    expect(dayAndTime(day(3), local)).toBe("Fri, 18:00");
    expect(dayAndTime(day(9), local)).toBe("31 Dec, 18:00");
  });

  it("shortens a wallet address", () => {
    expect(maskAddress("0x4a1234567890abcdef91c0")).toBe("0x4a…91c0");
    expect(maskAddress("short")).toBe("short");
  });
});
