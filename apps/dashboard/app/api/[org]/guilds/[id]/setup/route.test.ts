import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  requireOrgAccess: vi.fn(),
  logAudit: vi.fn(),
  fetchGuildInside: vi.fn(),
  createReadOnlyChannel: vi.fn(),
  guildFindUnique: vi.fn(),
  guildUpdate: vi.fn(),
  raffleFindMany: vi.fn(),
}));

vi.mock("@/lib/db", () => ({
  prisma: {
    guild: { findUnique: mocks.guildFindUnique, update: mocks.guildUpdate },
    raffle: { findMany: mocks.raffleFindMany },
  },
}));
vi.mock("@/lib/access", async (original) => ({
  ...(await original<typeof import("@/lib/access")>()),
  requireOrgAccess: mocks.requireOrgAccess,
  logAudit: mocks.logAudit,
}));
vi.mock("@/lib/discord-oauth", () => ({
  fetchGuildInside: mocks.fetchGuildInside,
  createReadOnlyChannel: mocks.createReadOnlyChannel,
  botInviteUrl: (id: string) => `https://discord.test/invite/${id}`,
}));

import { GET, PATCH, POST } from "./route";

const VIEW_SEND = String((1n << 10n) | (1n << 11n) | (1n << 14n) | (1n << 16n));
const MAKE = String(BigInt(VIEW_SEND) | (1n << 4n) | (1n << 28n));
const role = (
  id: string,
  name: string,
  permissions = "0",
  managed = false,
) => ({
  id,
  name,
  permissions,
  position: 1,
  managed,
});
const inside = (botPermissions = VIEW_SEND) => ({
  botId: "bot",
  botRoleIds: ["r-bot"],
  roles: [
    role("g1", "@everyone", VIEW_SEND),
    role("r-bot", "KOS", botPermissions, true),
    role("r-mod", "Moderator"),
    role("r-admin", "Admin", "8"),
  ],
  channels: [
    { id: "c-general", name: "general", type: 0, position: 0 },
    { id: "c-raffles", name: "wl-raffles", type: 0, position: 1 },
    {
      id: "c-locked",
      name: "locked",
      type: 0,
      position: 2,
      permission_overwrites: [
        { id: "g1", type: 0, allow: "0", deny: String(1n << 10n) },
      ],
    },
  ],
});
const saved = {
  name: "PRX",
  iconUrl: null,
  managerRoleIds: [],
  defaultRaffleChannelId: null,
  defaultAnnounceChannelId: null,
  defaultRaidChannelId: null,
};
const ctx = { params: { org: "prx", id: "g1" } };
const request = (body?: object) =>
  new Request("https://kos.test/api/prx/guilds/g1/setup", {
    method: body ? "PATCH" : "GET",
    ...(body ? { body: JSON.stringify(body) } : {}),
  });

beforeEach(() => {
  vi.resetAllMocks();
  mocks.requireOrgAccess.mockResolvedValue({
    org: { id: "o1" },
    user: { id: "u1" },
    guildIds: ["g1"],
  });
  mocks.fetchGuildInside.mockResolvedValue(inside());
  mocks.guildFindUnique.mockResolvedValue(saved);
  mocks.raffleFindMany.mockResolvedValue([]);
  mocks.guildUpdate.mockResolvedValue({});
});

describe("reading a server for the setup", () => {
  it("guesses the channel and the team role, and says where KOS can't post", async () => {
    const body = await (await GET(request(), ctx)).json();
    expect(body.raffleChannelId).toBe("c-raffles");
    expect(body.managerRoleIds).toEqual(["r-mod"]);
    // Admins can run raffles anyway, and bots and everyone aren't a choice.
    expect(body.roles).toEqual([{ id: "r-mod", name: "Moderator" }]);
    const locked = body.channels.find(
      (channel: { id: string }) => channel.id === "c-locked",
    );
    expect(locked.missing).toContain("View Channel");
    expect(body.canMakeChannels).toBe(false);
  });

  it("prefers the channel the team has been using", async () => {
    mocks.raffleFindMany.mockResolvedValue([
      { channelId: "c-general" },
      { channelId: "c-general" },
      { channelId: "c-raffles" },
    ]);
    const body = await (await GET(request(), ctx)).json();
    expect(body.raffleChannelId).toBe("c-general");
    expect(body.hasRaffles).toBe(true);
  });

  it("keeps what was saved before", async () => {
    mocks.guildFindUnique.mockResolvedValue({
      ...saved,
      defaultRaffleChannelId: "c-locked",
    });
    const body = await (await GET(request(), ctx)).json();
    expect(body.raffleChannelId).toBe("c-locked");
  });

  it("refuses a server of another team", async () => {
    const res = await GET(request(), { params: { org: "prx", id: "g2" } });
    expect(res.status).toBe(403);
    expect(mocks.fetchGuildInside).not.toHaveBeenCalled();
  });

  it("says so when Discord can't be read", async () => {
    mocks.fetchGuildInside.mockResolvedValue(null);
    expect((await GET(request(), ctx)).status).toBe(502);
  });
});

describe("making channels", () => {
  it("asks for the permission first", async () => {
    const res = await POST(request(), ctx);
    expect(res.status).toBe(409);
    expect((await res.json()).allowUrl).toContain("/invite/g1");
    expect(mocks.createReadOnlyChannel).not.toHaveBeenCalled();
  });

  it("makes the ones that are missing and reuses the rest", async () => {
    const server = inside(MAKE);
    server.channels.push({
      id: "c-winners",
      name: "winners",
      type: 0,
      position: 3,
    });
    mocks.fetchGuildInside.mockResolvedValue(server);
    mocks.createReadOnlyChannel.mockResolvedValue({
      id: "c-new",
      name: "raffles",
    });
    const res = await POST(request(), ctx);
    expect(await res.json()).toEqual({
      raffleChannelId: "c-new",
      winnersChannelId: "c-winners",
    });
    expect(mocks.createReadOnlyChannel).toHaveBeenCalledTimes(1);
  });
});

describe("saving the choices", () => {
  it("changes only what was sent", async () => {
    const res = await PATCH(
      request({
        raffleChannelId: "c-raffles",
        winnersChannelId: "",
        raidChannelId: "",
      }),
      ctx,
    );
    expect(res.status).toBe(200);
    expect(mocks.guildUpdate).toHaveBeenCalledWith({
      where: { id: "g1" },
      data: {
        defaultRaffleChannelId: "c-raffles",
        defaultAnnounceChannelId: null,
      },
    });
  });

  it("saves the roles that may run raffles", async () => {
    await PATCH(request({ managerRoleIds: ["r-mod", "r-mod"] }), ctx);
    expect(mocks.guildUpdate.mock.calls[0]![0].data).toEqual({
      managerRoleIds: { set: ["r-mod"] },
    });
  });

  it.each([
    [{ raffleChannelId: "elsewhere" }],
    [{ managerRoleIds: ["g1"] }],
    [{ managerRoleIds: ["r-bot"] }],
    [{}],
  ])("refuses %j", async (body) => {
    expect((await PATCH(request(body), ctx)).status).toBe(400);
    expect(mocks.guildUpdate).not.toHaveBeenCalled();
  });
});
