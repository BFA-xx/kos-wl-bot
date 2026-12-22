"use client";

import Link from "next/link";
import useSWR from "swr";
import { useState, type CSSProperties } from "react";
import { Crest } from "@/components/Face";
import { IconCheck } from "@/components/icons";
import { Loading } from "@/components/live/Handoff";
import { WorkButton } from "@/components/live/WorkButton";
import { useNow } from "@/components/member/useMemberRaffles";
import { Empty, PageTitle, Segmented } from "@/components/ui";
import { plural } from "@/lib/format";
import { dayAndTime } from "@/lib/member-raffles";
import { lowerDay } from "@/lib/team-needs";

const fetcher = (url: string) => fetch(url).then((response) => response.json());

interface CampaignStep {
  id: string;
  kind: "TASK" | "RAFFLE";
  sourceId: string;
  title: string;
  description: string | null;
  required: boolean;
  done: boolean;
  active: boolean;
  points: number;
  actionUrl: string | null;
  rafflePath: string | null;
}

interface CampaignRow {
  id: string;
  title: string;
  description: string | null;
  status: string;
  startAt: string | null;
  endAt: string | null;
  completionPoints: number;
  org: { id: string; slug: string; name: string; logoUrl: string | null };
  enrollment: {
    status: string;
    joinedAt: string;
    completedAt: string | null;
  } | null;
  progress: {
    done: number;
    total: number;
    requiredDone: number;
    requiredTotal: number;
    complete: boolean;
  } | null;
  steps: CampaignStep[];
}

interface CampaignResponse {
  campaigns: CampaignRow[];
  error?: string;
}

export default function MemberCampaignsPage() {
  const { data, mutate } = useSWR<CampaignResponse>(
    "/api/me/campaigns",
    fetcher,
    {
      refreshInterval: 15_000,
    },
  );
  const [busy, setBusy] = useState<string | null>(null);
  const now = useNow(60_000);
  const [messages, setMessages] = useState<Record<string, string>>({});

  const [view, setView] = useState<View>("all");
  const all = data?.campaigns ?? [];
  const mine = all.filter((campaign) => campaign.enrollment);
  const done = all.filter(isDone);
  const campaigns = view === "mine" ? mine : view === "done" ? done : all;

  async function join(campaign: CampaignRow) {
    setBusy(campaign.id);
    const response = await fetch(`/api/me/campaigns/${campaign.id}/join`, {
      method: "POST",
    });
    const body = await response.json().catch(() => ({}));
    setBusy(null);
    setMessages((current) => ({
      ...current,
      [campaign.id]: response.ok
        ? "You’re in. Steps you had already done count."
        : (body.error ?? "Couldn’t join. Try again."),
    }));
    await mutate();
  }

  async function sync(campaign: CampaignRow) {
    setBusy(campaign.id);
    const response = await fetch(`/api/me/campaigns/${campaign.id}/sync`, {
      method: "POST",
    });
    const body = await response.json().catch(() => ({}));
    setBusy(null);
    setMessages((current) => ({
      ...current,
      [campaign.id]: response.ok
        ? body.result?.completedNow
          ? `All done${body.result.awardedPoints ? `, +${body.result.awardedPoints} points` : ""}!`
          : "Up to date."
        : (body.error ?? "Couldn’t check. Try again."),
    }));
    await mutate();
  }

  async function openTask(campaign: CampaignRow, step: CampaignStep) {
    if (step.actionUrl)
      window.open(step.actionUrl, "_blank", "noopener,noreferrer");
    if (!step.actionUrl) return;
    await fetch(`/api/me/tasks/${step.sourceId}/click`, { method: "POST" });
    setMessages((current) => ({
      ...current,
      [campaign.id]: "Come back and confirm once you’ve done it.",
    }));
  }

  async function verifyTask(campaign: CampaignRow, step: CampaignStep) {
    setBusy(step.id);
    const response = await fetch(`/api/me/tasks/${step.sourceId}/complete`, {
      method: "POST",
    });
    const body = await response.json().catch(() => ({}));
    if (response.ok)
      await fetch(`/api/me/campaigns/${campaign.id}/sync`, { method: "POST" });
    setBusy(null);
    setMessages((current) => ({
      ...current,
      [campaign.id]: response.ok
        ? (body.reason ?? "That step is done.")
        : (body.reason ?? body.error ?? "We couldn’t confirm that yet."),
    }));
    await mutate();
  }

  return (
    <>
      <PageTitle
        title="Campaigns"
        subtitle="A few steps from one community, with extra points for doing them all."
        action={
          <Link href="/me/points" className="kos-btn min-h-11">
            My points
          </Link>
        }
      />

      {data?.error ? (
        <Empty>{data.error}</Empty>
      ) : !data ? (
        <Loading label="Loading campaigns" rows={3} />
      ) : all.length === 0 ? (
        <Empty>
          No community has a campaign right now. New ones show up here.
        </Empty>
      ) : (
        <>
          <div className="mb-8">
            <Segmented
              value={view}
              onChange={setView}
              options={[
                { key: "all", label: `All (${all.length})` },
                { key: "mine", label: `Joined (${mine.length})` },
                { key: "done", label: `Finished (${done.length})` },
              ]}
            />
          </div>
          {campaigns.length === 0 ? (
            <Empty>
              {view === "mine"
                ? "You haven’t joined a campaign yet."
                : "You haven’t finished one yet."}
            </Empty>
          ) : (
            <div className="space-y-14">
              {campaigns.map((campaign) => (
                <CampaignPart
                  key={campaign.id}
                  campaign={campaign}
                  now={now}
                  busy={busy}
                  message={messages[campaign.id]}
                  onJoin={() => void join(campaign)}
                  onCheck={() => void sync(campaign)}
                  onOpen={(step) => void openTask(campaign, step)}
                  onConfirm={(step) => void verifyTask(campaign, step)}
                />
              ))}
            </div>
          )}
        </>
      )}
    </>
  );
}

