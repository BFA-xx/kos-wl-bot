import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  token: vi.fn(),
  guilds: vi.fn(),
  connections: vi.fn(),
  orgs: vi.fn(),
}));

vi.mock("@/lib/db", () => ({
  prisma: { guildConnection: { findMany: mocks.connections } },
}));
vi.mock("@/lib/access", async (original) => ({
  ...(await original<typeof import("@/lib/access")>()),
  requireUser: async () => ({ id: "u1" }),
  getUserOrgs: mocks.orgs,
}));
vi.mock("@/lib/auth", () => ({ getValidAccessToken: mocks.token }));
vi.mock("@/lib/discord-oauth", () => ({
  fetchUserGuildsResult: mocks.guilds,
  canManageGuild: (guild: { manage: boolean }) => guild.manage,
  guildIconUrl: () => null,
  botInviteUrl: () => "https://discord.test/invite",
}));

import { GET } from "./route";

const load = async () => {
  const res = await GET(new Request("https://kos.test"), { params: {} });
  return { status: res.status, body: await res.json() };
};
const guild = (id: string, name: string, owner = false, manage = true) => ({
  id,
  name,
  owner,
  manage,
});

beforeEach(() => {
  vi.resetAllMocks();
  mocks.token.mockResolvedValue("token");
  mocks.connections.mockResolvedValue([]);
  mocks.orgs.mockResolvedValue([]);
});

describe("GET /api/orgs/servers", () => {
  it("lists only servers they run, their own free ones first", async () => {
    mocks.guilds.mockResolvedValue({
      ok: true,
      guilds: [
        guild("1", "Taken", true),
        guild("2", "Helper"),
        guild("3", "Mine", true),
        guild("4", "Just a member", false, false),
      ],
    });
    mocks.connections.mockResolvedValue([
      { guildId: "1", organization: { id: "o1", slug: "taken" } },
    ]);
    const { body } = await load();
    expect(body.servers.map((server: { name: string }) => server.name)).toEqual(
      ["Mine", "Helper", "Taken"],
    );
  });

  it("names the team that has a server only to people on it", async () => {
    mocks.guilds.mockResolvedValue({
      ok: true,
      guilds: [guild("1", "A"), guild("2", "B")],
    });
    mocks.connections.mockResolvedValue([
      { guildId: "1", organization: { id: "o1", slug: "ours" } },
      { guildId: "2", organization: { id: "o2", slug: "theirs" } },
    ]);
    mocks.orgs.mockResolvedValue([{ id: "o1" }]);
    const { body } = await load();
    expect(body.servers).toMatchObject([
      { name: "A", taken: true, slug: "ours" },
      { name: "B", taken: true, slug: null },
    ]);
  });

  it("asks to sign in again, or to wait, instead of showing none", async () => {
    mocks.guilds.mockResolvedValue({ ok: false });
    expect((await load()).status).toBe(502);
    mocks.token.mockResolvedValue(null);
    expect(await load()).toEqual({
      status: 401,
      body: { error: "reconnect_discord" },
    });
  });
});
