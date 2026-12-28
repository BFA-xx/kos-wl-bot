import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  findMany: vi.fn(),
  create: vi.fn(),
  checkFollowStep: vi.fn(),
  followChecksOn: vi.fn(),
}));

vi.mock("@/lib/db", () => ({
  prisma: { log: { findMany: mocks.findMany, create: mocks.create } },
}));
vi.mock("@kos/db", async () => ({
  ...(await vi.importActual<object>("@kos/db/raffle-steps")),
  checkFollowStep: mocks.checkFollowStep,
  followChecksOn: mocks.followChecksOn,
}));

import {
  confirmLegacyRaffleTask,
  legacyTaskConfirmed,
} from "@/lib/legacy-raffle-task-attestation";

const like = {
  id: "social-192-1-0123456789ab",
  key: "legacy:192:1:0123456789ab",
  sharedKey: "legacy-url:0123456789abcdef",
  label: "LIKE & RT",
  url: "https://x.com/KOS/status/123",
  followHandle: null,
};
const follow = {
  ...like,
  label: "Follow @kos",
  url: "https://x.com/kos",
  followHandle: "kos",
};
const confirm = (task: typeof like | typeof follow) =>
  confirmLegacyRaffleTask({
    guildId: "guild-1",
    raffleId: 192,
    userId: "discord-user-74",
    username: "cryptowhale74",
    task,
    method: "telegram_attest",
  });
const savedMethod = () => mocks.create.mock.calls[0]?.[0].data.metadata.method;

beforeEach(() => {
  vi.resetAllMocks();
  mocks.create.mockResolvedValue({ id: 1 });
  mocks.followChecksOn.mockResolvedValue(true);
});

describe("confirming a raffle step", () => {
  it("takes a member's word for anything but a follow", async () => {
    await expect(confirm(like)).resolves.toEqual({ ok: true });
    expect(mocks.checkFollowStep).not.toHaveBeenCalled();
    expect(mocks.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        guildId: "guild-1",
        raffleId: 192,
        actorId: "discord-user-74",
        action: "SOCIAL_TASK_VERIFY",
        metadata: expect.objectContaining({
          taskKey: like.key,
          sharedTaskKey: like.sharedKey,
          method: "telegram_attest",
        }),
      }),
    });
  });

  it("saves a follow only once X has been asked", async () => {
    mocks.checkFollowStep.mockResolvedValue({
      ok: true,
      method: "x_follow_checked",
      outcome: "following",
      xHandle: "member",
    });
    await expect(confirm(follow)).resolves.toEqual({ ok: true });
    expect(mocks.checkFollowStep).toHaveBeenCalledWith(expect.anything(), {
      userId: "discord-user-74",
      targetHandle: "kos",
      raffleId: 192,
      guildId: "guild-1",
    });
    expect(savedMethod()).toBe("x_follow_checked");
  });

  it("saves nothing when the follow isn't there", async () => {
    const no = { ok: false, reason: "Not following.", action: null };
    mocks.checkFollowStep.mockResolvedValue(no);
    await expect(confirm(follow)).resolves.toEqual(no);
    expect(mocks.create).not.toHaveBeenCalled();
  });

  it("takes a member's word for a follow while checks are off", async () => {
    mocks.followChecksOn.mockResolvedValue(false);
    await expect(confirm(follow)).resolves.toEqual({ ok: true });
    expect(mocks.checkFollowStep).not.toHaveBeenCalled();
    expect(savedMethod()).toBe("telegram_attest");
  });
});

describe("a step confirmed earlier", () => {
  const earlier = (method: string) =>
    mocks.findMany.mockResolvedValue([
      {
        metadata: {
          taskKey: like.key,
          sharedTaskKey: like.sharedKey,
          method,
        },
      },
    ]);

  it("still counts, except a follow nobody checked", async () => {
    earlier("click_attest");
    await expect(legacyTaskConfirmed("u", 192, like)).resolves.toBe(true);
    await expect(legacyTaskConfirmed("u", 192, follow)).resolves.toBe(false);
    earlier("x_follow_checked");
    await expect(legacyTaskConfirmed("u", 192, follow)).resolves.toBe(true);
  });
});
