import { describe, expect, it } from "vitest";
import { telegramEnteredText, telegramEntries } from "./format";

describe("entry counts on Telegram", () => {
  it("says how many have entered", () => {
    expect(telegramEntries(1)).toBe("1 entry");
    expect(telegramEnteredText({ hideEntries: false }, 26)).toBe(
      "This raffle now has 26 entries.",
    );
  });

  it("keeps the number out when the team hides it", () => {
    expect(telegramEnteredText({ hideEntries: true }, 26)).not.toMatch(/\d/u);
  });
});
