import { describe, expect, it } from "vitest";
import {
  calendarBars,
  calendarDays,
  dayMoments,
  dayStart,
  itemNote,
  rangeTitle,
  weekStart,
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
});
