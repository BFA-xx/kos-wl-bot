"use client";

import useSWR from "swr";
import { useEffect, useState } from "react";
import { useOrg } from "@/lib/org-context";
import { Face } from "@/components/Face";
import { IconPlus } from "@/components/icons";
import { Empty, PageTitle, Said, SectionTitle } from "@/components/ui";
import { ago, plural } from "@/lib/format";
import { confirmHold } from "@/components/live/HoldDialog";
import { Loading } from "@/components/live/Handoff";
import { Reveal } from "@/components/live/Reveal";
import { Rolling } from "@/components/live/Rolling";
import { RowMenu } from "@/components/live/RowMenu";
import { Toggle } from "@/components/live/Toggle";
import { WorkButton } from "@/components/live/WorkButton";
import { useNow } from "@/components/member/useMemberRaffles";
import { Choices, Field } from "@/components/team/BuilderFields";

const fetcher = (url: string) => fetch(url).then((r) => r.json());

const TYPES = [
  { value: "X_FOLLOW", label: "Follow on X" },
  { value: "X_LIKE", label: "Like on X" },
  { value: "X_REPOST", label: "Repost on X" },
  { value: "X_COMMENT", label: "Comment on X" },
  { value: "DISCORD_JOIN", label: "Join a server" },
  { value: "DISCORD_ROLE", label: "Have a role" },
  { value: "VISIT_LINK", label: "Visit a link" },
  { value: "MANUAL", label: "You check it" },
];

interface Task {
  id: string;
  type: string;
  title: string;
  description: string | null;
  points: number;
  active: boolean;
  verifiedCount: number;
}
interface Review {
  id: string;
  taskTitle: string;
  taskType: string;
  userName: string;
  userId: string;
  submittedAt: string;
}

