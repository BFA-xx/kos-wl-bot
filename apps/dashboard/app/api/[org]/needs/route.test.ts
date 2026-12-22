import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  requireOrgAccess: vi.fn(),
  guildCount: vi.fn(),
  logFindMany: vi.fn(),
  raffleFindMany: vi.fn(),
  walletFindMany: vi.fn(),
  taskCount: vi.fn(),
  raidCount: vi.fn(),
  rewardCount: vi.fn(),
}));

vi.mock("@/lib/db", () => ({
  prisma: {
    guild: { count: mocks.guildCount },
    log: { findMany: mocks.logFindMany },
    raffle: { findMany: mocks.raffleFindMany },
    walletProfile: { findMany: mocks.walletFindMany },
    taskCompletion: { count: mocks.taskCount },
    raidSubmission: { count: mocks.raidCount },
    rewardRedemption: { count: mocks.rewardCount },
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
  requireOrgAccess: mocks.requireOrgAccess,
  guildScope: (guildIds: string[]) => ({ guildId: { in: guildIds } }),
}));

import { AccessError } from "@/lib/access";
import { GET } from "./route";

const access = {
  org: { id: "org-kos" },
  guildIds: ["guild-1"],
  isOwner: true,
  permissions: [] as string[],
};
const load = async () => {
  const response = await GET(new Request("https://kos.test"), {
    params: { org: "kos" },
  });
  return { status: response.status, body: await response.json() };
};

beforeEach(() => {
  vi.clearAllMocks();
  mocks.requireOrgAccess.mockResolvedValue(access);
  mocks.guildCount.mockResolvedValue(0);
  mocks.logFindMany.mockResolvedValue([]);
  mocks.raffleFindMany.mockResolvedValue([]);
  mocks.walletFindMany.mockResolvedValue([]);
  mocks.taskCount.mockResolvedValue(0);
  mocks.raidCount.mockResolvedValue(0);
  mocks.rewardCount.mockResolvedValue(0);
});

describe("GET /api/[org]/needs", () => {
  it("lists a failed post once, newest reason first", async () => {
    const raffle = { id: 9, projectName: "Low Orbit", bannerUrl: null };
    mocks.logFindMany.mockResolvedValue([
      {
        raffle,
        message: "Dashboard raffle could not be posted: Missing Access",
      },
      { raffle, message: "Dashboard raffle could not be posted: unknown" },
    ]);
    mocks.taskCount.mockResolvedValue(6);
    expect((await load()).body.needs).toEqual([
      { kind: "post-failed", raffle, count: 1, reason: "Missing Access" },
      { kind: "task-proofs", count: 6 },
    ]);
  });

  it("looks only inside the team's own servers", async () => {
    await load();
    for (const [query] of [
      ...mocks.raffleFindMany.mock.calls,
      ...mocks.logFindMany.mock.calls,
    ])
      expect(query.where.guildId).toEqual({ in: ["guild-1"] });
    for (const [query] of mocks.taskCount.mock.calls)
      expect(query.where.task).toEqual({ organizationId: "org-kos" });
    expect(mocks.raidCount.mock.calls[0]![0].where.raid.organizationId).toBe(
      "org-kos",
    );
    expect(mocks.rewardCount.mock.calls[0]![0].where.organizationId).toBe(
      "org-kos",
    );
  });

  it("asks for nothing a member may not act on", async () => {
    mocks.requireOrgAccess.mockResolvedValue({ ...access, isOwner: false });
    expect((await load()).body).toEqual({ needs: [] });
    for (const query of Object.values(mocks).slice(1))
      expect(query).not.toHaveBeenCalled();
  });

  it("does not chase wallets while results are held", async () => {
    await load();
    const wallets = mocks.raffleFindMany.mock.calls
      .map(([query]) => query.where)
      .find((where) => where.collectWallets);
    expect(wallets.OR).toEqual([
      { holdResults: false },
      { resultsPublishedAt: { not: null } },
    ]);
  });

  it("passes access errors through", async () => {
    mocks.requireOrgAccess.mockRejectedValue(new AccessError(403, "No access"));
    expect(await load()).toEqual({ status: 403, body: { error: "No access" } });
  });

  it("asks for a server before anything else when there is none", async () => {
    mocks.requireOrgAccess.mockResolvedValue({ ...access, guildIds: [] });
    mocks.rewardCount.mockResolvedValue(2);
    expect((await load()).body.needs).toEqual([
      { kind: "server", count: 1 },
      { kind: "rewards", count: 2 },
    ]);
  });

  it("asks for a raffle channel last, and only when no server has one", async () => {
    mocks.requireOrgAccess.mockResolvedValue({
      ...access,
      guildIds: ["guild-1", "guild-2"],
    });
    mocks.rewardCount.mockResolvedValue(2);
    mocks.guildCount.mockResolvedValue(2);
    expect((await load()).body.needs).toEqual([
      { kind: "rewards", count: 2 },
      { kind: "channels", count: 2 },
    ]);
    mocks.guildCount.mockResolvedValue(1);
    expect((await load()).body.needs).toEqual([{ kind: "rewards", count: 2 }]);
  });

  it("leaves the setup out for people who can't do it", async () => {
    mocks.requireOrgAccess.mockResolvedValue({
      ...access,
      isOwner: false,
      guildIds: [],
    });
    expect((await load()).body.needs).toEqual([]);
    expect(mocks.guildCount).not.toHaveBeenCalled();
  });
});
