import { NextRequest } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  requireOrgAccess: vi.fn(),
  raffles: vi.fn(),
  collaborations: vi.fn(),
  participants: vi.fn(),
  entered: vi.fn(),
  won: vi.fn(),
}));

vi.mock("@/lib/db", () => ({
  prisma: {
    raffle: { findMany: mocks.raffles },
    collaboration: { findMany: mocks.collaborations },
    participant: { findMany: mocks.participants, groupBy: mocks.entered },
    winner: { groupBy: mocks.won },
  },
}));
vi.mock("@/lib/access", () => ({
  AccessError: class AccessError extends Error {},
  requireOrgAccess: mocks.requireOrgAccess,
  guildScope: (guildIds: string[]) => ({ guildId: { in: guildIds } }),
  raffleGuildScope: (guildIds: string[]) => ({
    raffle: { guildId: { in: guildIds } },
  }),
}));

import { GET } from "./route";

const access = {
  org: { id: "org-kos" },
  guildIds: ["guild-1"],
  isOwner: false,
  permissions: ["collab:view", "participant:view"],
};
const load = async (query: string) =>
  (
    await GET(
      new NextRequest(
        `https://kos.test/api/kos/search?q=${encodeURIComponent(query)}`,
      ),
      { params: { org: "kos" } },
    )
  ).json();
const raffle = (id: number) => ({
  id,
  projectName: `Raffle ${id}`,
  startAt: new Date(0),
  endAt: new Date(1),
});

beforeEach(() => {
  vi.clearAllMocks();
  mocks.requireOrgAccess.mockResolvedValue(access);
  for (const query of Object.values(mocks).slice(1))
    query.mockResolvedValue([]);
});

describe("GET /api/[org]/search", () => {
  it("searches only this team’s raffles, partners and entrants", async () => {
    mocks.participants.mockResolvedValue([{ userId: "9", username: "paper" }]);
    mocks.entered.mockResolvedValue([{ userId: "9", _count: { _all: 14 } }]);
    const body = await load("paper");
    expect(body.people).toEqual([
      { userId: "9", username: "paper", entered: 14, won: 0 },
    ]);
    const guilds = { in: ["guild-1"] };
    expect(mocks.raffles.mock.calls[0]![0].where.guildId).toEqual(guilds);
    expect(mocks.collaborations.mock.calls[0]![0].where.organizationId).toBe(
      "org-kos",
    );
    for (const query of [mocks.participants, mocks.entered, mocks.won])
      expect(query.mock.calls[0]![0].where.raffle.guildId).toEqual(guilds);
  });

  it("hides partners and people without permission", async () => {
    mocks.requireOrgAccess.mockResolvedValue({ ...access, permissions: [] });
    await load("paper");
    expect(mocks.raffles).toHaveBeenCalled();
    expect(mocks.collaborations).not.toHaveBeenCalled();
    expect(mocks.participants).not.toHaveBeenCalled();
  });

  it("puts the raffle with that number first", async () => {
    mocks.raffles.mockResolvedValue([raffle(70), raffle(7)]);
    const ids = (await load("#7")).raffles.map((row: { id: number }) => row.id);
    expect(ids).toEqual([7, 70]);
  });

  it("does not search on a single letter", async () => {
    expect(await load("p")).toEqual({ raffles: [], partners: [], people: [] });
    expect(mocks.raffles).not.toHaveBeenCalled();
  });
});
