import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  access: vi.fn(),
  token: vi.fn(),
  manageable: vi.fn(),
  connections: vi.fn(),
  guilds: vi.fn(),
}));
vi.mock("@/lib/db", () => ({
  prisma: {
    guildConnection: { findMany: mocks.connections },
    guild: { findMany: mocks.guilds },
  },
}));
vi.mock("@/lib/access", () => ({
  AccessError: class extends Error {
    constructor(
      public status: number,
      message: string,
    ) {
      super(message);
    }
  },
  requireOrgAccess: mocks.access,
}));
vi.mock("@/lib/auth", () => ({ getValidAccessToken: mocks.token }));
vi.mock("@/lib/discord-oauth", () => ({
  fetchManageableGuilds: mocks.manageable,
  guildIconUrl: () => null,
  botInviteUrl: () => "https://discord.com",
}));
import { GET } from "./route";
import { AccessError } from "@/lib/access";

describe("connected servers for raffle creation", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    mocks.access.mockResolvedValue({
      org: { id: "org-a" },
      user: { id: "user-a" },
    });
    mocks.connections.mockResolvedValue([
      { id: "connection-a", guildId: "guild-a" },
    ]);
    mocks.guilds.mockResolvedValue([{ id: "guild-a", name: "Community" }]);
  });
  it("loads only this organization's connections without Discord OAuth or connect permission", async () => {
    const res = await GET(
      new Request("https://example.test/api/alpha/guilds?connectedOnly=true"),
      { params: { org: "alpha" } },
    );
    expect(res.status).toBe(200);
    expect(mocks.access).toHaveBeenCalledWith("alpha", "raffle:create");
    expect(mocks.token).not.toHaveBeenCalled();
    expect(mocks.manageable).not.toHaveBeenCalled();
    expect(mocks.connections).toHaveBeenCalledWith({
      where: { organizationId: "org-a" },
      orderBy: [{ isPrimary: "desc" }, { createdAt: "asc" }],
    });
    expect((await res.json()).connected).toEqual([
      expect.objectContaining({ guildId: "guild-a", name: "Community" }),
    ]);
  });
  it("still requires connect permission for Discord server discovery", async () => {
    mocks.token.mockResolvedValue(null);
    const res = await GET(
      new Request("https://example.test/api/alpha/guilds"),
      { params: { org: "alpha" } },
    );
    expect(mocks.access).toHaveBeenCalledWith("alpha", "guild:connect");
    expect(res.status).toBe(401);
    expect(mocks.connections).not.toHaveBeenCalled();
  });
  it("rejects unauthorized callers before querying connections", async () => {
    mocks.access.mockRejectedValue(
      new AccessError(403, "Missing permission: raffle:create"),
    );
    const res = await GET(
      new Request("https://example.test/api/alpha/guilds?connectedOnly=true"),
      { params: { org: "alpha" } },
    );
    expect(res.status).toBe(403);
    expect(mocks.connections).not.toHaveBeenCalled();
  });
  it("returns an empty list when no server is connected", async () => {
    mocks.connections.mockResolvedValue([]);
    mocks.guilds.mockResolvedValue([]);
    const res = await GET(
      new Request("https://example.test/api/alpha/guilds?connectedOnly=true"),
      { params: { org: "alpha" } },
    );
    expect((await res.json()).connected).toEqual([]);
  });
});
