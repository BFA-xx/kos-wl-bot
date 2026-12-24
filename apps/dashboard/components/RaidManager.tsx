"use client";

import Link from "next/link";
import { useEffect, useMemo, useState, type FormEvent } from "react";
import { useParams } from "next/navigation";
import useSWR from "swr";
import { Face } from "@/components/Face";
import { IconPlus } from "@/components/icons";
import {
  Empty,
  Figures,
  PageTitle,
  Said,
  Segmented,
  StatusBadge,
} from "@/components/ui";
import { ago, plural, statusWord } from "@/lib/format";
import { dayAndTime, shortTimeLeft } from "@/lib/member-raffles";
import { lowerDay } from "@/lib/team-needs";
import { PERMISSIONS } from "@/lib/permissions";
import { useCan } from "@/lib/org-context";
import { confirmHold } from "@/components/live/HoldDialog";
import { Loading } from "@/components/live/Handoff";
import { Reveal } from "@/components/live/Reveal";
import { RowMenu } from "@/components/live/RowMenu";
import { useMore } from "@/components/live/useMore";
import { WorkButton } from "@/components/live/WorkButton";
import { useNow } from "@/components/member/useMemberRaffles";
import { Field, Switch } from "@/components/team/BuilderFields";

const fetcher = (url: string) => fetch(url).then((response) => response.json());

interface GuildOption {
  id: string;
  name: string | null;
}

interface DiscordOption {
  id: string;
  name: string;
}

interface GuildMeta {
  channels: DiscordOption[];
  roles: DiscordOption[];
  hasBotToken: boolean;
  defaults?: { raidChannelId: string | null };
}

interface Raid {
  id: string;
  title: string;
  tweetUrls: string[];
  instructions: string;
  proofType: string;
  startPing: string;
  status: string;
  startAt: string;
  endAt: string;
  guildId: string;
  channelId: string;
  staffChannelId: string | null;
  rewardRoleId: string | null;
  rewardRoleName: string;
  participantLimit: number | null;
  allowMultipleSubmissions: boolean;
  announcementMessage: string | null;
  validParticipantCount: number;
  roleAssignmentCount: number;
  roleAssignmentFailedCount: number;
  failureReason: string | null;
  participantCount: number;
  submissionCount: number;
  submissionCounts: Record<string, number>;
  guild: GuildOption;
}

interface RaidSubmission {
  id: string;
  content: string | null;
  status: string;
  proofKind: string;
  createdAt: string;
  evidence: { reason?: string } | null;
  attachments: {
    id: string;
    fileName: string;
    contentType: string;
    byteLength: number;
  }[];
}

interface RaidParticipant {
  id: string;
  status: string;
  roleAssignedAt: string | null;
  roleAssignmentError: string | null;
  updatedAt: string;
  user: {
    id: string;
    username: string;
    globalName: string | null;
    avatarUrl: string | null;
  };
  submissions: RaidSubmission[];
}

interface RaidData {
  raids: Raid[];
  participants: RaidParticipant[] | null;
  guilds: GuildOption[];
  error?: string;
}

type View = "active" | "scheduled" | "completed";

interface RaidForm {
  id: string | null;
  guildId: string;
  title: string;
  tweetUrls: string;
  instructions: string;
  proofType: string;
  startPing: string;
  startAt: string;
  endAt: string;
  channelId: string;
  staffChannelId: string;
  rewardRoleId: string;
  rewardRoleName: string;
  participantLimit: string;
  allowMultipleSubmissions: boolean;
  announcementMessage: string;
}

const EMPTY_FORM: RaidForm = {
  id: null,
  guildId: "",
  title: "",
  tweetUrls: "",
  instructions: "",
  proofType: "AUTO",
  startPing: "everyone",
  startAt: "",
  endAt: "",
  channelId: "",
  staffChannelId: "",
  rewardRoleId: "",
  rewardRoleName: "",
  participantLimit: "",
  allowMultipleSubmissions: false,
  announcementMessage: "",
};

const VIEWS = [
  { key: "active", label: "Running" },
  { key: "scheduled", label: "Coming up" },
  { key: "completed", label: "Over" },
] as const;

