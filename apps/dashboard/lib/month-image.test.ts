import { describe, expect, it } from "vitest";
import { monthImageSize } from "./month-image";
import type { CalendarItem } from "./team-calendar";

const december = new Date(2026, 11, 1).getTime();
const item = (
  id: string,
  from: number,
  to: number,
  more: Partial<CalendarItem> = {},
): CalendarItem => ({
  id,
  kind: "raffle",
  name: id,
  detail: "GTD",
  status: "LIVE",
  startAt: new Date(2026, 11, from, 9).toISOString(),
  endAt: new Date(2026, 11, to, 18).toISOString(),
  bannerUrl: null,
  path: `raffles/${id}`,
  ...more,
});

describe("month picture", () => {
  it("has a row for each week, one under the other", () => {
    const { height, weeks } = monthImageSize([item("one", 8, 10)], december);
    expect(weeks).toHaveLength(5);
    weeks.slice(1).forEach((week, index) => {
      expect(week.top).toBe(weeks[index]!.top + weeks[index]!.height);
    });
    expect(height).toBeGreaterThan(weeks[4]!.top + weeks[4]!.height);
  });

  it("carries a raffle over into each week it runs in", () => {
    const { weeks } = monthImageSize([item("long", 10, 16)], december);
    expect(
      weeks.flatMap((week, index) =>
        week.shown.map((bar) => [index, bar.from, bar.to]),
      ),
    ).toEqual([
      [1, 3, 7],
      [2, 0, 3],
    ]);
  });

  it("grows for a busy week, then counts the rest", () => {
    const busy = (count: number) =>
      monthImageSize(
        Array.from({ length: count }, (_, one) => item(`r${one}`, 8, 10)),
        december,
      ).weeks[1]!;
    expect(busy(6).height).toBeGreaterThan(busy(1).height);
    expect(busy(6).shown).toHaveLength(6);
    expect(busy(40).height).toBe(busy(8).height);
    expect(busy(40).shown).toHaveLength(8);
    expect(busy(40).more).toEqual([0, 32, 32, 32, 0, 0, 0]);
  });

  it("leaves out drafts and raids, which only the team may see", () => {
    const { weeks } = monthImageSize(
      [
        item("draft", 8, 9, { status: "DRAFT" }),
        item("raid", 8, 9, { kind: "raid" }),
      ],
      december,
    );
    expect(weeks.every((week) => week.shown.length === 0)).toBe(true);
    expect(weeks.every((week) => week.more.every((more) => !more))).toBe(true);
  });
});
