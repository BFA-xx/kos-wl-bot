import { describe, expect, it } from "vitest";
import {
  calendarBars,
  calendarBlocks,
  calendarDays,
  dayKey,
  dayMoments,
  dayRunning,
  dayStart,
  itemNote,
  monthKey,
  monthsAway,
  monthStart,
  monthTitle,
  monthWeeks,
  rangeTitle,
  weeksAway,
  weekStart,
  weekThatFits,
  type CalendarItem,
} from "./team-calendar";

/** A local time in December 2026; the 21st is a Monday. */
const dec = (day: number, hour = 0) => new Date(2026, 11, day, hour).getTime();
const item = (
  id: string,
  starts: number,
  ends: number | null,
  more: Partial<CalendarItem> = {},
): CalendarItem => ({
  id,
  kind: "raffle",
  name: id,
  detail: "GTD",
  status: "LIVE",
  startAt: new Date(starts).toISOString(),
  endAt: ends === null ? null : new Date(ends).toISOString(),
  bannerUrl: null,
  path: `raffles/${id}`,
  ...more,
});
const now = dec(22, 12);
const from = weekStart(now);

describe("team calendar", () => {
  it("starts on Monday and covers two weeks", () => {
    expect(from).toBe(dec(21));
    expect(weekStart(dec(27, 23))).toBe(dec(21));
    expect(calendarDays(from).at(-1)).toBe(new Date(2027, 0, 3).getTime());
    expect(rangeTitle(from, now)).toBe("21 December to 3 January");
    expect(rangeTitle(dayStart(from, 21), now)).toBe(
      "11 January to 24 January 2027",
    );
  });

  it("keeps whole days when the clocks change", () => {
    const days = calendarDays(new Date(2026, 2, 23).getTime());
    expect(days.every((day) => new Date(day).getHours() === 0)).toBe(true);
    expect(new Set(days).size).toBe(14);
  });

  it("places bars, clips them and reuses free rows", () => {
    const bars = calendarBars(
      [
        item("before", dec(18), dec(22, 20)),
        item("midnight", dec(22, 9), dec(24)),
        item("after", dec(24, 9), dec(25, 9)),
        item("open", dec(30), null),
        item("gone", dec(1), dec(20)),
      ],
      from,
    );
    expect(bars.map((bar) => [bar.item.id, bar.from, bar.to, bar.row])).toEqual(
      [
        ["before", 0, 2, 0],
        ["midnight", 1, 3, 1],
        ["after", 3, 5, 0],
        ["open", 9, 14, 0],
      ],
    );
  });

  it("says what happens next", () => {
    expect(itemNote(item("a", dec(21), dec(22, 20)), now)).toBe(
      "Closes today at 20:00",
    );
    expect(
      itemNote(item("a", dec(23, 18), dec(25), { status: "UPCOMING" }), now),
    ).toBe("Opens tomorrow at 18:00");
    expect(
      itemNote(item("a", dec(20), dec(21, 9), { status: "ENDED" }), now),
    ).toBe("Closed 21 Dec at 09:00");
    expect(itemNote(item("a", dec(21), null, { kind: "campaign" }), now)).toBe(
      "No end date",
    );
    expect(
      itemNote(
        item("a", dec(23), dec(25), { kind: "raid", status: "DRAFT" }),
        now,
      ),
    ).toBe("Draft, not published");
  });

  it("lists a day in order and leaves drafts out", () => {
    const day = dayMoments(
      [
        item("late", dec(20), dec(22, 20)),
        item("early", dec(22, 9), dec(25), { kind: "raid" }),
        item("draft", dec(22, 10), dec(25), { status: "DRAFT" }),
        item("other", dec(23), dec(25)),
      ],
      dec(22),
    );
    expect(day.map((moment) => moment.text)).toEqual([
      "early starts",
      "late closes and draws",
    ]);
  });

  it("always has the next step back loaded before it is asked for", () => {
    let last: ReturnType<typeof calendarBlocks> | null = null;
    // Two years back, so every clock change is crossed.
    for (let weeks = 0; weeks > -104; weeks--) {
      const start = dayStart(from, weeks * 7);
      const blocks = calendarBlocks(start);
      expect(blocks[0].to).toBe(blocks[1].from);
      expect(blocks[0].from).toBeLessThanOrEqual(dayStart(start, -14));
      expect(blocks[1].to).toBeGreaterThanOrEqual(dayStart(start, 21));
      // What this step shows was already loaded by the one before.
      if (last) {
        expect(last[0].from).toBeLessThanOrEqual(start);
        expect(last[1].to).toBeGreaterThanOrEqual(dayStart(start, 14));
      }
      for (const block of blocks) {
        expect(new Date(block.from).getDay()).toBe(1);
        expect(new Date(block.from).getHours()).toBe(0);
      }
      last = blocks;
    }
  });

  it("opens a shared address on its own week, and nonsense on this one", () => {
    expect(dayKey(from)).toBe("2026-12-21");
    expect(weeksAway("2026-12-21", now)).toBe(0);
    expect(weeksAway("2026-12-09", now)).toBe(-2);
    expect(weeksAway("2027-01-04", now)).toBe(2);
    expect(weeksAway(dayKey(dayStart(from, -26 * 7)), now)).toBe(-26);
    for (const bad of [null, "", "soon", "2026-12", "0001-01-01"])
      expect(weeksAway(bad, now)).toBe(0);
  });

  it("shows one week when asked to", () => {
    expect(rangeTitle(from, now, 7)).toBe("21 December to 27 December");
    expect(rangeTitle(from, now, 14, "short")).toBe("21 Dec to 3 Jan");
    const bars = calendarBars(
      [item("long", dec(20), null), item("later", dec(29), dec(30))],
      from,
      7,
    );
    expect(bars.map((bar) => [bar.item.id, bar.from, bar.to])).toEqual([
      ["long", 0, 7],
    ]);
  });

  it("lists what stays open all day, soonest to close first", () => {
    const items = [
      item("forever", dec(1), null, { kind: "campaign" }),
      item("through", dec(20), dec(26)),
      item("sooner", dec(20), dec(24)),
      item("closes", dec(20), dec(22, 9)),
      item("opens", dec(22, 9), dec(25)),
      item("draft", dec(20), dec(25), { status: "DRAFT" }),
    ];
    expect(dayRunning(items, dec(22)).map((one) => one.id)).toEqual([
      "sooner",
      "through",
      "forever",
    ]);
  });

  it("shows a month as whole weeks, and only as many as it needs", () => {
    const month = monthStart(now);
    expect(month).toBe(dec(1));
    expect(monthTitle(month)).toBe("December 2026");
    expect(monthTitle(month, "short")).toBe("Dec 2026");
    expect(monthWeeks(month)).toEqual({
      from: new Date(2026, 10, 30).getTime(),
      weeks: 5,
    });
    // Exactly four weeks, and one that spills over six.
    expect(monthWeeks(new Date(2027, 1, 1).getTime()).weeks).toBe(4);
    expect(monthWeeks(new Date(2027, 4, 1).getTime()).weeks).toBe(6);
    // Ten years of months hold their first and last day.
    for (let away = -60; away <= 60; away++) {
      const start = monthStart(now, away);
      const { from: first, weeks } = monthWeeks(start);
      expect(new Date(first).getDay()).toBe(1);
      expect(first).toBeLessThanOrEqual(start);
      expect(dayStart(first, 7)).toBeGreaterThan(start);
      const end = monthStart(start, 1);
      expect(dayStart(first, weeks * 7)).toBeGreaterThanOrEqual(end);
      expect(dayStart(first, (weeks - 1) * 7)).toBeLessThan(end);
    }
  });

  it("always has the months either side loaded", () => {
    for (let away = -30; away <= 30; away++) {
      const month = monthStart(now, away);
      const at = monthWeeks(month);
      const blocks = calendarBlocks(at.from, 5, 5);
      blocks.slice(1).forEach((block, index) => {
        expect(block.from).toBe(blocks[index]!.to);
      });
      const before = monthWeeks(monthStart(month, -1));
      const after = monthWeeks(monthStart(month, 1));
      expect(blocks[0]!.from).toBeLessThanOrEqual(before.from);
      expect(blocks.at(-1)!.to).toBeGreaterThanOrEqual(
        dayStart(after.from, after.weeks * 7),
      );
    }
  });

  it("opens a shared month, and nonsense on this one", () => {
    expect(monthKey(now)).toBe("2026-12");
    expect(monthsAway("2026-12", now)).toBe(0);
    expect(monthsAway("2026-09", now)).toBe(-3);
    expect(monthsAway("2027-02", now)).toBe(2);
    expect(monthsAway(monthKey(monthStart(now, -40)), now)).toBe(-40);
    for (const odd of [null, "", "2026-13", "2026-1", "1200-01", "soon"])
      expect(monthsAway(odd, now)).toBe(0);
  });

  it("counts what a full day has no room for", () => {
    const bars = calendarBars(
      [
        item("long", dec(21), dec(28)),
        item("one", dec(22, 9), dec(22, 20)),
        item("two", dec(22, 10), dec(24)),
        item("late", dec(26), dec(27)),
      ],
      from,
      7,
    );
    const names = (rows: number) =>
      weekThatFits(bars, rows).shown.map((bar) => bar.item.id);
    expect(names(3)).toEqual(["long", "one", "two", "late"]);
    expect(weekThatFits(bars, 3).more).toEqual([0, 0, 0, 0, 0, 0, 0]);
    expect(names(2)).toEqual(["long", "one", "late"]);
    expect(weekThatFits(bars, 2).more).toEqual([0, 1, 1, 0, 0, 0, 0]);
    // No room at all: everything is counted, nothing is lost.
    expect(names(0)).toEqual([]);
    expect(weekThatFits(bars, 0).more).toEqual([1, 3, 2, 1, 1, 2, 1]);
  });

  it("puts what matters first when asked", () => {
    const over = item("over", dec(21), dec(23), { status: "ENDED" });
    const live = item("live", dec(22), dec(24));
    const row = (rank?: (one: CalendarItem) => number) =>
      calendarBars([over, live], from, 7, rank).map((bar) => bar.item.id);
    expect(row()).toEqual(["over", "live"]);
    expect(row((one) => (one.status === "ENDED" ? 1 : 0))).toEqual([
      "live",
      "over",
    ]);
  });
});
