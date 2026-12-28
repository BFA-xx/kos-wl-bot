import { describe, expect, it, vi } from "vitest";
import type { Context } from "grammy";
import type { Gate } from "@/lib/raffle-entry";
import {
  buildRaffleScreen,
  sendRaffleScreenPrivately,
  showRaffleScreen,
  whatIsLeft,
  type TelegramRaffleScreen,
} from "@/lib/telegram/raffle-screen";

const step = (index: number, label: string, ok = false): Gate => ({
  key: `legacy-task-legacy:177:${index}:${index}123456789ab`,
  label,
  ok,
  reason: ok ? undefined : "Open and verify this raffle step.",
  url: "/me/raffles?raffle=177",
  actionUrl: `https://twitter.com/intent/like?tweet_id=${index}&x=1`,
});
const wallet: Gate = {
  key: "wallet",
  label: "Registered Ethereum / Robinhood wallet",
  ok: false,
  reason: "Add a wallet on the Wallets page first.",
  url: "/me/wallets",
};

function screen(
  access: Partial<TelegramRaffleScreen["access"]> = {},
  over: Partial<TelegramRaffleScreen> = {},
  raffle: Partial<TelegramRaffleScreen["raffle"]> = {},
): TelegramRaffleScreen {
  return {
    raffle: {
      id: 177,
      projectName: "Bad <Teeth>",
      title: "GTD",
      status: "LIVE",
      spots: 10,
      entryCount: 40,
      hideEntries: false,
      startAt: new Date(Date.now() - 3_600_000),
      endAt: new Date(Date.now() + 2 * 3_600_000 + 30_000),
      walletChains: ["ETHEREUM", "ROBINHOOD"],
      ...raffle,
    },
    communityName: "KOS",
    access: {
      checks: [],
      alreadyEntered: false,
      canEnter: false,
      block: "requirements",
      actionUrl: null,
      gates: [],
      ...access,
    },
    tokenId: "token-1",
    ...over,
  };
}
const rows = (input: TelegramRaffleScreen) =>
  buildRaffleScreen(input).keyboard.inline_keyboard.map((row) =>
    row.map((button) => button.text),
  );
const buttons = (input: TelegramRaffleScreen) =>
  buildRaffleScreen(input).keyboard.inline_keyboard.flat();