type View = "all" | "mine" | "done";

const isDone = (campaign: CampaignRow) =>
  campaign.enrollment?.status === "COMPLETED";

function timing(campaign: CampaignRow, now: number | null): string {
  if (now === null) return "";
  if (campaign.status === "SCHEDULED")
    return campaign.startAt
      ? `Opens ${lowerDay(dayAndTime(campaign.startAt, now))}`
      : "Opens soon";
  if (campaign.status === "ENDED") return "It has ended";
  return campaign.endAt
    ? `Ends ${lowerDay(dayAndTime(campaign.endAt, now))}`
    : "No end date";
}

function CampaignPart({
  campaign,
  now,
  busy,
  message,
  onJoin,
  onCheck,
  onOpen,
  onConfirm,
}: {
  campaign: CampaignRow;
  now: number | null;
  busy: string | null;
  message?: string;
  onJoin: () => void;
  onCheck: () => void;
  onOpen: (step: CampaignStep) => void;
  onConfirm: (step: CampaignStep) => void;
}) {
  const joined = Boolean(campaign.enrollment);
  const finished = isDone(campaign);
  const open = campaign.status === "LIVE";
  const total = campaign.progress?.total ?? campaign.steps.length;
  const did = campaign.progress?.done ?? 0;
  const working = busy === campaign.id;
  return (
    <article className="grid gap-x-14 gap-y-6 border-t border-kos-border pt-8 lg:grid-cols-[1fr_1.2fr]">
      <header className="min-w-0">
        <p className="flex items-center gap-2.5 text-[15px] text-kos-muted">
          <Crest
            name={campaign.org.name}
            src={campaign.org.logoUrl}
            className="h-7 w-7 [--cut:6px]"
          />
          <span className="truncate">{campaign.org.name}</span>
        </p>
        <h2 className="mt-3 break-words text-3xl font-semibold leading-[1.02] tracking-[-0.045em] sm:text-4xl">
          {campaign.title}
        </h2>
        {campaign.description ? (
          <p className="mt-3 max-w-lg text-[15px] text-kos-muted">
            {campaign.description}
          </p>
        ) : null}
        <p className="mt-3 text-[15px]">
          {timing(campaign, now)}
          {campaign.completionPoints > 0 ? (
            <span className="text-kos-muted">
              {now === null ? "" : ". "}
              {plural(campaign.completionPoints, "extra point")} when you finish
            </span>
          ) : null}
        </p>

        {joined ? (
          <div className="mt-6 max-w-lg">
            <span
              aria-hidden
              className="kos-share !h-2.5"
              style={
                {
                  "--share": `${total ? (did / total) * 100 : 0}%`,
                } as CSSProperties
              }
            >
              <span />
            </span>
            <p className="mt-2 text-[15px] font-medium">
              {finished
                ? "You finished this one"
                : `${did} of ${plural(total, "step")} done`}
            </p>
          </div>
        ) : null}

        <div className="mt-5 flex flex-wrap items-center gap-x-4 gap-y-2">
          {!joined && open ? (
            <WorkButton
              type="button"
              busy={working}
              busyLabel="Joining…"
              className="kos-btn-primary min-h-12 px-7 text-base"
              data-magnetic
              onClick={onJoin}
            >
              Join
            </WorkButton>
          ) : null}
          {joined && open && !finished ? (
            <WorkButton
              type="button"
              busy={working}
              busyLabel="Checking…"
              className="kos-btn min-h-11"
              onClick={onCheck}
            >
              Check my steps
            </WorkButton>
          ) : null}
          {message ? (
            <p role="status" className="text-[15px] text-kos-muted">
              {message}
            </p>
          ) : null}
        </div>
      </header>

      <ol className="relative">
        {campaign.steps.map((step, index) => (
          <CampaignLine
            key={step.id}
            step={step}
            number={index + 1}
            last={index === campaign.steps.length - 1}
            act={joined && open && !step.done}
            busy={busy === step.id}
            onOpen={() => onOpen(step)}
            onConfirm={() => onConfirm(step)}
          />
        ))}
      </ol>
    </article>
  );
}

