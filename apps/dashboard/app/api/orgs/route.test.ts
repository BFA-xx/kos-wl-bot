import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  requireUser: vi.fn(),
  token: vi.fn(),
  manageable: vi.fn(),
  botIn: vi.fn(),
  create: vi.fn(),
  slugAvailable: vi.fn(),
  findConnection: vi.fn(),
  countConnections: vi.fn(),
  createConnection: vi.fn(),
  upsertGuild: vi.fn(),
  deleteOrg: vi.fn(),
}));

vi.mock("@/lib/db", () => ({
  prisma: {
    guild: { upsert: mocks.upsertGuild },
    guildConnection: {
      findUnique: mocks.findConnection,
      count: mocks.countConnections,
      create: mocks.createConnection,
    },
    organization: { delete: mocks.deleteOrg },
  },
}));
vi.mock("@/lib/access", async (original) => ({
  ...(await original<typeof import("@/lib/access")>()),
  requireUser: mocks.requireUser,
  logAudit: vi.fn(),
}));
vi.mock("@/lib/auth", () => ({ getValidAccessToken: mocks.token }));
vi.mock("@/lib/orgs", async (original) => ({
  ...(await original<typeof import("@/lib/orgs")>()),
  createOrganizationWithDefaults: mocks.create,
  slugAvailable: mocks.slugAvailable,
}));
vi.mock("@/lib/discord-oauth", () => ({
  fetchManageableGuilds: mocks.manageable,
  botIsInGuild: mocks.botIn,
  hasBotToken: () => true,
  guildIconUrl: () => "https://cdn.test/icon.png?size=64",
  botInviteUrl: (id: string) => `https://discord.test/invite/${id}`,
}));

import { POST } from "./route";

const create = async (body: object) => {
  const res = await POST(
    new Request("https://kos.test/api/orgs", {
      method: "POST",
      body: JSON.stringify(body),
    }),
  );
  return { status: res.status, body: await res.json() };
};
const withServer = { name: "PRX", slug: "prx", guildId: "g1" };

beforeEach(() => {
  vi.resetAllMocks();
  mocks.requireUser.mockResolvedValue({ id: "u1" });
  mocks.token.mockResolvedValue("token");
  mocks.manageable.mockResolvedValue([{ id: "g1", name: "PRX" }]);
  mocks.botIn.mockResolvedValue(true);
  mocks.slugAvailable.mockResolvedValue(true);
  mocks.findConnection.mockResolvedValue(null);
  mocks.countConnections.mockResolvedValue(0);
  mocks.create.mockResolvedValue({ id: "o1", slug: "prx" });
});

describe("POST /api/orgs with a server", () => {
  it("creates the community with the server's picture and connects it", async () => {
    expect(await create(withServer)).toEqual({
      status: 200,
      body: { slug: "prx", id: "o1" },
    });
    expect(mocks.create.mock.calls[0]![0]).toMatchObject({
      name: "PRX",
      slug: "prx",
      ownerId: "u1",
      logoUrl: "https://cdn.test/icon.png?size=256",
    });
    expect(mocks.createConnection.mock.calls[0]![0].data).toMatchObject({
      organizationId: "o1",
      guildId: "g1",
      isPrimary: true,
    });
  });

  it.each([
    ["the bot isn't in it", () => mocks.botIn.mockResolvedValue(false), 409],
    ["it isn't theirs", () => mocks.manageable.mockResolvedValue([]), 403],
    ["Discord signed them out", () => mocks.token.mockResolvedValue(null), 401],
    [
      "another team has it",
      () => mocks.findConnection.mockResolvedValue({ organizationId: "o9" }),
      409,
    ],
  ])("creates nothing when %s", async (_why, arrange, status) => {
    arrange();
    expect((await create(withServer)).status).toBe(status);
    expect(mocks.create).not.toHaveBeenCalled();
  });

  it("sends the link to add the bot when it is missing", async () => {
    mocks.botIn.mockResolvedValue(false);
    expect((await create(withServer)).body).toEqual({
      error: "bot_not_in_server",
      inviteUrl: "https://discord.test/invite/g1",
    });
  });

  it("takes the community back when connecting fails at the last moment", async () => {
    mocks.createConnection.mockRejectedValue(new Error("taken"));
    vi.spyOn(console, "error").mockImplementation(() => {});
    expect((await create(withServer)).status).toBe(500);
    expect(mocks.deleteOrg).toHaveBeenCalledWith({ where: { id: "o1" } });
  });
});

describe("POST /api/orgs with a logo", () => {
  it("keeps a web address", async () => {
    const logoUrl = "https://example.com/logo.png";
    expect((await create({ ...withServer, logoUrl })).status).toBe(200);
    expect(mocks.create.mock.calls[0]![0]).toMatchObject({ logoUrl });
  });

  it("creates nothing for any other address", async () => {
    const answer = await create({ ...withServer, logoUrl: "file:///a.png" });
    expect(answer.status).toBe(400);
    expect(answer.body.error).toContain("https://");
    expect(mocks.create).not.toHaveBeenCalled();
  });
});

describe("POST /api/orgs without a server", () => {
  it("still works", async () => {
    expect((await create({ name: "Quiet Room" })).status).toBe(200);
    expect(mocks.manageable).not.toHaveBeenCalled();
    expect(mocks.createConnection).not.toHaveBeenCalled();
  });

  it.each([
    [{ name: "" }, 400],
    [{ name: "🌊" }, 400],
    [{ name: "x", slug: "onboarding" }, 400],
  ])("refuses %j", async (body, status) => {
    expect((await create(body)).status).toBe(status);
    expect(mocks.create).not.toHaveBeenCalled();
  });
});