describe("Telegram raffle screen", () => {
  it("puts Verify beside each step that is left and ticks off the rest", () => {
    const input = screen({
      gates: [
        step(0, "Follow @project", true),
        step(1, "Like"),
        step(2, "Retweet"),
      ],
    });
    const { text } = buildRaffleScreen(input);
    expect(rows(input)).toEqual([
      ["2. Like", "Verify"],
      ["3. Retweet", "Verify"],
      ["All raffles", "Open on the web"],
    ]);
    expect(buttons(input)[1]).toMatchObject({
      callback_data: "tv:token-1:1:1123456789ab",
    });
    expect(text).toContain("✓ Follow @\u2060project");
    expect(text).toContain(
      '2. <a href="https://twitter.com/intent/like?tweet_id=1&amp;x=1">Like</a>',
    );
    expect(text).toContain("<b>Bad &lt;Teeth&gt;</b>\nGTD · KOS");
    expect(text).toContain("<b>Entries:</b> 40 · about 25% odds");
    expect(text).toContain("(in 2h 0m)");
    expect(text).toContain("You're in once they're all done.");
  });

  it("asks for a wallet in plain words, with a button for each kind", () => {
    const input = screen({ gates: [step(0, "Like"), wallet] });
    const { text } = buildRaffleScreen(input);
    expect(text).toContain(
      "<b>You also need</b>\n• Add your Ethereum or Robinhood Chain (RH) wallet",
    );
    expect(text).not.toContain("once they're all done");
    expect(rows(input).slice(1, 3)).toEqual([
      ["Add Ethereum wallet"],
      ["Add Robinhood Chain (RH) wallet"],
    ]);
  });

  it("shows Enter once there is nothing left to tap, green when it will work", () => {
    const enter = (input: TelegramRaffleScreen) =>
      buttons(input).find((button) => button.text === "Enter raffle");
    expect(enter(screen({ gates: [step(0, "Like")] }))).toBeUndefined();
    expect(enter(screen({ gates: [wallet] }))).toBeUndefined();
    const role: Gate = { key: "roles", label: "Hold a role: OG", ok: false };
    const blocked = enter(screen({ gates: [step(0, "Like", true), role] }));
    expect(blocked).toBeDefined();
    expect(blocked?.style).toBeUndefined();
    const ready = screen({
      canEnter: true,
      block: null,
      gates: [step(0, "Like", true), step(1, "Retweet", true)],
    });
    expect(enter(ready)).toMatchObject({
      style: "success",
      callback_data: "a:token-1",
    });
    expect(buildRaffleScreen(ready).text).toContain("All 2 steps are done.");
  });

  it("offers Leave, and nothing to enter with, once someone is in", () => {
    const input = screen({ alreadyEntered: true, block: null });
    expect(rows(input)).toEqual([
      ["Leave raffle"],
      ["All raffles", "Open on the web"],
    ]);
    expect(buildRaffleScreen(input).text).toContain("<b>You're in</b>");
  });

  it("says what stops someone before the steps matter", () => {
    const linked = screen({
      block: "not_linked",
      actionUrl: "https://mazli.xyz/me/profile",
      checks: [
        {
          key: "profile",
          label: "Mazli profile linked",
          status: "fail",
          detail: "Connect Telegram from your Mazli profile.",
        },
      ],
    });
    expect(rows(linked)[0]).toEqual(["Connect your profile"]);
    expect(buildRaffleScreen(linked).text).toContain(
      "<b>Before you can enter</b>\nConnect Telegram from your Mazli profile.",
    );
    const waiting = screen({ block: "approval_pending" });
    expect(rows(waiting)[0]).toEqual(["Check my access"]);
    expect(rows(waiting).flat()).not.toContain("Enter raffle");
  });

  it("keeps the count to the team when it is hidden or entries closed", () => {
    for (const raffle of [
      { hideEntries: true },
      { status: "ENDED" as const },
      { endAt: new Date(Date.now() - 1000) },
    ]) {
      const { text } = buildRaffleScreen(screen({}, {}, raffle));
      expect(text).not.toContain("Entries:");
      expect(text).not.toContain("odds");
    }
  });

  it("sends people to the site when the buttons can no longer work here", () => {
    const input = screen({ gates: [step(0, "Like")] }, { tokenId: null });
    expect(rows(input)).toEqual([
      ["1. Like", "Verify on the web"],
      ["Enter on the web"],
      ["All raffles", "Open on the web"],
    ]);
    expect(
      buttons(input).every(
        (b) => !("callback_data" in b) || b.callback_data === "raffles:list",
      ),
    ).toBe(true);
  });

  it("stays inside Telegram's limits with a very long list", () => {
    const gates = Array.from({ length: 40 }, (_, index) =>
      step(0, `${index} ${"long name ".repeat(30)}`),
    );
    const { text, keyboard } = buildRaffleScreen(
      screen({ gates }, { tokenId: "c".repeat(25) }),
    );
    expect(text.replace(/<[^>]*>/gu, "").length).toBeLessThan(4096);
    expect(text).toContain("and 20 more");
    for (const button of keyboard.inline_keyboard.flat()) {
      expect(button.text.length).toBeLessThanOrEqual(64);
      if ("callback_data" in button)
        expect(Buffer.byteLength(button.callback_data)).toBeLessThanOrEqual(64);
    }
  });

  it("sums up what is left for a pop-up", () => {
    const message = null;
    expect(whatIsLeft({ gates: [step(0, "Like")], message })).toBe(
      "1 step left.",
    );
    expect(
      whatIsLeft({
        gates: [step(0, "Like"), step(1, "Retweet"), wallet],
        message,
      }),
    ).toBe("2 steps left. Add a wallet to enter.");
    expect(whatIsLeft({ gates: [], message: "Not open." })).toBe("Not open.");
  });

  it("redraws the pressed message and only writes first from a group", async () => {
    const editMessageText = vi.fn().mockResolvedValue(true);
    const sendMessage = vi.fn().mockResolvedValue({ message_id: 1 });
    const reply = vi.fn();
    const ctx = {
      from: { id: 42 },
      callbackQuery: { message: { chat: { id: 42, type: "private" } } },
      editMessageText,
      reply,
      api: { sendMessage },
    } as unknown as Context;
    await showRaffleScreen(ctx, screen());
    expect(editMessageText).toHaveBeenCalledTimes(1);
    expect(reply).not.toHaveBeenCalled();

    expect(await sendRaffleScreenPrivately(ctx, screen())).toBe(true);
    sendMessage.mockRejectedValue(new Error("Forbidden"));
    expect(await sendRaffleScreenPrivately(ctx, screen())).toBe(false);
  });
});

describe("a follow step that Mazli checks on X", () => {
  const labels = (input: TelegramRaffleScreen) =>
    buildRaffleScreen(input)
      .keyboard.inline_keyboard.flat()
      .map((button) => button.text);

  it("offers to connect X first, and only while that is missing", () => {
    const follow = { ...step(0, "Follow @kos"), needsX: true };
    const input = screen({ gates: [follow] });
    const [first] = buildRaffleScreen(input).keyboard.inline_keyboard[0]!;
    expect(first).toMatchObject({
      text: "Connect X",
      url: expect.stringMatching(/\/me\/raffles\/177\?connect=x$/u),
    });
    expect(buildRaffleScreen(input).text).toContain("connect your X account");
    expect(labels(screen({ gates: [step(0, "Follow @kos")] }))).not.toContain(
      "Connect X",
    );
  });
});