export function TasksManager() {
  const { slug } = useOrg();
  const { data, mutate } = useSWR<{ tasks: Task[]; error?: string }>(`/api/${slug}/tasks`, fetcher);
  const { data: reviews, mutate: mutateReviews } = useSWR<{ reviews: Review[] }>(
    `/api/${slug}/reviews`,
    fetcher,
    { refreshInterval: 15000 },
  );
  const { data: guilds } = useSWR<{ connected: { guildId: string; name: string }[] }>(
    `/api/${slug}/guilds`,
    fetcher,
  );

  const [type, setType] = useState("X_FOLLOW");
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [points, setPoints] = useState(0);
  const [xHandle, setXHandle] = useState("");
  const [tweetUrl, setTweetUrl] = useState("");
  const [url, setUrl] = useState("");
  const [guildId, setGuildId] = useState("");
  const [inviteUrl, setInviteUrl] = useState("");
  const [roleId, setRoleId] = useState("");
  const [instructions, setInstructions] = useState("");
  const [roles, setRoles] = useState<{ id: string; name: string }[]>([]);
  const [msg, setMsg] = useState<string | null>(null);
  const [failed, setFailed] = useState<boolean | undefined>();
  const [busy, setBusy] = useState(false);
  const [making, setMaking] = useState(false);
  const now = useNow(60_000);
  const none = data?.tasks?.length === 0;
  useEffect(() => {
    if (none) setMaking(true);
  }, [none]);

  const effectiveGuild = guildId || guilds?.connected?.[0]?.guildId || "";

  useEffect(() => {
    if (type === "DISCORD_ROLE" && effectiveGuild) {
      fetcher(`/api/${slug}/guilds/${effectiveGuild}/meta`).then((m) => setRoles(m.roles ?? []));
    }
  }, [type, effectiveGuild, slug]);

  async function create(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setMsg(null);
    const res = await fetch(`/api/${slug}/tasks`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        type,
        title,
        description,
        points: Number(points) || 0,
        config: {
          xHandle,
          tweetUrl,
          url,
          guildId: effectiveGuild,
          inviteUrl,
          roleId,
          roleName: roles.find((r) => r.id === roleId)?.name,
          instructions,
        },
      }),
    });
    const body = await res.json().catch(() => ({}));
    setFailed(!res.ok);
    setBusy(false);
    if (res.ok) {
      setTitle("");
      setDescription("");
      setXHandle("");
      setTweetUrl("");
      setUrl("");
      setInstructions("");
      setMsg(`“${title.trim()}” is live on the members’ Points page.`);
      mutate();
    } else {
      setMsg(body.error ?? "Couldn’t create the task.");
    }
  }

  async function toggle(t: Task) {
    await fetch(`/api/${slug}/tasks/${t.id}`, {
      method: "PATCH",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ active: !t.active }),
    });
    mutate();
  }

  async function remove(t: Task) {
    const yes = await confirmHold({
      title: `Delete “${t.title}”?`,
      body: "Everyone’s completions go too, and raffles stop asking for it.",
      action: "delete",
    });
    if (!yes) return;
    await fetch(`/api/${slug}/tasks/${t.id}`, { method: "DELETE" });
    mutate();
  }

  async function decide(id: string, decision: "approve" | "reject") {
    await fetch(`/api/${slug}/reviews/${id}`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ decision }),
    });
    mutateReviews();
  }

  if (data?.error)
    return (
      <>
        <PageTitle title="Tasks" />
        <Empty>You don’t have permission to manage tasks.</Empty>
      </>
    );

  const isX = type.startsWith("X_");
  const isDiscord = type.startsWith("DISCORD_");
  const waiting = reviews?.reviews ?? [];

  return (
    <>
      <PageTitle
        title="Tasks"
        subtitle="Things members do for points. Add one to a raffle and it’s needed to enter."
        action={
          <button
            type="button"
            data-magnetic
            aria-expanded={making}
            onClick={() => setMaking(!making)}
            className={`kos-focus min-h-11 ${making ? "kos-btn" : "kos-btn-primary"}`}
          >
            {making ? (
              "Close"
            ) : (
              <>
                <IconPlus strokeWidth={2.25} /> New task
              </>
            )}
          </button>
        }
      />

      <Reveal open={making}>
        <form
          onSubmit={create}
          className="mb-10 max-w-3xl space-y-6 border-t border-kos-border pb-2 pt-6"
        >
          <div>
            <p className="mb-2 text-[15px] font-semibold">
              What should they do?
            </p>
            <Choices
              label="Kind of task"
              options={TYPES}
              selected={[type]}
              onToggle={setType}
            />
          </div>
          <Field label="Name" hint="Members see this in their list.">
            {(id) => (
              <input
                id={id}
                className="kos-input min-h-11"
                placeholder="Follow @koslabs on X"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                required
              />
            )}
          </Field>

          {type === "X_FOLLOW" ? (
            <Field label="Account to follow">
              {(id) => (
                <input
                  id={id}
                  className="kos-input min-h-11"
                  placeholder="koslabs"
                  value={xHandle}
                  onChange={(e) => setXHandle(e.target.value)}
                />
              )}
            </Field>
          ) : null}
          {isX && type !== "X_FOLLOW" ? (
            <Field label="Link to the post">
              {(id) => (
                <input
                  id={id}
                  className="kos-input min-h-11"
                  placeholder="https://x.com/…/status/…"
                  value={tweetUrl}
                  onChange={(e) => setTweetUrl(e.target.value)}
                />
              )}
            </Field>
          ) : null}
          {type === "VISIT_LINK" ? (
            <Field label="Link to open">
              {(id) => (
                <input
                  id={id}
                  className="kos-input min-h-11"
                  placeholder="https://yourproject.xyz"
                  value={url}
                  onChange={(e) => setUrl(e.target.value)}
                />
              )}
            </Field>
          ) : null}
          {isDiscord ? (
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Server">
                {(id) => (
                  <select
                    id={id}
                    className="kos-input min-h-11"
                    value={effectiveGuild}
                    onChange={(e) => setGuildId(e.target.value)}
                  >
                    {(guilds?.connected ?? []).map((g) => (
                      <option key={g.guildId} value={g.guildId}>
                        {g.name}
                      </option>
                    ))}
                  </select>
                )}
              </Field>
              {type === "DISCORD_JOIN" ? (
                <Field label="Invite link">
                  {(id) => (
                    <input
                      id={id}
                      className="kos-input min-h-11"
                      placeholder="https://discord.gg/…"
                      value={inviteUrl}
                      onChange={(e) => setInviteUrl(e.target.value)}
                    />
                  )}
                </Field>
              ) : (
                <Field label="Role">
                  {(id) => (
                    <select
                      id={id}
                      className="kos-input min-h-11"
                      value={roleId}
                      onChange={(e) => setRoleId(e.target.value)}
                    >
                      <option value="">Pick a role…</option>
                      {roles.map((r) => (
                        <option key={r.id} value={r.id}>
                          {r.name}
                        </option>
                      ))}
                    </select>
                  )}
                </Field>
              )}
            </div>
          ) : null}
          {type === "MANUAL" ? (
            <Field
              label="Instructions"
              hint="What to do and what to send you as proof."
            >
              {(id) => (
                <textarea
                  id={id}
                  className="kos-input min-h-24"
                  value={instructions}
                  onChange={(e) => setInstructions(e.target.value)}
                />
              )}
            </Field>
          ) : null}

          <div className="grid gap-4 sm:grid-cols-[1fr_9rem]">
            <Field label="Extra note" hint="Optional.">
              {(id) => (
                <input
                  id={id}
                  className="kos-input min-h-11"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                />
              )}
            </Field>
            <Field label="Points">
              {(id) => (
                <input
                  id={id}
                  type="number"
                  min={0}
                  className="kos-input min-h-11"
                  value={points}
                  onChange={(e) => setPoints(Number(e.target.value))}
                />
              )}
            </Field>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <WorkButton
              busy={busy}
              failed={failed}
              busyLabel="Creating…"
              type="submit"
              className="kos-btn-primary min-h-11"
              disabled={!title.trim()}
            >
              Create task
            </WorkButton>
            {msg ? <Said bad={failed}>{msg}</Said> : null}
          </div>
        </form>
      </Reveal>

      {waiting.length > 0 ? (
        <section className="mb-10">
          <SectionTitle>
            {waiting.length === 1
              ? "1 proof to check"
              : `${waiting.length} proofs to check`}
          </SectionTitle>
          <ul className="divide-y divide-kos-border border-y border-kos-border">
            {waiting.map((r) => (
              <li
                key={r.id}
                className="flex flex-wrap items-center gap-x-3.5 gap-y-2 py-3"
              >
                <Face name={r.userName} />
                <span className="min-w-0 flex-1 basis-40">
                  <span className="block truncate font-medium">
                    {r.taskTitle}
                  </span>
                  <span className="block truncate text-sm text-kos-muted">
                    {r.userName}
                    {now === null ? "" : `, ${ago(r.submittedAt, now)}`}
                  </span>
                </span>
                <span className="flex w-full gap-2 sm:w-auto">
                  <button
                    type="button"
                    aria-label={`Approve ${r.taskTitle} from ${r.userName}`}
                    className="kos-btn-primary min-h-11 flex-1 sm:flex-none"
                    onClick={() => decide(r.id, "approve")}
                  >
                    Approve
                  </button>
                  <button
                    type="button"
                    aria-label={`Reject ${r.taskTitle} from ${r.userName}`}
                    className="kos-btn min-h-11 flex-1 sm:flex-none"
                    onClick={() => decide(r.id, "reject")}
                  >
                    Reject
                  </button>
                </span>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <section>
        <SectionTitle>Your tasks</SectionTitle>
        {!data ? (
          <Loading label="Loading tasks" />
        ) : data.tasks.length === 0 ? (
          <Empty>
            No tasks yet. The first one you create shows up on the members’
            Points page.
          </Empty>
        ) : (
          <ul className="divide-y divide-kos-border border-t border-kos-border">
            {data.tasks.map((t) => (
              <li key={t.id} className="flex items-center gap-4 py-3">
                <span
                  className={`w-14 shrink-0 text-right text-2xl font-semibold leading-none tracking-[-0.04em] sm:w-16 ${t.active && t.points > 0 ? "text-kos-primary" : "text-kos-muted"}`}
                >
                  <span className="sr-only">Points: </span>
                  <Rolling value={t.points} />
                </span>
                <span className="min-w-0 flex-1">
                  <span
                    className={`block break-words text-[17px] font-semibold leading-snug ${t.active ? "" : "text-kos-muted"}`}
                  >
                    {t.title}
                  </span>
                  <span className="block text-sm text-kos-muted">
                    {TYPES.find((x) => x.value === t.type)?.label ?? t.type},{" "}
                    done by {plural(t.verifiedCount, "member")}
                    {t.active ? "" : ", switched off"}
                  </span>
                  {t.description ? (
                    <span className="block text-sm text-kos-muted">
                      {t.description}
                    </span>
                  ) : null}
                </span>
                <Toggle
                  label={`${t.title} is on`}
                  checked={t.active}
                  onChange={() => void toggle(t)}
                />
                <RowMenu
                  label={`Actions for ${t.title}`}
                  items={[
                    {
                      label: "Delete",
                      danger: true,
                      onSelect: () => void remove(t),
                    },
                  ]}
                />
              </li>
            ))}
          </ul>
        )}
      </section>
      {reviews && waiting.length === 0 ? (
        <p className="mt-6 text-[15px] text-kos-muted">
          No proof is waiting for you.
        </p>
      ) : null}
    </>
  );
}