const NOTHING: Record<View, string> = {
  active: "No raid is running right now.",
  scheduled:
    "Nothing is planned. Start a raid and it waits here until its time.",
  completed: "No raid has finished yet.",
};

export function RaidManager() {
  const { org } = useParams<{ org: string }>();
  const canCreate = useCan(PERMISSIONS.RAID_CREATE);
  const canEdit = useCan(PERMISSIONS.RAID_EDIT);
  const canExport = useCan(PERMISSIONS.RAID_EXPORT);
  const [view, setView] = useState<View>("active");
  const [selectedRaidId, setSelectedRaidId] = useState<string | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState<RaidForm>(EMPTY_FORM);
  const [busy, setBusy] = useState<string | null>(null);
  const [message, setMessage] = useState("");
  const apiUrl = `/api/${org}/raids${
    selectedRaidId ? `?raidId=${encodeURIComponent(selectedRaidId)}` : ""
  }`;
  const { data, isLoading, mutate } = useSWR<RaidData>(apiUrl, fetcher, {
    refreshInterval: 8_000,
    // Opening a raid's proof asks for more; the list stays while it loads.
    keepPreviousData: true,
  });
  const { data: meta } = useSWR<GuildMeta>(
    form.guildId ? `/api/${org}/guilds/${form.guildId}/meta` : null,
    fetcher,
  );
  const raids = data?.raids ?? [];
  const now = useNow(20_000);

  useEffect(() => {
    if (!form.guildId && data?.guilds[0]) {
      setForm((current) => ({
        ...current,
        guildId: data.guilds[0].id,
      }));
    }
  }, [data?.guilds, form.guildId]);

  useEffect(() => {
    if (form.guildId && !form.channelId && meta?.defaults?.raidChannelId) {
      setForm((current) => ({
        ...current,
        channelId: meta.defaults?.raidChannelId ?? "",
      }));
    }
  }, [form.channelId, form.guildId, meta?.defaults?.raidChannelId]);

  const stats = useMemo(
    () => ({
      active: raids.filter((raid) => raid.status === "LIVE").length,
      scheduled: raids.filter((raid) =>
        ["DRAFT", "SCHEDULED"].includes(raid.status),
      ).length,
      valid: raids.reduce((sum, raid) => sum + raid.validParticipantCount, 0),
      completed: raids.filter((raid) => raid.status === "ENDED").length,
    }),
    [raids],
  );

  const visible = raids.filter((raid) => {
    if (view === "active") return raid.status === "LIVE";
    if (view === "scheduled")
      return ["DRAFT", "SCHEDULED"].includes(raid.status);
    return ["ENDED", "CANCELLED"].includes(raid.status);
  });

  function newRaid() {
    const start = new Date(Date.now() + 60 * 60_000);
    const end = new Date(start.getTime() + 60 * 60_000);
    setForm({
      ...EMPTY_FORM,
      guildId: data?.guilds[0]?.id ?? "",
      startAt: toLocalInput(start),
      endAt: toLocalInput(end),
    });
    setMessage("");
    setShowForm(true);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function editRaid(raid: Raid) {
    setForm({
      id: raid.id,
      guildId: raid.guildId,
      title: raid.title,
      tweetUrls: raid.tweetUrls.join("\n"),
      instructions: raid.instructions,
      proofType: raid.proofType,
      startPing: raid.startPing,
      startAt: toLocalInput(raid.startAt),
      endAt: toLocalInput(raid.endAt),
      channelId: raid.channelId,
      staffChannelId: raid.staffChannelId ?? "",
      rewardRoleId: raid.rewardRoleId ?? "",
      rewardRoleName: raid.rewardRoleName,
      participantLimit: raid.participantLimit?.toString() ?? "",
      allowMultipleSubmissions: raid.allowMultipleSubmissions,
      announcementMessage: raid.announcementMessage ?? "",
    });
    setMessage("");
    setShowForm(true);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  async function save(event: FormEvent, publish: boolean) {
    event.preventDefault();
    setBusy(publish ? "publish" : "save");
    setMessage("");
    const payload = {
      ...form,
      tweetUrls: form.tweetUrls
        .split(/\s+/u)
        .map((url) => url.trim())
        .filter(Boolean),
      startAt: localInputToIso(form.startAt),
      endAt: localInputToIso(form.endAt),
      participantLimit: form.participantLimit || null,
      publish,
    };
    const response = await fetch(
      form.id ? `/api/${org}/raids/${form.id}` : `/api/${org}/raids`,
      {
        method: form.id ? "PATCH" : "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(payload),
      },
    );
    const body = await response.json().catch(() => ({}));
    setBusy(null);
    if (!response.ok) {
      setMessage(body.error ?? "That didn’t save. Try again.");
      return;
    }
    setMessage(
      publish
        ? "Sent. It’s in Discord in a few seconds."
        : form.id
          ? "Raid updated."
          : "Draft saved.",
    );
    setShowForm(false);
    setForm(EMPTY_FORM);
    setView("scheduled");
    await mutate();
  }

  async function action(
    raid: Raid,
    actionName: "publish" | "end" | "cancel" | "duplicate",
  ) {
    if (
      (actionName === "end" || actionName === "cancel") &&
      !(await confirmHold({
        title: `${actionName === "end" ? "End" : "Cancel"} “${raid.title}”?`,
        action: `${actionName} the raid`,
        keep: "Keep it",
      }))
    )
      return;
    setBusy(`${actionName}:${raid.id}`);
    setMessage("");
    const duplicate = actionName === "duplicate";
    const response = await fetch(
      `/api/${org}/raids/${raid.id}${duplicate ? "/duplicate" : ""}`,
      {
        method: duplicate ? "POST" : "PATCH",
        headers: { "content-type": "application/json" },
        body: duplicate ? undefined : JSON.stringify({ action: actionName }),
      },
    );
    const body = await response.json().catch(() => ({}));
    setBusy(null);
    setMessage(
      response.ok
        ? duplicate
          ? "Copied as a draft."
          : actionName === "publish"
            ? "Sent. It’s in Discord in a few seconds."
            : `Raid ${actionName === "end" ? "is ending" : "cancelled"}.`
        : (body.error ?? "That didn’t work. Try again."),
    );
    if (response.ok) {
      if (duplicate) setView("scheduled");
      await mutate();
    }
  }

  async function review(submission: RaidSubmission, status: string) {
    if (!selectedRaidId) return;
    setBusy(`review:${submission.id}`);
    const response = await fetch(
      `/api/${org}/raids/${selectedRaidId}/submissions/${submission.id}`,
      {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ status }),
      },
    );
    const body = await response.json().catch(() => ({}));
    setBusy(null);
    setMessage(
      response.ok
        ? "Submission status updated."
        : (body.error ?? "That didn’t save. Try again."),
    );
    if (response.ok) await mutate();
  }

  function closeForm() {
    setShowForm(false);
    setForm(EMPTY_FORM);
  }

  return (
    <>
      <PageTitle
        title="Raids"
        subtitle="Send members to a post on X, collect their proof in Discord, and give a role to everyone who did it."
        action={
          canCreate ? (
            <button
              type="button"
              data-magnetic
              aria-expanded={showForm}
              onClick={showForm ? closeForm : newRaid}
              className={`kos-focus min-h-11 ${showForm ? "kos-btn" : "kos-btn-primary"}`}
            >
              {showForm ? (
                "Close"
              ) : (
                <>
                  <IconPlus strokeWidth={2.25} /> New raid
                </>
              )}
            </button>
          ) : null
        }
      />

      <Reveal open={showForm} focus>
        <RaidComposer
          form={form}
          setForm={setForm}
          guilds={data?.guilds ?? []}
          meta={meta}
          busy={busy}
          message={showForm ? message : ""}
          onSave={save}
        />
      </Reveal>

      {message && !showForm ? (
        <p className="mb-6">
          <Said>{message}</Said>
        </p>
      ) : null}

      {data?.error ? (
        <Empty>{data.error}</Empty>
      ) : (
        <>
          <Figures
            items={[
              { label: "Running", value: data ? stats.active : undefined },
              { label: "Coming up", value: data ? stats.scheduled : undefined },
              {
                label: "People who did it",
                value: data ? stats.valid : undefined,
              },
              { label: "Finished", value: data ? stats.completed : undefined },
            ]}
          />
          {!data ? (
            <Loading label="Loading raids" />
          ) : data.guilds.length === 0 ? (
            <Empty
              action={
                <Link href={`/${org}/settings#servers`} className="kos-btn">
                  Open settings
                </Link>
              }
            >
              Raids run in Discord. Connect a server first.
            </Empty>
          ) : (
            <>
              <Segmented options={[...VIEWS]} value={view} onChange={setView} />
              {visible.length === 0 ? (
                <div className="mt-4">
                  <Empty>{NOTHING[view]}</Empty>
                </div>
              ) : (
                <ul className="mt-6 divide-y divide-kos-border border-y border-kos-border">
                  {visible.map((raid) => (
                    <RaidEntry
                      key={raid.id}
                      raid={raid}
                      org={org}
                      now={now}
                      busy={busy}
                      canCreate={canCreate}
                      canEdit={canEdit}
                      canExport={canExport}
                      open={selectedRaidId === raid.id}
                      participants={
                        selectedRaidId === raid.id && !isLoading
                          ? (data.participants ?? [])
                          : null
                      }
                      onEdit={() => editRaid(raid)}
                      onAction={(name) => action(raid, name)}
                      onReview={review}
                      onOpen={() =>
                        setSelectedRaidId((current) =>
                          current === raid.id ? null : raid.id,
                        )
                      }
                    />
                  ))}
                </ul>
              )}
              <p className="mt-6 max-w-2xl text-sm text-kos-muted">
                Mazli checks that a proof link is the right kind of X link. It
                doesn’t ask X who posted it, so look at anything that seems off.
              </p>
            </>
          )}
        </>
      )}
    </>
  );
}

