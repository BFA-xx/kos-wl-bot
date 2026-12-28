import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

const mocks = vi.hoisted(() => ({
  requireUser: vi.fn(),
  fetchMemberGuilds: vi.fn(),
  orgFindMany: vi.fn(),
  orgFindFirst: vi.fn(),
  taskFindMany: vi.fn(),
  raffleFindMany: vi.fn(),
  raffleFindUnique: vi.fn(),
  walletFindMany: vi.fn(),
  completionFindMany: vi.fn(),
  logFindMany: vi.fn(),
  ledgerGroupBy: vi.fn(),
  connectedFindUnique: vi.fn(),
  flagFindUnique: vi.fn(),
}));

vi.mock("@/lib/db", () => ({
  prisma: {
    organization: {
      findMany: mocks.orgFindMany,
      findFirst: mocks.orgFindFirst,
    },
    taskDefinition: { findMany: mocks.taskFindMany },
    raffle: {
      findMany: mocks.raffleFindMany,
      findUnique: mocks.raffleFindUnique,
    },
    walletProfile: { findMany: mocks.walletFindMany },
    taskCompletion: { findMany: mocks.completionFindMany },
    log: { findMany: mocks.logFindMany },
    pointsLedger: { groupBy: mocks.ledgerGroupBy },
    connectedAccount: { findUnique: mocks.connectedFindUnique },
    featureFlag: { findUnique: mocks.flagFindUnique },
  },
}));

vi.mock("@/lib/access", () => ({
  AccessError: class AccessError extends Error {
    constructor(
      public status: number,
      message: string,
    ) {
      super(message);
    }
  },
  requireUser: mocks.requireUser,
}));

vi.mock("@/lib/member-guilds", () => ({
  fetchMemberGuilds: mocks.fetchMemberGuilds,
}));

import { getLegacyRaffleTasks } from "@/lib/legacy-raffle-tasks";
import { GET } from "./route";

const kos = {
  id: "org-kos",
  slug: "kos",
  name: "KOS",
  logoUrl: null,
  guildConnections: [{ guildId: "guild-kos" }],
};
const prx = {
  id: "org-prx",
  slug: "prx",
  name: "PRX",
  logoUrl: null,
  guildConnections: [{ guildId: "guild-prx" }],
};

function hubRequest() {
  return new NextRequest("http://localhost/api/me/tasks");
}

describe("member tasks hub raffle scope", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.requireUser.mockResolvedValue({ id: "user-1", username: "outis" });
    mocks.orgFindMany.mockResolvedValue([kos, prx]);
    mocks.taskFindMany.mockResolvedValue([]);
    mocks.raffleFindMany.mockResolvedValue([]);
    mocks.completionFindMany.mockResolvedValue([]);
    mocks.logFindMany.mockResolvedValue([]);
    mocks.ledgerGroupBy.mockResolvedValue([]);
    mocks.connectedFindUnique.mockResolvedValue(null);
  });

  it("lists raffles from the member's communities plus any they entered", async () => {
    mocks.fetchMemberGuilds.mockResolvedValue({
      ok: true,
      guilds: [{ id: "guild-kos" }, { id: "guild-unrelated" }],
    });

    const res = await GET(hubRequest());
    const body = await res.json();

    expect(res.status).toBe(200);
    expect(body.membershipKnown).toBe(true);
    expect(mocks.raffleFindMany).toHaveBeenCalledTimes(3);
    for (const status of ["LIVE", "ENDED", "UPCOMING"]) {
      expect(mocks.raffleFindMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: {
            guildId: { in: ["guild-kos", "guild-prx"] },
            status,
            OR: [
              { guildId: { in: ["guild-kos"] } },
              { participants: { some: { userId: "user-1" } } },
            ],
          },
        }),
      );
    }
  });

  it("falls back to entered raffles and says so when Discord membership is unknown", async () => {
    mocks.fetchMemberGuilds.mockResolvedValue({ ok: false, guilds: [] });

    const res = await GET(hubRequest());
    const body = await res.json();

    expect(body.membershipKnown).toBe(false);
    expect(mocks.raffleFindMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          status: "LIVE",
          OR: [
            { guildId: { in: [] } },
            { participants: { some: { userId: "user-1" } } },
          ],
        }),
      }),
    );
  });

  it("still lists every community's standalone earning tasks", async () => {
    mocks.fetchMemberGuilds.mockResolvedValue({
      ok: true,
      guilds: [{ id: "guild-kos" }],
    });

    await GET(hubRequest());

    expect(mocks.taskFindMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          organizationId: { in: ["org-kos", "org-prx"] },
        }),
      }),
    );
  });
});

