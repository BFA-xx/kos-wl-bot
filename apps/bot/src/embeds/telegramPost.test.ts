import assert from "node:assert/strict";
import test from "node:test";
import {
  buildTelegramRafflePost,
  buildTelegramReminder,
  buildTelegramResults,
  visibleLength,
  type TelegramRaffle,
} from "./telegramPost.js";

const links = { url: "https://mazli.xyz/r/x-388", tokenId: "token-1" };
const raffle = (over: Partial<TelegramRaffle> = {}): TelegramRaffle => ({
  id: 388,
  projectName: "Bad <Teeth>",
  title: "GTD",
  description: "Down bad.\n\n\n\nFollow @someone & win.",
  spots: 10,
  status: "LIVE",
  startAt: new Date("2026-12-24T08:00:00Z"),
  endAt: new Date("2026-12-25T08:41:00Z"),
  requirements: {
    tasks: [
      { label: "Follow @project" },
      { label: "Like", url: "https://x.com/i?a=1&b=2" },
    ],
  },
  requireWallet: true,
  walletChains: ["ETHEREUM", "SOLANA"],
  eligibleRoles: [],
  ...over,
});

test("a live raffle says what it is, what it asks, and has one way in", () => {
  const { text, buttons } = buildTelegramRafflePost(raffle(), links);
  assert.match(
    text,
    /^<b>Bad &lt;Teeth&gt;<\/b>\nGTD\n\nDown bad\.\n\nFollow @\u2060someone &amp; win\./u,
  );
  assert.match(text, /<b>Ends:<\/b> <tg-time unix="1798188060" format="wdt">/u);
  assert.match(text, /<b>Wallet:<\/b> Ethereum or Solana/u);
  assert.match(text, /screen_name=project">Follow @\u2060project<\/a>/u);
  assert.match(text, /a=1&amp;b=2">Like<\/a>/u);
  assert.match(text, /Raffle #388 · Powered by Mazli/u);
  assert.deepEqual(buttons, [
    [{ text: "Enter raffle", callback_data: "a:token-1", style: "success" }],
    [{ text: "View raffle", url: links.url }],
  ]);
});

test("the name is not said twice", () => {
  const { text } = buildTelegramRafflePost(
    raffle({ projectName: "Club", description: "club\n\nFree mint." }),
    links,
  );
  assert.match(text, /^<b>Club<\/b>\nGTD\n\nFree mint\.\n\n/u);
});

test("only a live raffle can be entered", () => {
  for (const status of ["UPCOMING", "ENDED", "CANCELLED"] as const) {
    const { text, buttons } = buildTelegramRafflePost(
      raffle({ status }),
      links,
    );
    assert.equal(buttons.length, 1, status);
    assert.match(
      text,
      { UPCOMING: /Opens:/u, ENDED: /Closed:/u, CANCELLED: /was cancelled/u }[
        status
      ],
    );
  }
});

test("the longest raffle still fits under a picture", () => {
  const { text } = buildTelegramRafflePost(
    raffle({
      projectName: "Project & ".repeat(40),
      title: "Title <".repeat(40),
      description: "Words & more. ".repeat(300),
      requirements: {
        tasks: Array.from({ length: 12 }, () => ({
          label: "A very long step name ".repeat(5).slice(0, 100),
        })),
      },
      eligibleRoles: Array.from({ length: 30 }, () => ({
        roleName: "A long role name ".repeat(6),
      })),
    }),
    links,
  );
  assert.ok(visibleLength(text) <= 1024, String(visibleLength(text)));
  assert.match(text, /and 6 more/u);
  assert.match(text, /and 25 more/u);
});

test("the reminder keeps the way in on top", () => {
  const { text, buttons } = buildTelegramReminder(raffle(), links);
  assert.equal(text, "<b>10 minutes left</b>\nBad &lt;Teeth&gt; · GTD");
  assert.equal(buttons.length, 2);
  assert.equal(
    buildTelegramReminder(raffle(), { ...links, tokenId: null }).buttons.length,
    1,
  );
});

const results = (
  count: number,
  visibility: "PUBLIC" | "ANONYMOUS" | "ADMIN_ONLY" = "PUBLIC",
  updated = false,
) =>
  buildTelegramResults({
    raffle: raffle(),
    winners: Array.from({ length: count }, (_, index) => ({
      position: index + 1,
      name: `@${"w".repeat(28)}${index}`,
    })),
    visibility,
    updated,
    url: links.url,
  }).text;

test("results list the winners, and always fit in one message", () => {
  assert.match(
    results(2),
    /^<b>Results<\/b>\nBad &lt;Teeth&gt; · GTD\n\n1\. @w+0\n2\. @w+1\n\n/u,
  );
  assert.match(results(1, "PUBLIC", true), /^<b>Updated results<\/b>/u);
  const many = results(400);
  assert.ok(visibleLength(many) <= 4096, String(visibleLength(many)));
  assert.match(many, /\nand \d+ more\n/u);
});

test("private results never name or number anyone", () => {
  assert.match(
    results(3, "ANONYMOUS"),
    /3 winners were drawn\. Names are private\./u,
  );
  for (const kind of ["ANONYMOUS", "ADMIN_ONLY"] as const) {
    assert.ok(!results(3, kind).includes("@w"));
  }
  assert.match(results(0), /No eligible winners/u);
});