function RaidComposer({
  form,
  setForm,
  guilds,
  meta,
  busy,
  message,
  onSave,
}: {
  form: RaidForm;
  setForm: (form: RaidForm) => void;
  guilds: GuildOption[];
  meta?: GuildMeta;
  busy: string | null;
  message: string;
  onSave: (event: FormEvent, publish: boolean) => Promise<void>;
}) {
  return (
    <form
      onSubmit={(event) => void onSave(event, false)}
      className="mb-10 border-t border-kos-border pb-2 pt-6"
    >
      <h2 className="text-xl font-semibold tracking-[-0.02em]">
        {form.id ? "Edit raid" : "New raid"}
      </h2>
      <div className="mt-5 grid gap-x-14 gap-y-5 xl:grid-cols-2">
        <div className="space-y-5">
          <Field label="Name">
            {(id) => (
              <input
                id={id}
                className="kos-input min-h-11"
                value={form.title}
                maxLength={120}
                required
                placeholder="Low Orbit launch"
                onChange={(event) =>
                  setForm({ ...form, title: event.target.value })
                }
              />
            )}
          </Field>
          <Field
            label="Post on X"
            hint="One link is usual. For more, up to five, put each on its own line."
          >
            {(id) => (
              <textarea
                id={id}
                className="kos-input min-h-20"
                value={form.tweetUrls}
                required
                placeholder="https://x.com/community/status/..."
                onChange={(event) =>
                  setForm({ ...form, tweetUrls: event.target.value })
                }
              />
            )}
          </Field>
          <Field label="What should members do?">
            {(id) => (
              <textarea
                id={id}
                className="kos-input min-h-28"
                value={form.instructions}
                maxLength={1500}
                required
                placeholder="Like the post, leave a real comment, and drop the link to it in the raid thread."
                onChange={(event) =>
                  setForm({ ...form, instructions: event.target.value })
                }
              />
            )}
          </Field>
          <Field
            label="Message with the raid post"
            hint="Optional. Goes above the raid in Discord."
          >
            {(id) => (
              <textarea
                id={id}
                className="kos-input min-h-20"
                value={form.announcementMessage}
                maxLength={1000}
                onChange={(event) =>
                  setForm({ ...form, announcementMessage: event.target.value })
                }
              />
            )}
          </Field>
        </div>

        <div className="space-y-5">
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Starts">
              {(id) => (
                <input
                  id={id}
                  className="kos-input min-h-11"
                  type="datetime-local"
                  value={form.startAt}
                  required
                  onChange={(event) =>
                    setForm({ ...form, startAt: event.target.value })
                  }
                />
              )}
            </Field>
            <Field label="Ends">
              {(id) => (
                <input
                  id={id}
                  className="kos-input min-h-11"
                  type="datetime-local"
                  value={form.endAt}
                  required
                  onChange={(event) =>
                    setForm({ ...form, endAt: event.target.value })
                  }
                />
              )}
            </Field>
            <Field label="Proof to accept">
              {(id) => (
                <select
                  id={id}
                  className="kos-input min-h-11"
                  value={form.proofType}
                  onChange={(event) =>
                    setForm({ ...form, proofType: event.target.value })
                  }
                >
                  <option value="AUTO">Work it out from the text</option>
                  <option value="COMMENT">Link to a comment</option>
                  <option value="QUOTE">Link to a quote post</option>
                  <option value="REPOST">Link to a repost</option>
                  <option value="IMAGE">Screenshot</option>
                  <option value="ANY">Any of these</option>
                </select>
              )}
            </Field>
            <Field label="Ping when it starts">
              {(id) => (
                <select
                  id={id}
                  className="kos-input min-h-11"
                  value={form.startPing}
                  onChange={(event) =>
                    setForm({ ...form, startPing: event.target.value })
                  }
                >
                  <option value="everyone">@everyone</option>
                  <option value="here">@here</option>
                  <option value="none">Nobody</option>
                </select>
              )}
            </Field>
          </div>
          <Field label="Server">
            {(id) => (
              <select
                id={id}
                className="kos-input min-h-11"
                value={form.guildId}
                onChange={(event) =>
                  setForm({
                    ...form,
                    guildId: event.target.value,
                    channelId: "",
                    staffChannelId: "",
                    rewardRoleId: "",
                    rewardRoleName: "",
                  })
                }
              >
                <option value="">Pick a server…</option>
                {guilds.map((guild) => (
                  <option key={guild.id} value={guild.id}>
                    {guild.name ?? guild.id}
                  </option>
                ))}
              </select>
            )}
          </Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <ChannelField
              label="Channel for the raid"
              value={form.channelId}
              channels={meta?.channels ?? []}
              hasBotToken={meta?.hasBotToken ?? true}
              onChange={(channelId) => setForm({ ...form, channelId })}
            />
            <ChannelField
              label="Channel for the results"
              value={form.staffChannelId}
              channels={meta?.channels ?? []}
              hasBotToken={meta?.hasBotToken ?? true}
              optional
              onChange={(staffChannelId) =>
                setForm({ ...form, staffChannelId })
              }
            />
            <Field label="Role to give">
              {(id) => (
                <select
                  id={id}
                  className="kos-input min-h-11"
                  value={form.rewardRoleId}
                  onChange={(event) => {
                    const roleId = event.target.value;
                    const role = meta?.roles.find((item) => item.id === roleId);
                    setForm({
                      ...form,
                      rewardRoleId: roleId,
                      rewardRoleName: role?.name ?? "",
                    });
                  }}
                >
                  <option value="">Make a new role…</option>
                  {meta?.roles.map((role) => (
                    <option key={role.id} value={role.id}>
                      @{role.name}
                    </option>
                  ))}
                </select>
              )}
            </Field>
            {!form.rewardRoleId ? (
              <Field
                label="Name of the new role"
                hint="Mazli makes it if your server doesn’t have it."
              >
                {(id) => (
                  <input
                    id={id}
                    className="kos-input min-h-11"
                    value={form.rewardRoleName}
                    maxLength={100}
                    required
                    placeholder="Raider"
                    onChange={(event) =>
                      setForm({ ...form, rewardRoleName: event.target.value })
                    }
                  />
                )}
              </Field>
            ) : null}
            <Field label="How many can join?">
              {(id) => (
                <input
                  id={id}
                  className="kos-input min-h-11"
                  type="number"
                  min={1}
                  max={1_000_000}
                  value={form.participantLimit}
                  placeholder="No limit"
                  onChange={(event) =>
                    setForm({ ...form, participantLimit: event.target.value })
                  }
                />
              )}
            </Field>
          </div>
          <div className="border-b border-kos-border">
            <Switch
              label="Count more than one proof each"
              hint="A member can send several and each one counts"
              checked={form.allowMultipleSubmissions}
              onChange={(allowMultipleSubmissions) =>
                setForm({ ...form, allowMultipleSubmissions })
              }
            />
          </div>
        </div>
      </div>

      <div className="mt-7 flex flex-wrap items-center gap-3">
        <WorkButton
          busy={busy === "publish"}
          busyLabel="Sending…"
          className="kos-btn-primary min-h-11"
          disabled={Boolean(busy)}
          onClick={(event) => void onSave(event, true)}
        >
          {form.id ? "Save and send to Discord" : "Send to Discord"}
        </WorkButton>
        <WorkButton
          type="submit"
          busy={busy === "save"}
          busyLabel="Saving…"
          className="kos-btn min-h-11"
          disabled={Boolean(busy)}
        >
          {form.id ? "Save changes" : "Save as draft"}
        </WorkButton>
        {message ? <Said>{message}</Said> : null}
      </div>
    </form>
  );
}

