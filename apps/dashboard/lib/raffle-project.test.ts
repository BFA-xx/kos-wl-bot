import { describe, expect, it } from "vitest";
import {
  followHandle,
  paragraphs,
  prizeText,
  raffleFacts,
  raffleProject,
} from "./raffle-project";

describe("followHandle", () => {
  it("reads profiles and follow links, not posts", () => {
    expect(followHandle("https://x.com/gobzpunk?s=11")).toBe("gobzpunk");
    expect(
      followHandle("https://twitter.com/intent/follow?screen_name=MatheonAI"),
    ).toBe("MatheonAI");
    expect(followHandle("https://x.com/kosinweb3/status/21297")).toBeNull();
    expect(
      followHandle("https://twitter.com/intent/like?tweet_id=21297"),
    ).toBeNull();
    expect(followHandle("https://matheon.ai/")).toBeNull();
    expect(followHandle(undefined)).toBeNull();
  });
});

describe("raffleProject", () => {
  it("finds the website and the X account from the entry steps", () => {
    expect(
      raffleProject({
        projectName: "BTC - Bad Teeth Club",
        hostHandle: "kosinweb3",
        externalUrl: "https://poonks.fun/btc/",
        followUrls: [
          "https://x.com/kosinweb3",
          "https://twitter.com/intent/follow?screen_name=poonksfun",
          "https://twitter.com/intent/follow?screen_name=BadTeethClubRH",
        ],
      }).links,
    ).toEqual([
      {
        kind: "site",
        label: "poonks.fun/btc",
        href: "https://poonks.fun/btc/",
      },
      {
        kind: "x",
        label: "@BadTeethClubRH",
        href: "https://x.com/BadTeethClubRH",
      },
    ]);
  });

  it("shows an X link given as the website as an X account", () => {
    expect(
      raffleProject({
        projectName: "Matheon",
        externalUrl: "https://x.com/MatheonAI?s=11",
      }).links,
    ).toEqual([
      { kind: "x", label: "@MatheonAI", href: "https://x.com/MatheonAI" },
    ]);
  });

  it("never passes off the host or a stranger as the project", () => {
    expect(
      raffleProject({
        projectName: "KOS in web3",
        hostHandle: "@KosInWeb3",
        followUrls: ["https://x.com/kosinweb3", "https://x.com/someoneelse"],
      }).links,
    ).toEqual([]);
  });

  it("uses what the team saved about the project", () => {
    expect(
      raffleProject({
        projectName: "Low Orbit",
        partner: {
          logoUrl: "https://pbs.twimg.com/low.jpg",
          bio: " A slow lap. ",
          websiteUrl: "https://www.loworbit.art",
          xUrl: "https://x.com/loworbit",
        },
      }),
    ).toEqual({
      logoUrl: "https://pbs.twimg.com/low.jpg",
      bio: "A slow lap.",
      links: [
        {
          kind: "site",
          label: "loworbit.art",
          href: "https://www.loworbit.art/",
        },
        { kind: "x", label: "@loworbit", href: "https://x.com/loworbit" },
      ],
    });
  });

  it("drops links that are not web addresses", () => {
    expect(
      raffleProject({
        projectName: "Low Orbit",
        externalUrl: "javascript:alert(1)",
      }).links,
    ).toEqual([]);
  });
});

describe("paragraphs", () => {
  it("splits on blank lines and keeps single line breaks", () => {
    expect(paragraphs("One.\nStill one.\n\n\r\n Two. ", "Nylum")).toEqual([
      "One.\nStill one.",
      "Two.",
    ]);
    expect(paragraphs(null, "Nylum")).toEqual([]);
  });

  it("drops an opening line that only repeats the name", () => {
    expect(paragraphs("Bad Teeth Club\n\nOn-chain.", "Bad Teeth Club")).toEqual(
      ["On-chain."],
    );
    expect(paragraphs("Nylum", "Nylum")).toEqual(["Nylum"]);
  });
});

describe("raffle facts", () => {
  it("says what a winner gets in plain words", () => {
    expect(prizeText("GTD")).toBe("Guaranteed spot");
    expect(prizeText("GTD Spots")).toBe("Guaranteed spot");
    expect(prizeText("FCFS")).toBe("FCFS spot");
    expect(prizeText("GTD/FCFS")).toBe("GTD/FCFS");
    expect(prizeText("Code")).toBe("Code");
    expect(prizeText("Holders GTD")).toBe("Holders GTD");
  });

  it("leaves out what is hidden or not asked for", () => {
    expect(
      raffleFacts({ title: "Code", spots: 10, entryCount: null, chains: [] }),
    ).toEqual([
      { label: "Spots", value: 10 },
      { label: "Prize", value: "Code" },
    ]);
  });

  it("keeps a long list of chains short", () => {
    const wallet = (chains: string[]) =>
      raffleFacts({ title: "", spots: 1, entryCount: 0, chains }).at(-1)?.value;
    expect(wallet(["ROBINHOOD"])).toBe("Robinhood Chain");
    expect(wallet(["ETHEREUM", "BASE"])).toBe("Ethereum or Base");
    expect(wallet(["ETHEREUM", "BASE", "INK"])).toBe("Ethereum or 2 others");
  });
});
