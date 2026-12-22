import { describe, expect, it } from "vitest";
import {
  EMPTY_DRAFT,
  closeAfter,
  draftFrom,
  draftFromBlueprint,
  draftPayload,
  entrySteps,
  firstProblem,
  isUntouched,
  readSavedDraft,
  stepProblem,
  stepSummary,
  toLocalInput,
  type RaffleDraft,
} from "./raffle-draft";

const now = new Date(2026, 11, 22, 12, 0).getTime();
const hour = 3_600_000;
const ready: RaffleDraft = {
  ...EMPTY_DRAFT,
  guildId: "123456",
  channelId: "654321",
  projectName: " Salt Flats ",
  title: "GTD",
  spots: 30,
  endAt: toLocalInput(now + 24 * hour),
};

describe("raffle builder steps", () => {
  it("names the first thing missing, in order", () => {
    expect(firstProblem(EMPTY_DRAFT, now)).toEqual({
      step: "project",
      problem: "Add the project’s name.",
    });
    expect(firstProblem({ ...ready, channelId: "" }, now)?.step).toBe("post");
    expect(firstProblem(ready, now)).toBeNull();
  });

  it("checks times against each other and the clock", () => {
    const problem = (patch: Partial<RaffleDraft>) =>
      stepProblem("schedule", { ...ready, ...patch }, now);
    const at = (hours: number) => toLocalInput(now + hours * hour);
    expect(problem({ endAt: "" })).toMatch(/closes/u);
    expect(problem({ endAt: at(-1) })).toMatch(/already passed/u);
    expect(problem({ scheduled: true, startAt: "" })).toMatch(/opens/u);
    expect(problem({ scheduled: true, startAt: at(-1) })).toMatch(/passed/u);
    expect(problem({ scheduled: true, startAt: at(30) })).toMatch(/after/u);
    expect(problem({ scheduled: true, startAt: at(2) })).toBeNull();
    // A start time left over from an earlier choice does not count.
    expect(problem({ scheduled: false, startAt: at(30) })).toBeNull();
  });

  it("ignores blank step rows but not half-filled ones", () => {
    const problem = (tasks: RaffleDraft["tasks"], more = {}) =>
      stepProblem("entry", { ...ready, tasks, ...more }, now);
    expect(problem([{ label: " ", url: "" }])).toBeNull();
    expect(problem([{ label: "", url: "https://x.com" }])).toMatch(/Say what/u);
    expect(problem([{ label: "Follow", url: "x.com" }])).toMatch(/https/u);
    expect(problem([{ label: "Follow", url: "javascript:1" }])).toMatch(
      /https/u,
    );
    expect(problem([], { walletChains: [] })).toMatch(/chain/u);
    expect(problem([], { walletChains: [], collectWallets: false })).toBeNull();
  });

  it("lists what a member has to do", () => {
    const draft = {
      ...ready,
      requireWallet: true,
      verificationTaskIds: ["t1", "gone"],
      tasks: [{ label: "Like the drop", url: "" }],
    };
    const titles = new Map([["t1", "Follow Salt Flats"]]);
    expect(entrySteps(draft, titles, () => "Ethereum")).toEqual([
      "Follow Salt Flats",
      "Like the drop",
      "Add your Ethereum wallet",
    ]);
    expect(stepSummary("entry", draft, null)).toBe("Everyone, 4 steps");
    expect(stepSummary("post", draft, "raffles")).toBe("#raffles");
  });
});

describe("raffle builder data", () => {
  it("sends what the raffle routes expect", () => {
    const body = draftPayload({
      ...ready,
      tasks: [
        { label: " Follow ", url: " https://x.com/a " },
        { label: "", url: "" },
      ],
    });
    expect(body).toMatchObject({
      projectName: "Salt Flats",
      channelId: "654321",
      spots: 30,
      endAt: new Date(now + 24 * hour).toISOString(),
      tasks: [{ label: "Follow", url: "https://x.com/a" }],
    });
    expect(body).not.toHaveProperty("scheduled");
    expect(Math.abs(Date.parse(body.startAt) - Date.now())).toBeLessThan(5000);
  });

  it("closes a set time after the raffle opens", () => {
    expect(closeAfter(ready, 24, now)).toBe(toLocalInput(now + 24 * hour));
    const later = {
      ...ready,
      scheduled: true,
      startAt: toLocalInput(now + hour),
    };
    expect(closeAfter(later, 24, now)).toBe(toLocalInput(now + 25 * hour));
  });

  it("survives a damaged or outdated saved draft", () => {
    expect(readSavedDraft(null)).toBeNull();
    expect(readSavedDraft("{")).toBeNull();
    expect(readSavedDraft("[]")).toBeNull();
    const draft = draftFrom({
      projectName: "Mori",
      spots: "9" as unknown as number,
      roles: [null, { roleId: "1", roleName: "Holder" }] as never,
      tasks: [{ label: "Follow" }, 4] as never,
      startPing: "all",
    });
    expect(draft).toEqual({
      ...EMPTY_DRAFT,
      projectName: "Mori",
      roles: [{ roleId: "1", roleName: "Holder" }],
      tasks: [{ label: "Follow", url: "" }],
    });
    expect(readSavedDraft(JSON.stringify(ready))).toEqual(ready);
  });

  it("copies a past raffle with its new dates", () => {
    const endAt = new Date(now + 48 * hour).toISOString();
    const copy = draftFromBlueprint({
      ...ready,
      startAt: new Date(now).toISOString(),
      endAt,
    });
    expect(copy.scheduled).toBe(false);
    expect(new Date(copy.endAt).toISOString()).toBe(endAt);
  });

  it("does not keep a form nobody has typed in", () => {
    expect(isUntouched({ ...EMPTY_DRAFT, guildId: "1", channelId: "2" })).toBe(
      true,
    );
    expect(isUntouched(ready)).toBe(false);
  });
});