function whenText(raid: Raid, now: number | null): string {
  if (now === null) return "";
  if (raid.status === "LIVE")
    return Date.parse(raid.endAt) > now
      ? `${shortTimeLeft(raid.endAt, now)} left`
      : "Ending now";
  if (raid.status === "SCHEDULED" || raid.status === "DRAFT")
    return `Starts ${lowerDay(dayAndTime(raid.startAt, now))}`;
  if (raid.status === "CANCELLED") return "Not run";
  return `Ended ${lowerDay(dayAndTime(raid.endAt, now))}`;
}

function RaidEntry({
  raid,
  org,
  now,
  busy,
  canCreate,
  canEdit,
  canExport,
  open,
  participants,
  onEdit,
  onAction,
  onReview,
  onOpen,
}: {
  raid: Raid;
  org: string;
  now: number | null;
  busy: string | null;
  canCreate: boolean;
  canEdit: boolean;
  canExport: boolean;
  open: boolean;
  /** Null while they load. */
  participants: RaidParticipant[] | null;
  onEdit: () => void;
  onAction: (action: "publish" | "end" | "cancel" | "duplicate") => void;
  onReview: (submission: RaidSubmission, status: string) => Promise<void>;
  onOpen: () => void;
}) {
  const going = ["DRAFT", "SCHEDULED", "LIVE"].includes(raid.status);
  const count = (status: string) => raid.submissionCounts[status] ?? 0;
  const parts = [
    { word: "valid", count: count("VALID"), fill: "bg-kos-ok" },
    { word: "to check", count: count("PENDING"), fill: "bg-kos-warn" },
    { word: "sent twice", count: count("DUPLICATE"), fill: "bg-kos-muted" },
    { word: "not valid", count: count("INVALID"), fill: "bg-kos-bad" },
  ].filter((part) => part.count > 0);
  return (
    <li className="py-7">
      <div className="flex items-start gap-3">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm">
            <StatusBadge status={raid.status} />
            <span
              className={
                raid.status === "LIVE"
                  ? "font-medium text-kos-hot"
                  : "text-kos-muted"
              }
            >
              {whenText(raid, now)}
            </span>
            <span className="text-kos-muted">
              {raid.guild.name ?? raid.guildId}
            </span>
          </div>
          <h2 className="mt-1.5 break-words text-2xl font-semibold leading-tight tracking-[-0.03em] sm:text-[28px]">
            {raid.title}
          </h2>
          <p className="mt-1.5 line-clamp-2 max-w-3xl text-[15px] leading-relaxed text-kos-muted">
            {raid.instructions}
          </p>
          {raid.failureReason ? (
            <p role="alert" className="mt-2 text-[15px] text-kos-hot">
              {raid.failureReason}
            </p>
          ) : null}
        </div>
        <div className="flex shrink-0 items-center gap-1">
          {canEdit && raid.status === "DRAFT" ? (
            <WorkButton
              busy={busy === `publish:${raid.id}`}
              busyLabel="Sending…"
              className="kos-btn-primary min-h-11"
              onClick={() => onAction("publish")}
            >
              Send
              <span className="hidden sm:inline"> to Discord</span>
            </WorkButton>
          ) : null}
          <RowMenu
            label={`Actions for ${raid.title}`}
            items={[
              canEdit && going && { label: "Edit", onSelect: onEdit },
              canCreate && {
                label: "Duplicate",
                onSelect: () => onAction("duplicate"),
              },
              canExport && {
                label: "Download as a file",
                href: `/api/${org}/raids/${raid.id}/export`,
                download: true,
              },
              canEdit &&
                raid.status === "LIVE" && {
                  label: "End now",
                  onSelect: () => onAction("end"),
                },
              canEdit &&
                going && {
                  label: "Cancel raid",
                  danger: true,
                  onSelect: () => onAction("cancel"),
                },
            ]}
          />
        </div>
      </div>

      <div className="mt-5 flex flex-wrap items-center gap-x-8 gap-y-3">
        <p className="text-3xl font-semibold leading-none tracking-[-0.04em] tabular-nums">
          {raid.participantCount.toLocaleString("en-US")}{" "}
          <span className="text-base font-normal tracking-normal text-kos-muted">
            {raid.participantCount === 1 ? "person" : "people"}
            {raid.participantLimit ? ` of ${raid.participantLimit}` : ""}
          </span>
        </p>
        {parts.length > 0 ? (
          <div className="min-w-0 flex-1 basis-64">
            <div aria-hidden className="flex h-2 gap-0.5">
              {parts.map((part) => (
                <span
                  key={part.word}
                  className={`h-full rounded-full ${part.fill}`}
                  style={{ flexGrow: part.count, flexBasis: 8 }}
                />
              ))}
            </div>
            <p className="mt-2 flex flex-wrap gap-x-5 gap-y-1 text-sm">
              {parts.map((part) => (
                <span
                  key={part.word}
                  className="inline-flex items-center gap-2 tabular-nums"
                >
                  <span
                    aria-hidden
                    className={`h-2 w-2 rounded-full ${part.fill}`}
                  />
                  {part.count} {part.word}
                </span>
              ))}
            </p>
          </div>
        ) : null}
        <p className="text-sm text-kos-muted">
          {plural(raid.roleAssignmentCount, "role")} given
          {raid.roleAssignmentFailedCount ? (
            <span className="text-kos-hot">
              , {raid.roleAssignmentFailedCount} failed
            </span>
          ) : null}
        </p>
        <button
          type="button"
          aria-expanded={open}
          onClick={onOpen}
          className="kos-btn min-h-11"
        >
          {open ? "Hide proof" : "See proof"}
        </button>
      </div>

      <Reveal open={open}>
        <div className="pt-5">
          {participants === null ? (
            open ? (
              <Loading label="Loading proof" rows={3} />
            ) : null
          ) : participants.length === 0 ? (
            <Empty>Nobody has sent proof yet.</Empty>
          ) : (
            <Proof
              org={org}
              raid={raid}
              participants={participants}
              canEdit={canEdit}
              busy={busy}
              now={now}
              onReview={onReview}
            />
          )}
        </div>
      </Reveal>
    </li>
  );
}

