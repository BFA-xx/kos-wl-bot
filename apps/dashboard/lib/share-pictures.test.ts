import { describe, expect, it } from "vitest";
import {
  calendarImageSize,
  pictureNotes,
  shareableItems,
} from "./calendar-image";
import { fitText, wrapText } from "./share-image";
import { datesBack, labelledBars, statsText } from "./stats-image";
import type { CalendarItem } from "./team-calendar";

const now = new Date(2026, 11, 22, 12).getTime();
const at = (day: number, hour: number) =>
  new Date(2026, 11, day, hour).toISOString();
const item = (more: Partial<CalendarItem>): CalendarItem => ({
  id: "raffle-1",
  kind: "raffle",
  name: "Low Orbit",
  detail: "GTD",
  status: "LIVE",
  startAt: at(20, 9),
  endAt: at(25, 18),
  bannerUrl: null,
  path: "raffles/1",
  ...more,
});

describe("shared pictures", () => {
  it("keeps drafts, raids and campaigns inside the team", () => {
    const shown = shareableItems([
      item({ id: "a" }),
      item({ id: "b", status: "DRAFT" }),
      item({ id: "c", kind: "raid" }),
      item({ id: "d", kind: "campaign" }),
      item({ id: "e", status: "ENDED" }),
    ]);
    expect(shown.map((one) => one.id)).toEqual(["a", "e"]);
  });

  it("writes dates that stay true when the picture is seen later", () => {
    expect(pictureNotes(item({}), now)).toEqual([
      "Closes 25 Dec, 18:00",
      "Closes 25 Dec",
    ]);
    expect(pictureNotes(item({ startAt: at(23, 9) }), now)[0]).toBe(
      "Opens 23 Dec, 09:00",
    );
    expect(
      pictureNotes(item({ status: "ENDED", endAt: at(22, 9) }), now)[0],
    ).toBe("Closed 22 Dec, 09:00");
    expect(pictureNotes(item({ endAt: null }), now)).toEqual([]);
    expect(datesBack(7, now)).toBe("15 Dec to 22 Dec");
  });

  it("grows only when the rows would get too thin to read", () => {
    expect(calendarImageSize(0).height).toBe(900);
    expect(calendarImageSize(6).height).toBe(900);
    const busy = calendarImageSize(14);
    expect(busy.row).toBe(72);
    expect(busy.height).toBeGreaterThan(900);
  });

  it("cuts text that is too long, by whole letters", () => {
    const measure = (text: string) => [...text].length * 10;
    expect(fitText(measure, "Low Orbit", 90)).toBe("Low Orbit");
    expect(fitText(measure, "Low Orbit", 50)).toBe("Low…");
    expect(fitText(measure, "🌊🌊🌊🌊", 30)).toBe("🌊🌊…");
    expect(fitText(measure, "Low Orbit", 5)).toBe("");
    expect(wrapText(measure, "Salt Flats Expedition Club", 100, 3)).toEqual([
      "Salt Flats",
      "Expedition",
      "Club",
    ]);
    expect(wrapText(measure, "Salt Flats Expedition Club", 100, 2)).toEqual([
      "Salt Flats",
      "Expeditio…",
    ]);
  });

  it("numbers every bar when there are few, else the tallest and last", () => {
    expect(labelledBars([1, 0, 3])).toEqual([true, true, true]);
    const many = labelledBars([1, 2, 9, 4, 0, 1, 2, 3, 4, 5]);
    expect(many.flatMap((shown, index) => (shown ? [index] : []))).toEqual([
      2, 9,
    ]);
    expect(labelledBars(Array(12).fill(0)).includes(true)).toBe(false);
  });

  it("puts the numbers into words", () => {
    expect(
      statsText({
        name: "KOS",
        span: "last 7 days",
        entries: 1187,
        figures: [{ label: "Winners", value: 53 }],
        bars: [],
        top: [{ name: "Low Orbit", entries: 40 }],
      }),
    ).toBe(
      "KOS raffles, last 7 days\nEntries: 1,187\nWinners: 53\nMost entered so far: Low Orbit (40)",
    );
  });
});