describe("one raffle for a member", () => {
  const winner = { position: 3, wallet: null };
  const drawn = {
    id: 7,
    guildId: "guild-kos",
    projectName: "Low Orbit",
    title: "GTD",
    description: null,
    status: "ENDED",
    startAt: new Date("2026-12-20T00:00:00Z"),
    endAt: new Date("2026-12-22T00:00:00Z"),
    spots: 40,
    entryCount: 1284,
    hideEntries: false,
    holdResults: false,
    resultsPublishedAt: null,
    drawnAt: new Date("2026-12-22T00:00:05Z"),
    collectWallets: true,
    requireWallet: false,
    walletChains: ["ETHEREUM"],
    bannerUrl: null,
    requirements: null,
    participants: [{ enteredAt: new Date("2026-12-21T00:00:00Z") }],
    winners: [winner],
    RaffleTask: [],
  };
  const load = async (raffle: Record<string, unknown> | null) => {
    mocks.raffleFindUnique.mockResolvedValue(raffle);
    const res = await GET(
      new NextRequest("http://localhost/api/me/tasks?raffle=7"),
    );
    return { status: res.status, body: await res.json() };
  };

  beforeEach(() => {
    vi.clearAllMocks();
    mocks.requireUser.mockResolvedValue({ id: "user-1", username: "outis" });
    mocks.orgFindFirst.mockResolvedValue(kos);
    mocks.walletFindMany.mockResolvedValue([]);
    mocks.connectedFindUnique.mockResolvedValue(null);
  });

  it("says what is known about the project, and asks for nothing private", async () => {
    const { body } = await load({
      ...drawn,
      externalUrl: "https://loworbit.art",
      collaborationLink: {
        collaboration: {
          partner: {
            logoUrl: "https://pbs.twimg.com/low.jpg",
            bio: "A slow lap.",
            websiteUrl: null,
            xUrl: "https://x.com/loworbit",
          },
        },
      },
    });
    expect(body.raffle.chains).toEqual(["ETHEREUM"]);
    expect(body.raffle.project).toEqual({
      logoUrl: "https://pbs.twimg.com/low.jpg",
      bio: "A slow lap.",
      links: [
        { kind: "site", label: "loworbit.art", href: "https://loworbit.art/" },
        { kind: "x", label: "@loworbit", href: "https://x.com/loworbit" },
      ],
    });
    const { select } = mocks.raffleFindUnique.mock.calls[0]![0];
    expect(
      Object.keys(
        select.collaborationLink.select.collaboration.select.partner.select,
      ).sort(),
    ).toEqual(["bio", "logoUrl", "websiteUrl", "xUrl"]);
  });

  it("tells a winner their place and that a wallet is missing", async () => {
    const { body } = await load(drawn);
    expect(body.raffle.won).toEqual({
      position: 3,
      needsWallet: true,
      wallet: null,
      chains: ["ETHEREUM"],
    });
  });

  it("uses a saved wallet on a matching chain and masks it", async () => {
    mocks.walletFindMany.mockResolvedValue([
      { chain: "SOLANA", address: "So1anaSo1anaSo1ana" },
      { chain: "ETHEREUM", address: "0x4a1234567890abcdef91c0" },
    ]);
    const { body } = await load(drawn);
    expect(body.raffle.won).toEqual({
      position: 3,
      needsWallet: false,
      wallet: { chain: "ETHEREUM", address: "0x4a…91c0" },
      chains: ["ETHEREUM"],
    });
    expect(JSON.stringify(body)).not.toContain("0x4a1234567890");
  });

  it("does not reveal a win while the team holds the results", async () => {
    const { body } = await load({ ...drawn, holdResults: true });
    expect(body.raffle.won).toBeNull();
    expect(body.raffle.resultsPending).toBe(true);

    const published = await load({
      ...drawn,
      holdResults: true,
      resultsPublishedAt: new Date("2026-12-22T01:00:00Z"),
    });
    expect(published.body.raffle.won.position).toBe(3);
  });

  it("counts a missing wallet only when the raffle asks for one", async () => {
    const live = { ...drawn, status: "LIVE", winners: [], participants: [] };
    const missing = async (over: object) =>
      (await load({ ...live, ...over })).body.raffle.walletMissing;
    expect(await missing({})).toBe(false);
    expect(mocks.walletFindMany).not.toHaveBeenCalled();
    expect(await missing({ requireWallet: true })).toBe(true);
    mocks.walletFindMany.mockResolvedValue([
      { chain: "ETHEREUM", address: "0x4a1234567890abcdef91c0" },
    ]);
    expect(await missing({ requireWallet: true })).toBe(false);
  });

  it("keeps hidden entry counts and drafts private", async () => {
    const count = async (over: object) =>
      (await load({ ...drawn, ...over })).body.raffle.entryCount;
    const open = { status: "LIVE", endAt: new Date(Date.now() + 3_600_000) };
    expect(await count(open)).toBe(1284);
    expect(await count({ ...open, hideEntries: true })).toBeNull();
    expect(await count({})).toBeNull();
    expect((await load({ ...drawn, status: "DRAFT" })).status).toBe(404);
    expect((await load(null)).status).toBe(404);
  });

  describe("with a follow step", () => {
    const follow = {
      requirements: { tasks: [{ label: "Follow @kos", url: "" }] },
      status: "LIVE",
      winners: [],
    };
    const confirmed = async (method: string) => {
      const key = getLegacyRaffleTasks(7, follow.requirements)[0]!.key;
      mocks.logFindMany.mockResolvedValue([
        { action: "SOCIAL_TASK_VERIFY", metadata: { taskKey: key, method } },
      ]);
    };
    const stepOf = async (raffle: Record<string, unknown>) =>
      (await load({ ...drawn, ...raffle })).body.tasks[0];

    beforeEach(() => {
      mocks.flagFindUnique.mockResolvedValue(null);
      vi.stubEnv("X_VERIFY_MODE", "follow_only");
      vi.stubEnv("X_VERIFY_MONTHLY_READ_BUDGET", "100");
      vi.stubEnv("X_CLIENT_ID", "id");
      vi.stubEnv("X_CLIENT_SECRET", "secret");
    });
    afterEach(() => vi.unstubAllEnvs());

    it("isn't done until Mazli has checked it", async () => {
      await confirmed("click_attest");
      expect(await stepOf(follow)).toMatchObject({
        status: "CLICKED",
        checksX: true,
      });
      await confirmed("x_follow_checked");
      expect(await stepOf(follow)).toMatchObject({ status: "VERIFIED" });
    });

    it("keeps what counted on a raffle that is over", async () => {
      await confirmed("click_attest");
      expect(await stepOf({ ...follow, status: "ENDED" })).toMatchObject({
        status: "VERIFIED",
        checksX: false,
      });
    });

    it("takes a member's word while the admin switch is off", async () => {
      mocks.flagFindUnique.mockResolvedValue({ enabled: false });
      await confirmed("click_attest");
      expect(await stepOf(follow)).toMatchObject({
        status: "VERIFIED",
        checksX: false,
      });
    });
  });
});
