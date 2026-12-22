/** The raffle builder's form, and the rules for moving through its steps. */
export interface RaffleDraft {
  guildId: string;
  channelId: string;
  announceChannelId: string;
  proofChannelId: string;
  projectName: string;
  title: string;
  description: string;
  spots: number;
  externalUrl: string;
  bannerUrl: string;
  roles: { roleId: string; roleName: string }[];
  roleMatchMode: "ANY" | "ALL";
  tasks: { label: string; url: string }[];
  verificationTaskIds: string[];
  requireWallet: boolean;
  collectWallets: boolean;
  walletChains: string[];
  useRoleWeights: boolean;
  holdResults: boolean;
  hideEntries: boolean;
  scheduled: boolean;
  /** Local date and time, as a datetime-local field holds them. */
  startAt: string;
  endAt: string;
  startPing: "everyone" | "here" | "none";
}

export const EMPTY_DRAFT: RaffleDraft = {
  guildId: "",
  channelId: "",
  announceChannelId: "",
  proofChannelId: "",
  projectName: "",
  title: "",
  description: "",
  spots: 5,
  externalUrl: "",
  bannerUrl: "",
  roles: [],
  roleMatchMode: "ANY",
  tasks: [],
  verificationTaskIds: [],
  requireWallet: false,
  collectWallets: true,
  walletChains: ["ETHEREUM"],
  useRoleWeights: false,
  holdResults: false,
  hideEntries: false,
  scheduled: false,
  startAt: "",
  endAt: "",
  startPing: "everyone",
};

export type BuilderStep = "project" | "entry" | "schedule" | "post";
export const BUILDER_STEPS: { key: BuilderStep; label: string }[] = [
  { key: "project", label: "Project" },
  { key: "entry", label: "Who can enter" },
  { key: "schedule", label: "Schedule" },
  { key: "post", label: "Post" },
];

const isHttpUrl = (value: string) => {
  try {
    return /^https?:$/u.test(new URL(value.trim()).protocol);
  } catch {
    return false;
  }
};

/** Steps with a name or a link. A row left blank is ignored, not an error. */
export function filledTasks(draft: RaffleDraft) {
  return draft.tasks.filter((task) => task.label.trim() || task.url.trim());
}

/** What stops this step from being finished, or null when it is ready. */
export function stepProblem(
  step: BuilderStep,
  draft: RaffleDraft,
  now: number,
): string | null {
  if (step === "project") {
    if (!draft.projectName.trim()) return "Add the project’s name.";
    if (!draft.title.trim()) return "Add a title, such as GTD or FCFS.";
    if (!Number.isInteger(draft.spots) || draft.spots < 1)
      return "Spots must be a whole number, 1 or more.";
    if (draft.externalUrl.trim() && !isHttpUrl(draft.externalUrl))
      return "The project link must start with https://.";
    return null;
  }
  if (step === "entry") {
    for (const task of filledTasks(draft)) {
      if (!task.label.trim())
        return "Say what members should do for each step.";
      if (task.url.trim() && !isHttpUrl(task.url))
        return `The link for “${task.label.trim()}” must start with https://.`;
    }
    if (
      (draft.requireWallet || draft.collectWallets) &&
      draft.walletChains.length === 0
    )
      return "Pick at least one wallet chain.";
    return null;
  }
  if (step === "schedule") {
    const start = Date.parse(draft.startAt);
    const end = Date.parse(draft.endAt);
    if (draft.scheduled) {
      if (Number.isNaN(start)) return "Pick when the raffle opens.";
      if (start <= now) return "The opening time has already passed.";
    }
    if (Number.isNaN(end)) return "Pick when the raffle closes.";
    if (end <= now) return "The closing time has already passed.";
    if (draft.scheduled && end <= start)
      return "The raffle must close after it opens.";
    return null;
  }
  if (!draft.guildId) return "Pick a Discord server.";
  if (!/^\d{5,25}$/u.test(draft.channelId.trim()))
    return "Pick the channel to post in.";
  return null;
}

/** The first step that still needs something, in order. */
export function firstProblem(
  draft: RaffleDraft,
  now: number,
): { step: BuilderStep; problem: string } | null {
  for (const { key } of BUILDER_STEPS) {
    const problem = stepProblem(key, draft, now);
    if (problem) return { step: key, problem };
  }
  return null;
}

const plural = (value: number, one: string) =>
  `${value} ${one}${value === 1 ? "" : "s"}`;

/** What a member has to do before entering. */
export function entrySteps(
  draft: RaffleDraft,
  taskTitles: ReadonlyMap<string, string>,
  chainLabel: (chain: string) => string,
): string[] {
  const steps = [
    ...draft.verificationTaskIds.flatMap((id) => taskTitles.get(id) ?? []),
    ...filledTasks(draft).map((task) => task.label.trim()),
  ].filter(Boolean);
  if (draft.requireWallet)
    steps.push(
      draft.walletChains.length === 1
        ? `Add your ${chainLabel(draft.walletChains[0]!)} wallet`
        : "Add a wallet",
    );
  return steps;
}

