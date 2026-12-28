import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  updateOrg: vi.fn(),
  createRaffle: vi.fn(),
  updateRaffle: vi.fn(),
  savePicture: vi.fn(),
}));

vi.mock("@/lib/db", () => ({
  prisma: {
    organization: { update: mocks.updateOrg },
    guild: { findUnique: async () => null },
    raffle: {
      findFirst: async () => ({ id: 60, status: "LIVE", requirements: null }),
      create: mocks.createRaffle,
    },
    $transaction: (edit: (tx: object) => unknown) =>
      edit({ raffle: { update: mocks.updateRaffle } }),
  },
}));
vi.mock("@/lib/access", async (original) => ({
  ...(await original<typeof import("@/lib/access")>()),
  requireOrgAccess: async () => ({
    org: { id: "o1", slug: "kos" },
    user: { id: "u1", username: "host" },
    guildIds: ["g1"],
  }),
  logAudit: vi.fn(),
}));
vi.mock("@/lib/bot-nudge", () => ({ nudgeBot: vi.fn() }));
vi.mock("@/lib/uploads", async (original) => ({
  ...(await original<typeof import("@/lib/uploads")>()),
  uploadsReady: () => true,
  savePicture: mocks.savePicture,
}));

import { PATCH as editTeam } from "./route";
import { PATCH as editRaffle } from "./raffles/[id]/route";
import { POST as createRaffle } from "./raffles/route";
import { POST as upload } from "./upload/route";

const params = { org: "kos", id: "60" };
const json = (body: object) =>
  new Request("https://kos.test", {
    method: "POST",
    body: JSON.stringify(body),
  });
const newRaffle = {
  guildId: "g1",
  channelId: "123456789",
  projectName: "NUTSY",
  title: "FCFS",
  spots: 5,
  endAt: "2999-01-01T00:00:00Z",
};

beforeEach(() => {
  vi.resetAllMocks();
  mocks.updateOrg.mockResolvedValue({});
  mocks.createRaffle.mockResolvedValue({ id: 61 });
  mocks.updateRaffle.mockResolvedValue({ id: 60 });
});

describe.each([
  [
    "a team's logo",
    "logoUrl",
    (body: object) => editTeam(json(body), { params }),
    mocks.updateOrg,
  ],
  [
    "a team's banner",
    "bannerUrl",
    (body: object) => editTeam(json(body), { params }),
    mocks.updateOrg,
  ],
  [
    "a new raffle's banner",
    "bannerUrl",
    (body: object) => createRaffle(json({ ...newRaffle, ...body }), { params }),
    mocks.createRaffle,
  ],
  [
    "a raffle's banner",
    "bannerUrl",
    (body: object) => editRaffle(json(body), { params }),
    mocks.updateRaffle,
  ],
] as const)("%s", (_what, field, save, write) => {
  it.each([
    ["https://example.com/a.png", "https://example.com/a.png"],
    ["", null],
  ])("is saved as %j", async (value, saved) => {
    expect((await save({ [field]: value })).status).toBe(200);
    expect(write.mock.calls[0]![0].data).toMatchObject({ [field]: saved });
  });

  it("is refused when it isn't a web address", async () => {
    const response = await save({ [field]: "file:///a.png" });
    expect(response.status).toBe(400);
    expect((await response.json()).error).toContain("https://");
    expect(write).not.toHaveBeenCalled();
  });
});

describe("an uploaded picture", () => {
  const send = (data: string) => {
    const body = new FormData();
    const picture = Buffer.from(data, "latin1");
    body.append("file", new File([picture], "a.png", { type: "image/png" }));
    return upload(new Request("https://kos.test", { method: "POST", body }), {
      params,
    });
  };

  it("is stored when it really is one", async () => {
    mocks.savePicture.mockResolvedValue("https://kos.test/uploads/a.png");
    const response = await send("\x89PNG\r\n\x1a\n");
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({
      url: "https://kos.test/uploads/a.png",
    });
  });

  it("is refused when it only says it is one", async () => {
    const response = await send("<html></html>");
    expect(response.status).toBe(400);
    expect((await response.json()).error).toContain("Use a PNG");
    expect(mocks.savePicture).not.toHaveBeenCalled();
  });
});