function Proof({
  org,
  raid,
  participants,
  canEdit,
  busy,
  now,
  onReview,
}: {
  org: string;
  raid: Raid;
  participants: RaidParticipant[];
  canEdit: boolean;
  busy: string | null;
  now: number | null;
  onReview: (submission: RaidSubmission, status: string) => Promise<void>;
}) {
  const { shown, more } = useMore(participants, 15, raid.id);
  return (
    <>
      <ul className="divide-y divide-kos-border border-t border-kos-border">
        {shown.map((person) => {
          const latest = person.submissions[0];
          const name = person.user.globalName ?? person.user.username;
          return (
            <li
              key={person.id}
              className="flex flex-wrap items-center gap-x-3.5 gap-y-2.5 py-3"
            >
              <Face name={name} src={person.user.avatarUrl} />
              <div className="min-w-0 flex-1 basis-56">
                <p className="truncate font-medium">
                  <Link
                    href={`/${org}/participants/${person.user.id}`}
                    className="kos-focus rounded underline-offset-4 hover:underline"
                  >
                    {name}
                  </Link>
                </p>
                {latest ? (
                  <p className="line-clamp-2 break-words text-sm text-kos-muted">
                    {proofLabel(latest.proofKind)}
                    {latest.evidence?.reason || latest.content
                      ? `: ${latest.evidence?.reason ?? latest.content}`
                      : ""}
                  </p>
                ) : null}
                {latest?.attachments.length ? (
                  <p className="mt-0.5 flex flex-wrap gap-x-4">
                    {latest.attachments.map((attachment) => (
                      <a
                        key={attachment.id}
                        className="kos-focus inline-flex min-h-9 items-center rounded text-sm font-medium underline underline-offset-4"
                        target="_blank"
                        rel="noreferrer"
                        href={`/api/${org}/raids/${raid.id}/submissions/${latest.id}/attachments/${attachment.id}`}
                      >
                        Open {attachment.fileName}
                      </a>
                    ))}
                  </p>
                ) : null}
              </div>
              <p
                className={`text-sm sm:w-44 ${person.roleAssignmentError && !person.roleAssignedAt ? "text-kos-hot" : "text-kos-muted"}`}
              >
                {person.roleAssignedAt
                  ? "Role given"
                  : (person.roleAssignmentError ?? "No role yet")}
                <span className="block text-kos-muted">
                  {now === null
                    ? ""
                    : ago(latest?.createdAt ?? person.updatedAt, now)}
                  {person.submissions.length > 1
                    ? `, ${person.submissions.length} sent`
                    : ""}
                </span>
              </p>
              {canEdit && latest ? (
                <select
                  aria-label={`Verdict on ${name}’s proof`}
                  className="kos-input min-h-11 w-32 shrink-0"
                  value={latest.status}
                  disabled={busy === `review:${latest.id}`}
                  onChange={(event) =>
                    void onReview(latest, event.target.value)
                  }
                >
                  {["PENDING", "VALID", "INVALID"].includes(
                    latest.status,
                  ) ? null : (
                    <option value={latest.status} disabled>
                      {statusWord(latest.status)}
                    </option>
                  )}
                  <option value="PENDING">To check</option>
                  <option value="VALID">Valid</option>
                  <option value="INVALID">Not valid</option>
                </select>
              ) : (
                <StatusBadge status={latest?.status ?? person.status} />
              )}
            </li>
          );
        })}
      </ul>
      {more}
    </>
  );
}

