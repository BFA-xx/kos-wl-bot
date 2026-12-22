import { describe, expect, it } from "vitest";
import { ago, plural, signed, statusTone, statusWord } from "./format";

describe("format", () => {
  it("counts things in words", () => {
    expect(plural(1, "entry", "entries")).toBe("1 entry");
    expect(plural(0, "raffle")).toBe("0 raffles");
    expect(plural(1204, "raffle")).toBe("1,204 raffles");
  });

  it("signs a change, with a real minus", () => {
    expect(signed(1500)).toBe("+1,500");
    expect(signed(-25)).toBe("−25");
  });

  it("writes a status the way people do", () => {
    expect(statusWord("IN_REVIEW")).toBe("In review");
    expect(statusTone("REJECTED")).toBe("bad");
    expect(statusTone("something new")).toBe("quiet");
  });

  it("says how long ago, then the date", () => {
    const now = Date.parse("2026-12-22T12:00:00Z");
    const before = (minutes: number) => new Date(now - minutes * 60_000);
    expect(ago(before(0), now)).toBe("just now");
    expect(ago(before(12), now)).toBe("12m ago");
    expect(ago(before(60 * 5), now)).toBe("5h ago");
    expect(ago(before(1440 * 3), now)).toBe("3d ago");
    expect(ago("2026-12-01T12:00:00Z", now)).toBe("1 Dec");
    expect(ago("2025-12-01T12:00:00Z", now)).toBe("1 Dec 2025");
  });
});