function CampaignLine({
  step,
  number,
  last,
  act,
  busy,
  onOpen,
  onConfirm,
}: {
  step: CampaignStep;
  number: number;
  last: boolean;
  act: boolean;
  busy: boolean;
  onOpen: () => void;
  onConfirm: () => void;
}) {
  const says = [
    step.kind === "TASK"
      ? step.points > 0
        ? `+${step.points} points`
        : null
      : "Enter this raffle",
    step.required ? null : "optional",
  ]
    .filter(Boolean)
    .join(", ");
  return (
    <li className="relative flex gap-4 pb-6 last:pb-0">
      {last ? null : (
        <span
          aria-hidden
          className={`absolute bottom-0 left-[17px] top-9 w-0.5 ${step.done ? "bg-kos-primary" : "bg-kos-border"}`}
        />
      )}
      <span
        className={`relative flex h-9 w-9 shrink-0 items-center justify-center text-[15px] font-semibold tabular-nums ${
          step.done
            ? "kos-cut kos-pop bg-kos-primary text-kos-on [--cut:7px]"
            : "rounded-full bg-kos-card"
        }`}
      >
        {step.done ? (
          <IconCheck width={18} height={18} strokeWidth={2.5} />
        ) : (
          number
        )}
      </span>
      <div className="flex min-w-0 flex-1 flex-wrap items-start gap-x-4 gap-y-2.5 pt-1">
        <div className="min-w-0 flex-1 basis-40">
          <p
            className={`break-words font-medium leading-snug ${step.done ? "text-kos-muted" : ""}`}
          >
            {step.title}
            {step.done ? <span className="sr-only">, done</span> : null}
          </p>
          {says ? <p className="text-sm text-kos-muted">{says}</p> : null}
        </div>
        {!act ? null : step.kind === "RAFFLE" && step.rafflePath ? (
          <Link href={step.rafflePath} className="kos-btn-primary min-h-11">
            Open raffle
          </Link>
        ) : (
          <span className="flex gap-2">
            {step.actionUrl ? (
              <button
                type="button"
                className="kos-btn min-h-11"
                onClick={onOpen}
              >
                Open
              </button>
            ) : null}
            <WorkButton
              type="button"
              busy={busy}
              busyLabel="Checking…"
              className="kos-btn-primary min-h-11"
              onClick={onConfirm}
            >
              Confirm
            </WorkButton>
          </span>
        )}
      </div>
    </li>
  );
}