function ChannelField({
  label,
  value,
  channels,
  hasBotToken,
  optional,
  onChange,
}: {
  label: string;
  value: string;
  channels: DiscordOption[];
  hasBotToken: boolean;
  optional?: boolean;
  onChange: (value: string) => void;
}) {
  return (
    <Field label={label}>
      {(id) =>
        hasBotToken ? (
          <select
            id={id}
            className="kos-input min-h-11"
            value={value}
            required={!optional}
            onChange={(event) => onChange(event.target.value)}
          >
            <option value="">
              {optional ? "Same as the raid, or the log" : "Pick a channel…"}
            </option>
            {channels.map((channel) => (
              <option key={channel.id} value={channel.id}>
                #{channel.name}
              </option>
            ))}
          </select>
        ) : (
          <input
            id={id}
            className="kos-input min-h-11"
            value={value}
            required={!optional}
            placeholder="Discord channel ID"
            onChange={(event) => onChange(event.target.value)}
          />
        )
      }
    </Field>
  );
}

function proofLabel(kind: string): string {
  return statusWord(kind);
}

function toLocalInput(value: string | Date): string {
  const date = value instanceof Date ? value : new Date(value);
  const offset = date.getTimezoneOffset() * 60_000;
  return new Date(date.getTime() - offset).toISOString().slice(0, 16);
}

function localInputToIso(value: string): string | null {
  if (!value) return null;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date.toISOString();
}
