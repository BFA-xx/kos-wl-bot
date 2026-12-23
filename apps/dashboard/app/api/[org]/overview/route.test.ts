import { NextRequest } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  requireOrgAccess: vi.fn(),
  raffles: vi.fn(),
}));

vi.mock("@/lib/db", () => {
  const count = vi.fn().mockResolvedValue(0);
  const empty = vi.fn().mockResolvedValue([]);
  return {
    prisma: {
      raffle: { count, findMany: mocks.raffles },
      participant: { count, findMany: empty },
      winner: { count, findMany: empty },
    },
  };
});
vi.mock("@/lib/access", () => ({
  AccessError: class AccessError extends Error {},
  requireOrgAccess: mocks.requireOrgAccess,
}));

import { GET } from "./route";

const load = async () => {
  const response = await GET(
    new NextRequest("https://kos.test/api/kos/overview?range=7d"),
    { params: { org: "kos" } },
  );
  return response.json();
};
const ended = {
  id: 4,
  projectName: "Low Orbit",
  title: "GTD",
  status: "ENDED",
  spots: 5,
  entryCount: 40,
  startAt: new Date("2026-12-18T09:00:00Z"),
  endAt: new Date("2026-12-25T09:00:00Z"),
  endedAt: new Date("2026-12-20T12:00:00Z"),
  bannerUrl: null,
  holdResults: false,
  resultsPublishedAt: null,
  _count: { winners: 5 },
};

beforeEach(() => {
  vi.clearAllMocks();
  mocks.requireOrgAccess.mockResolvedValue({ guildIds: ["guild-1"] });
});

describe("GET /api/[org]/overview", () => {
  it("adds the team's own last finished raffles", async () => {
    mocks.raffles.mockImplementation(async ({ where }) =>
      where.status === "ENDED" ? [ended] : [],
    );
    const { live, recent } = await load();
    expect(live).toEqual([]);
    expect(recent).toEqual([
      {
        id: 4,
        projectName: "Low Orbit",
        title: "GTD",
        status: "ENDED",
        spots: 5,
        entryCount: 40,
        startAt: "2026-12-18T09:00:00.000Z",
        // Closed early by hand, so that is when it ended.
        endAt: "2026-12-20T12:00:00.000Z",
        bannerUrl: null,
        winners: 5,
        held: false,
      },
    ]);
    const asked = mocks.raffles.mock.calls
      .map(([query]) => query)
      .find((query) => query.where.status === "ENDED");
    expect(asked.where.guildId).toEqual({ in: ["guild-1"] });
    expect(asked.take).toBe(4);
  });

  it("says when the results are still held back", async () => {
    const held = { ...ended, holdResults: true };
    const out = { ...held, resultsPublishedAt: new Date() };
    mocks.raffles.mockImplementation(async ({ where }) =>
      where.status === "ENDED" ? [held, out] : [],
    );
    const { recent } = await load();
    expect(recent.map((raffle: { held: boolean }) => raffle.held)).toEqual([
      true,
      false,
    ]);
  });
});
