"use client";

import useSWR from "swr";
import { useParams } from "next/navigation";
import { useMemo, useState, type CSSProperties, type ReactNode } from "react";
import { IconPlus } from "@/components/icons";
import { Empty, Figures, PageTitle, Said, StatusBadge } from "@/components/ui";
import { fmtDate, statusWord } from "@/lib/format";
import { PERMISSIONS } from "@/lib/permissions";
import { useCan } from "@/lib/org-context";
import { confirmHold } from "@/components/live/HoldDialog";
import { Loading } from "@/components/live/Handoff";
import { PickRow } from "@/components/live/PickRow";
import { Reveal } from "@/components/live/Reveal";
import { RowMenu } from "@/components/live/RowMenu";
import { WorkButton } from "@/components/live/WorkButton";
import { Field } from "@/components/team/BuilderFields";

const fetcher = (url: string) => fetch(url).then((response) => response.json());

interface TaskOption {
  id: string;
  title: string;
  type: string;
  points: number;
  active: boolean;
}

interface RaffleOption {
  id: number;
  projectName: string;
  title: string;
  status: string;
  startAt: string;
  endAt: string;
}

interface Campaign {
  id: string;
  title: string;
  description: string | null;
  status: string;
  startAt: string | null;
  endAt: string | null;
  completionPoints: number;
  enrollmentCount: number;
  completedCount: number;
  tasks: { id: string; title: string; active: boolean; required: boolean }[];
  raffles: {
    id: number;
    projectName: string;
    title: string;
    status: string;
    required: boolean;
  }[];
}

interface CampaignData {
  campaigns: Campaign[];
  tasks: TaskOption[];
  raffles: RaffleOption[];
  error?: string;
}

const EMPTY_FORM = {
  id: null as string | null,
  title: "",
  description: "",
  startAt: "",
  endAt: "",
  completionPoints: 0,
  taskIds: [] as string[],
  raffleIds: [] as number[],
};

