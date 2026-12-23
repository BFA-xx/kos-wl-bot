import { NextRequest } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  requireUser: vi.fn(),
  org: vi.fn(),
  raffles: vi.fn(),
}));

vi.mock("@/lib/db", () => ({
  prisma: {
    organization: { findUnique: mocks.org },
    raffle: { findMany: mocks.raffles },
  },
}));
vi.mock("@/lib/access", () => {
  class AccessError extends Error {
    constructor(
      public status: number,
      message: string,
    ) {
      super(message);
    }
  }
  return { AccessError, requireUser: mocks.requireUser };
});

import { AccessError } from "@/lib/access";
import { GET } from "./route";

const from = "2026-12-21T00:00:00.000Z";
const to = "2027-01-04T00:00:00.000Z";
const load = async (query = `from=${from}&to=${to}`) => {
  const response = await GET(
    new NextRequest(`https://kos.test/api/me/calendar/kos?${query}`),
    { params: { slug: "kos" } },
  );
  return { status: response.status, body: await response.json() };
};

beforeEach(() => {
  vi.clearAllMocks();
  mocks.requireUser.mockResolvedValue({ id: "member" });
  mocks.org.mockResolvedValue({
    slug: "kos",
    suspendedAt: null,
    guildConnections: [{ guildId: "guild-1" }],
  });
  mocks.raffles.mockResolvedValue([]);
});

describe("GET /api/me/calendar/[slug]", () => {
  it("asks for that community's public raffles only", async () => {
    expect((await load()).body).toEqual({ items: [] });
    expect(mocks.raffles.mock.calls[0]![0].where).toEqual({
      guildId: { in: ["guild-1"] },
      status: { in: ["UPCOMING", "LIVE", "ENDED"] },
      startAt: { lt: new Date(to) },
      endAt: { gt: new Date(from) },
    });
  });

  it("links to the public raffle page and gives away no counts", async () => {
    mocks.raffles.mockResolvedValue([
      {
        id: 4,
        projectName: "Low Orbit",
        title: "GTD",
        status: "LIVE",
        startAt: new Date("2026-12-20T09:00:00Z"),
        endAt: new Date("2026-12-25T09:00:00Z"),
        endedAt: null,
        bannerUrl: null,
      },
    ]);
    const { items } = (await load()).body;
    expect(items[0].path).toBe("r/kos-x-low-orbit-4");
    expect(Object.keys(items[0]).sort()).toEqual([
      "bannerUrl",
      "detail",
      "endAt",
      "id",
      "kind",
      "name",
      "path",
      "startAt",
      "status",
    ]);
  });

  it("is closed to people who aren't signed in", async () => {
    mocks.requireUser.mockRejectedValue(
      new (AccessError as unknown as new (s: number, m: string) => Error)(
        401,
        "Sign in first.",
      ),
    );
    expect((await load()).status).toBe(401);
    expect(mocks.raffles).not.toHaveBeenCalled();
  });

  it("has nothing for a missing or suspended community, or bad dates", async () => {
    mocks.org.mockResolvedValueOnce(null);
    expect((await load()).status).toBe(404);
    mocks.org.mockResolvedValueOnce({
      slug: "kos",
      suspendedAt: new Date(),
      guildConnections: [],
    });
    expect((await load()).status).toBe(404);
    expect((await load("from=x&to=y")).status).toBe(400);
    expect(mocks.raffles).not.toHaveBeenCalled();
  });
});