/** The small line under each step's name. */
export function stepSummary(
  step: BuilderStep,
  draft: RaffleDraft,
  channelName: string | null,
): string {
  if (step === "project") return draft.projectName.trim() || "Name and spots";
  if (step === "entry") {
    const steps =
      filledTasks(draft).length +
      draft.verificationTaskIds.length +
      (draft.requireWallet ? 1 : 0);
    const who = draft.roles.length
      ? plural(draft.roles.length, "role")
      : "Everyone";
    return steps ? `${who}, ${plural(steps, "step")}` : who;
  }
  if (step === "schedule") {
    const end = new Date(draft.endAt);
    if (Number.isNaN(end.getTime())) return "Not set";
    return `Closes ${end.toLocaleDateString("en-GB", { day: "numeric", month: "short" })}`;
  }
  return channelName ? `#${channelName}` : "Where it appears";
}

/** The request body both raffle routes read. */
export function draftPayload(draft: RaffleDraft) {
  const { scheduled, startAt, endAt, tasks: _tasks, ...rest } = draft;
  return {
    ...rest,
    projectName: draft.projectName.trim(),
    title: draft.title.trim(),
    channelId: draft.channelId.trim(),
    externalUrl: draft.externalUrl.trim(),
    startAt: (scheduled ? new Date(startAt) : new Date()).toISOString(),
    endAt: new Date(endAt).toISOString(),
    tasks: filledTasks(draft).map((task) => ({
      label: task.label.trim(),
      url: task.url.trim(),
    })),
  };
}

/** A datetime-local value for a moment, in the viewer's own time zone. */
export function toLocalInput(value: string | number): string {
  const date = new Date(value);
  return new Date(date.getTime() - date.getTimezoneOffset() * 60_000)
    .toISOString()
    .slice(0, 16);
}

/** A closing time so many hours after the raffle opens. */
export function closeAfter(
  draft: RaffleDraft,
  hours: number,
  now: number,
): string {
  const start = draft.scheduled ? Date.parse(draft.startAt) : now;
  return toLocalInput((Number.isNaN(start) ? now : start) + hours * 3_600_000);
}

type Blueprint = Partial<Omit<RaffleDraft, "roleMatchMode" | "startPing">> & {
  roleMatchMode?: string;
  startPing?: string;
};

/**
 * Fill the form from a saved or copied raffle. Values of the wrong type are
 * dropped, so an old saved draft can never break the page.
 */
export function draftFrom(source: Blueprint): RaffleDraft {
  const draft: RaffleDraft = { ...EMPTY_DRAFT };
  const values = source as Record<string, unknown>;
  for (const [key, empty] of Object.entries(EMPTY_DRAFT)) {
    const value = values[key];
    if (typeof value !== typeof empty) continue;
    if (Array.isArray(empty) !== Array.isArray(value) || value === null)
      continue;
    Object.assign(draft, { [key]: value });
  }
  const text = (value: unknown): value is string => typeof value === "string";
  draft.roles = draft.roles.filter(
    (role) => text(role?.roleId) && text(role?.roleName),
  );
  draft.tasks = draft.tasks
    .filter((task) => text(task?.label))
    .map((task) => ({
      label: task.label,
      url: text(task.url) ? task.url : "",
    }));
  draft.walletChains = draft.walletChains.filter(text);
  draft.verificationTaskIds = draft.verificationTaskIds.filter(text);
  if (draft.roleMatchMode !== "ALL") draft.roleMatchMode = "ANY";
  if (draft.startPing !== "here" && draft.startPing !== "none")
    draft.startPing = "everyone";
  return draft;
}

/** A copied raffle opens straight away unless the team schedules it again. */
export function draftFromBlueprint(
  blueprint: Blueprint & { startAt: string; endAt: string },
): RaffleDraft {
  return {
    ...draftFrom(blueprint),
    startAt: toLocalInput(blueprint.startAt),
    endAt: toLocalInput(blueprint.endAt),
  };
}

export const savedDraftKey = (slug: string) => `kos-raffle-draft:${slug}`;

export function readSavedDraft(raw: string | null): RaffleDraft | null {
  if (!raw) return null;
  try {
    const saved: unknown = JSON.parse(raw);
    return saved && typeof saved === "object" && !Array.isArray(saved)
      ? draftFrom(saved as Blueprint)
      : null;
  } catch {
    return null;
  }
}

/** Nothing worth keeping: only the server and channels, which fill themselves. */
export function isUntouched(draft: RaffleDraft): boolean {
  const { guildId, channelId, announceChannelId, proofChannelId } = draft;
  return (
    JSON.stringify(draft) ===
    JSON.stringify({
      ...EMPTY_DRAFT,
      guildId,
      channelId,
      announceChannelId,
      proofChannelId,
    })
  );
}