export default function CampaignsPage() {
  const { org } = useParams<{ org: string }>();
  const canCreate = useCan(PERMISSIONS.CAMPAIGN_CREATE);
  const canEdit = useCan(PERMISSIONS.CAMPAIGN_EDIT);
  const { data, mutate } = useSWR<CampaignData>(
    `/api/${org}/campaigns`,
    fetcher,
    {
      refreshInterval: 15_000,
    },
  );
  const [form, setForm] = useState(EMPTY_FORM);
  const [making, setMaking] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const [message, setMessage] = useState("");

  const stats = useMemo(() => {
    const campaigns = data?.campaigns ?? [];
    return {
      live: campaigns.filter((campaign) => campaign.status === "LIVE").length,
      members: campaigns.reduce(
        (sum, campaign) => sum + campaign.enrollmentCount,
        0,
      ),
      completed: campaigns.reduce(
        (sum, campaign) => sum + campaign.completedCount,
        0,
      ),
    };
  }, [data]);

  function toggleTask(id: string) {
    setForm((current) => ({
      ...current,
      taskIds: current.taskIds.includes(id)
        ? current.taskIds.filter((taskId) => taskId !== id)
        : [...current.taskIds, id],
    }));
  }

  function toggleRaffle(id: number) {
    setForm((current) => ({
      ...current,
      raffleIds: current.raffleIds.includes(id)
        ? current.raffleIds.filter((raffleId) => raffleId !== id)
        : [...current.raffleIds, id],
    }));
  }

  async function save(event: { preventDefault(): void }, publish: boolean) {
    event.preventDefault();
    if (!form.title.trim()) return;
    setBusy(publish ? "publish" : "save");
    setMessage("");
    const url = form.id
      ? `/api/${org}/campaigns/${form.id}`
      : `/api/${org}/campaigns`;
    const response = await fetch(url, {
      method: form.id ? "PATCH" : "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        ...form,
        startAt: localInputToIso(form.startAt),
        endAt: localInputToIso(form.endAt),
        publish,
      }),
    });
    const body = await response.json().catch(() => ({}));
    setBusy(null);
    if (!response.ok) {
      setMessage(body.error ?? "That didn’t save. Try again.");
      return;
    }
    if (publish && form.id) {
      await perform(form.id, "publish");
      return;
    }
    setMessage(
      form.id
        ? "Campaign updated."
        : publish
          ? "Campaign published."
          : "Draft saved.",
    );
    setForm(EMPTY_FORM);
    setMaking(false);
    await mutate();
  }

  async function perform(
    id: string,
    action: "publish" | "end" | "cancel",
    reset = true,
  ) {
    if (
      (action === "end" || action === "cancel") &&
      !(await confirmHold({
        title: `${action === "end" ? "End" : "Cancel"} this campaign?`,
        action: `${action} the campaign`,
        keep: "Keep it",
      }))
    )
      return;
    setBusy(`${action}:${id}`);
    setMessage("");
    const response = await fetch(`/api/${org}/campaigns/${id}`, {
      method: "PATCH",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ action }),
    });
    const body = await response.json().catch(() => ({}));
    setBusy(null);
    setMessage(
      response.ok
        ? `Campaign ${action === "publish" ? "published" : action === "end" ? "ended" : "cancelled"}.`
        : (body.error ?? "That didn’t work. Try again."),
    );
    if (response.ok && reset) {
      setForm(EMPTY_FORM);
      setMaking(false);
    }
    await mutate();
  }

  function edit(campaign: Campaign) {
    setForm({
      id: campaign.id,
      title: campaign.title,
      description: campaign.description ?? "",
      startAt: toLocalInput(campaign.startAt),
      endAt: toLocalInput(campaign.endAt),
      completionPoints: campaign.completionPoints,
      taskIds: campaign.tasks.map((task) => task.id),
      raffleIds: campaign.raffles.map((raffle) => raffle.id),
    });
    setMessage("");
    setMaking(true);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  async function remove(campaign: Campaign) {
    const yes = await confirmHold({
      title: `Delete “${campaign.title}”?`,
      action: "delete",
    });
    if (!yes) return;
    setBusy(`delete:${campaign.id}`);
    const response = await fetch(`/api/${org}/campaigns/${campaign.id}`, {
      method: "DELETE",
    });
    const body = await response.json().catch(() => ({}));
    setBusy(null);
    setMessage(
      response.ok
        ? "Campaign deleted."
        : (body.error ?? "That didn’t work. Try again."),
    );
    if (response.ok) await mutate();
  }

  const formOpen = canCreate ? making : Boolean(canEdit && form.id);
  const over = (status: string) => ["ENDED", "CANCELLED"].includes(status);

  return (
    <>
      <PageTitle
        title="Campaigns"
        subtitle="Put tasks and raffles together, and give a bonus for finishing them all."
        action={
          canCreate && !data?.error ? (
            <button
              type="button"
              data-magnetic
              aria-expanded={formOpen}
              onClick={() => {
                if (making) setForm(EMPTY_FORM);
                setMessage("");
                setMaking(!making);
              }}
              className={`kos-focus min-h-11 ${making ? "kos-btn" : "kos-btn-primary"}`}
            >
              {making ? (
                "Close"
              ) : (
                <>
                  <IconPlus strokeWidth={2.25} /> New campaign
                </>
              )}
            </button>
          ) : null
        }
      />

      {data?.error ? (
        <Empty>{data.error}</Empty>
      ) : (
        <>
          {canCreate || canEdit ? (
            <Reveal open={formOpen} focus>
              <form
                onSubmit={(event) => save(event, false)}
                className="mb-10 border-t border-kos-border pb-2 pt-6"
              >
                <h2 className="text-xl font-semibold tracking-[-0.02em]">
                  {form.id ? "Edit campaign" : "New campaign"}
                </h2>
                <div className="mt-5 grid gap-x-14 gap-y-9 xl:grid-cols-[1fr_1.15fr]">
                  <div className="space-y-5">
                    <Field label="Name">
                      {(id) => (
                        <input
                          id={id}
                          className="kos-input min-h-11"
                          value={form.title}
                          onChange={(event) =>
                            setForm({ ...form, title: event.target.value })
                          }
                          placeholder="Orbit week"
                          maxLength={120}
                          required
                        />
                      )}
                    </Field>
                    <Field
                      label="What is it about?"
                      hint="Optional. Members read this before they join."
                    >
                      {(id) => (
                        <textarea
                          id={id}
                          className="kos-input min-h-24"
                          value={form.description}
                          onChange={(event) =>
                            setForm({
                              ...form,
                              description: event.target.value,
                            })
                          }
                          maxLength={1000}
                        />
                      )}
                    </Field>
                    <div className="grid gap-4 sm:grid-cols-2">
                      <Field label="Starts" hint="Empty means right away.">
                        {(id) => (
                          <input
                            id={id}
                            className="kos-input min-h-11"
                            type="datetime-local"
                            value={form.startAt}
                            onChange={(event) =>
                              setForm({ ...form, startAt: event.target.value })
                            }
                          />
                        )}
                      </Field>
                      <Field label="Ends" hint="Empty means no end.">
                        {(id) => (
                          <input
                            id={id}
                            className="kos-input min-h-11"
                            type="datetime-local"
                            value={form.endAt}
                            onChange={(event) =>
                              setForm({ ...form, endAt: event.target.value })
                            }
                          />
                        )}
                      </Field>
                    </div>
                    <Field
                      label="Points for finishing"
                      hint="On top of the points each task gives."
                      className="sm:max-w-[calc(50%-0.5rem)]"
                    >
                      {(id) => (
                        <input
                          id={id}
                          className="kos-input min-h-11"
                          type="number"
                          min={0}
                          max={1_000_000}
                          value={form.completionPoints}
                          onChange={(event) =>
                            setForm({
                              ...form,
                              completionPoints: Number(event.target.value),
                            })
                          }
                        />
                      )}
                    </Field>
                  </div>
                  <div className="grid content-start gap-x-10 gap-y-7 md:grid-cols-2">
                    <StepPicker
                      title="Tasks to do"
                      picked={form.taskIds.length}
                      empty="You have no tasks yet. Make one on the Tasks page."
                    >
                      {(data?.tasks ?? []).map((task) => (
                        <PickRow
                          key={task.id}
                          checked={form.taskIds.includes(task.id)}
                          onChange={() => toggleTask(task.id)}
                          title={task.title}
                          hint={`${statusWord(task.type)}, +${task.points}${task.active ? "" : ", paused"}`}
                        />
                      ))}
                    </StepPicker>
                    <StepPicker
                      title="Raffles to enter"
                      picked={form.raffleIds.length}
                      empty="You have no raffles yet."
                    >
                      {(data?.raffles ?? []).map((raffle) => (
                        <PickRow
                          key={raffle.id}
                          checked={form.raffleIds.includes(raffle.id)}
                          onChange={() => toggleRaffle(raffle.id)}
                          title={raffle.projectName}
                          hint={`${raffle.title}, ${raffle.status.toLowerCase()}`}
                        />
                      ))}
                    </StepPicker>
                  </div>
                </div>

                <div className="mt-7 flex flex-wrap items-center gap-3">
                  <WorkButton
                    busy={busy === "publish"}
                    busyLabel="Publishing…"
                    className="kos-btn-primary min-h-11"
                    disabled={busy !== null || !form.title.trim()}
                    onClick={(event) => void save(event, true)}
                  >
                    Publish
                  </WorkButton>
                  <WorkButton
                    type="submit"
                    busy={busy === "save"}
                    busyLabel="Saving…"
                    className="kos-btn min-h-11"
                    disabled={busy !== null || !form.title.trim()}
                  >
                    {form.id ? "Save changes" : "Save as draft"}
                  </WorkButton>
                  {form.id ? (
                    <button
                      type="button"
                      className="kos-focus min-h-11 rounded-lg px-2 text-[15px] font-medium text-kos-muted hover:text-kos-fg"
                      onClick={() => {
                        setForm(EMPTY_FORM);
                        setMaking(false);
                      }}
                    >
                      Stop editing
                    </button>
                  ) : null}
                  {message && formOpen ? <Said>{message}</Said> : null}
                </div>
              </form>
            </Reveal>
          ) : null}
          {message && !formOpen ? (
            <p className="mb-6">
              <Said>{message}</Said>
            </p>
          ) : null}

          <Figures
            items={[
              { label: "Running", value: data ? stats.live : undefined },
              { label: "Members in", value: data ? stats.members : undefined },
              { label: "Finished", value: data ? stats.completed : undefined },
            ]}
          />

          {!data ? (
            <Loading label="Loading campaigns" />
          ) : data.campaigns.length === 0 ? (
            <Empty>
              No campaigns yet. Pick a few tasks and a raffle, and members do
              them as one journey.
            </Empty>
          ) : (
            <ul className="divide-y divide-kos-border border-b border-kos-border">
              {data.campaigns.map((campaign) => (
                <li key={campaign.id} className="py-7 first:pt-0">
                  <div className="flex items-start gap-3">
                    <div className="min-w-0 flex-1">
                      <StatusBadge status={campaign.status} />
                      <h2 className="mt-1 break-words text-2xl font-semibold leading-tight tracking-[-0.03em]">
                        {campaign.title}
                      </h2>
                      {campaign.description ? (
                        <p className="mt-1.5 line-clamp-3 max-w-2xl text-[15px] leading-relaxed text-kos-muted">
                          {campaign.description}
                        </p>
                      ) : null}
                    </div>
                    {canEdit ? (
                      <div className="flex shrink-0 items-center gap-1">
                        {campaign.status === "DRAFT" ? (
                          <WorkButton
                            busy={busy === `publish:${campaign.id}`}
                            busyLabel="Publishing…"
                            className="kos-btn-primary min-h-11"
                            disabled={busy !== null}
                            onClick={() => perform(campaign.id, "publish")}
                          >
                            Publish
                          </WorkButton>
                        ) : null}
                        <RowMenu
                          label={`Actions for ${campaign.title}`}
                          items={[
                            !over(campaign.status) && {
                              label: "Edit",
                              onSelect: () => edit(campaign),
                            },
                            ["SCHEDULED", "LIVE"].includes(campaign.status) && {
                              label: "End now",
                              disabled: busy !== null,
                              onSelect: () => void perform(campaign.id, "end"),
                            },
                            !over(campaign.status) && {
                              label: "Cancel campaign",
                              disabled: busy !== null,
                              onSelect: () =>
                                void perform(campaign.id, "cancel"),
                            },
                            ["DRAFT", "CANCELLED"].includes(campaign.status) &&
                              campaign.enrollmentCount === 0 && {
                                label: "Delete",
                                danger: true,
                                disabled: busy !== null,
                                onSelect: () => void remove(campaign),
                              },
                          ]}
                        />
                      </div>
                    ) : null}
                  </div>
                  <Journey campaign={campaign} />
                  <div className="mt-5 flex flex-wrap items-center gap-x-8 gap-y-2 text-[15px]">
                    <span className="flex items-center gap-3">
                      <span
                        aria-hidden
                        className="kos-share w-28"
                        style={
                          {
                            "--share": campaign.enrollmentCount
                              ? `${(campaign.completedCount / campaign.enrollmentCount) * 100}%`
                              : "0%",
                          } as CSSProperties
                        }
                      >
                        <span />
                      </span>
                      <span className="tabular-nums">
                        {campaign.enrollmentCount === 0
                          ? "Nobody has joined yet"
                          : `${campaign.completedCount} of ${campaign.enrollmentCount} finished`}
                      </span>
                    </span>
                    <span className="text-kos-muted">{timing(campaign)}</span>
                    {campaign.completionPoints > 0 ? (
                      <span className="text-kos-muted">
                        +{campaign.completionPoints} for finishing
                      </span>
                    ) : null}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </>
      )}
    </>
  );
}

/** The steps in order, joined by a line, like stops on a route. */
function Journey({ campaign }: { campaign: Campaign }) {
  const steps = [
    ...campaign.tasks.map((task) => ({
      key: `task-${task.id}`,
      name: task.title,
      kind: task.active ? "Task" : "Task, paused",
      raffle: false,
    })),
    ...campaign.raffles.map((raffle) => ({
      key: `raffle-${raffle.id}`,
      name: raffle.projectName,
      kind: `Raffle, ${raffle.status.toLowerCase()}`,
      raffle: true,
    })),
  ];
  if (steps.length === 0)
    return (
      <p className="mt-4 text-[15px] text-kos-warn">
        No steps yet. Edit it to add tasks or raffles.
      </p>
    );
  return (
    <ol className="mt-5 grid gap-x-6 gap-y-3 sm:flex sm:flex-wrap">
      {steps.map((step, index) => (
        <li
          key={step.key}
          className="group/step relative flex min-w-0 items-center gap-3 sm:max-w-[15rem]"
        >
          {index > 0 ? (
            <span
              aria-hidden
              className="absolute -top-3 left-[17px] h-3 w-px bg-kos-border sm:-left-5 sm:top-1/2 sm:h-px sm:w-4"
            />
          ) : null}
          <span
            className={`flex h-9 w-9 shrink-0 items-center justify-center text-[15px] font-semibold tabular-nums ${step.raffle ? "kos-cut bg-kos-primary text-kos-on [--cut:7px]" : "rounded-full bg-kos-card"}`}
          >
            {index + 1}
          </span>
          <span className="min-w-0">
            <span className="block truncate text-[15px] font-medium leading-tight">
              {step.name}
            </span>
            <span className="block text-sm text-kos-muted">{step.kind}</span>
          </span>
        </li>
      ))}
    </ol>
  );
}

function StepPicker({
  title,
  picked,
  empty,
  children,
}: {
  title: string;
  picked: number;
  empty: string;
  children: ReactNode[];
}) {
  return (
    <fieldset className="min-w-0">
      <legend className="mb-1.5 text-[15px] font-semibold">
        {title}
        {picked > 0 ? (
          <span className="ml-2 font-normal text-kos-muted">
            {picked} picked
          </span>
        ) : null}
      </legend>
      {children.length > 0 ? (
        <div className="max-h-80 overflow-y-auto overscroll-contain px-2.5">
          {children}
        </div>
      ) : (
        <p className="text-[15px] text-kos-muted">{empty}</p>
      )}
    </fieldset>
  );
}

function timing(campaign: Campaign): string {
  const start = campaign.startAt ? fmtDate(campaign.startAt) : null;
  const end = campaign.endAt ? fmtDate(campaign.endAt) : null;
  if (start && end) return `${start} to ${end}`;
  if (start) return `From ${start}, no end`;
  if (end) return `Until ${end}`;
  return "No fixed dates";
}

function toLocalInput(value: string | null) {
  if (!value) return "";
  const date = new Date(value);
  const local = new Date(date.getTime() - date.getTimezoneOffset() * 60_000);
  return local.toISOString().slice(0, 16);
}

function localInputToIso(value: string) {
  return value ? new Date(value).toISOString() : null;
}
