import { NextRequest } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  requireOrgAccess: vi.fn(),
  raffles: vi.fn(),
  raids: vi.fn(),
  campaigns: vi.fn(),
}));

vi.mock("@/lib/db", () => ({
  prisma: {
    raffle: { findMany: mocks.raffles },
    raid: { findMany: mocks.raids },
    campaign: { findMany: mocks.campaigns },
  },
}));
vi.mock("@/lib/access", () => ({
  AccessError: class AccessError extends Error {},
  requireOrgAccess: mocks.requireOrgAccess,
  guildScope: (guildIds: string[]) => ({ guildId: { in: guildIds } }),
}));

import { GET } from "./route";

const from = "2026-12-21T00:00:00.000Z";
const to = "2027-01-04T00:00:00.000Z";
const load = async (query = `from=${from}&to=${to}`) => {
  const response = await GET(
    new NextRequest(`https://kos.test/api/kos/calendar?${query}`),
    { params: { org: "kos" } },
  );
  return { status: response.status, body: await response.json() };
};
const access = {
  org: { id: "org-kos" },
  guildIds: ["guild-1"],
  isOwner: false,
  permissions: ["raid:view", "campaign:view"],
};
const raffle = {
  id: 4,
  projectName: "Low Orbit",
  title: "GTD",
  status: "ENDED",
  startAt: new Date("2026-12-20T09:00:00Z"),
  endAt: new Date("2026-12-25T09:00:00Z"),
  endedAt: null as Date | null,
  bannerUrl: null,
};

beforeEach(() => {
  vi.clearAllMocks();
  mocks.requireOrgAccess.mockResolvedValue(access);
  mocks.raffles.mockResolvedValue([]);
  mocks.raids.mockResolvedValue([]);
  mocks.campaigns.mockResolvedValue([]);
});

describe("GET /api/[org]/calendar", () => {
  it("stays inside the team and the dates asked for", async () => {
    expect((await load()).body).toEqual({ items: [] });
    expect(mocks.raffles.mock.calls[0]![0].where).toEqual({
      guildId: { in: ["guild-1"] },
      status: { not: "CANCELLED" },
      startAt: { lt: new Date(to) },
      endAt: { gt: new Date(from) },
    });
    for (const query of [mocks.raids, mocks.campaigns])
      expect(query.mock.calls[0]![0].where.organizationId).toBe("org-kos");
  });

  it("leaves out raids and campaigns the member may not see", async () => {
    mocks.requireOrgAccess.mockResolvedValue({ ...access, permissions: [] });
    await load();
    expect(mocks.raids).not.toHaveBeenCalled();
    expect(mocks.campaigns).not.toHaveBeenCalled();
  });

  it("ends a raffle on the day it really ended", async () => {
    mocks.raffles.mockResolvedValue([
      { ...raffle, endedAt: new Date("2026-12-22T09:00:00Z") },
      { ...raffle, id: 5, endedAt: new Date("2026-12-20T10:00:00Z") },
    ]);
    const { items } = (await load()).body;
    expect(items).toHaveLength(1);
    expect(items[0]).toMatchObject({
      id: "raffle-4",
      endAt: "2026-12-22T09:00:00.000Z",
      path: "raffles/4",
    });
  });

  it("refuses missing, reversed or very long ranges", async () => {
    for (const query of [
      "",
      `from=${to}&to=${from}`,
      `from=${from}&to=2028-01-01T00:00:00Z`,
    ])
      expect((await load(query)).status).toBe(400);
    expect(mocks.raffles).not.toHaveBeenCalled();
  });
});
