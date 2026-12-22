"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { Empty } from "@/components/ui";
import { IconCheck } from "@/components/icons";
import { fetchJson } from "@/components/member/useMemberRaffles";
import {
  BUILDER_STEPS,
  EMPTY_DRAFT,
  draftFromBlueprint,
  draftPayload,
  entrySteps,
  firstProblem,
  isUntouched,
  readSavedDraft,
  savedDraftKey,
  stepProblem,
  stepSummary,
  type BuilderStep,
  type RaffleDraft,
} from "@/lib/raffle-draft";
import { useCan, useOrg } from "@/lib/org-context";
import { PERMISSIONS } from "@/lib/permissions";
import { parsePublicRaffleId } from "@/lib/raffle-share";
import { walletChainLabel } from "@/lib/wallet-validation";
import { EntryStep, PostStep, ProjectStep, ScheduleStep } from "./BuilderSteps";
import { RafflePreview } from "./RafflePreview";
import { useBuilderData, useUsualServer } from "./useBuilderData";
import { WorkButton } from "@/components/live/WorkButton";
import { Loading } from "@/components/live/Handoff";

export function RaffleBuilder() {
  const canCreate = useCan(PERMISSIONS.RAFFLE_CREATE);
  // Another source raffle starts the form again from scratch.
  const from = parsePublicRaffleId(useSearchParams().get("from") ?? "");
  if (!canCreate)
    return (
      <Empty>
        You can’t create raffles here. Ask an admin for the “Create raffles”
        permission.
      </Empty>
    );
  return <Builder key={from ?? "new"} from={from} />;
}

function Builder({ from }: { from: number | null }) {
  const org = useOrg();
  const { slug } = org;
  const router = useRouter();
  const [draft, setDraft] = useState<RaffleDraft>(EMPTY_DRAFT);
  const [step, setStep] = useState<BuilderStep>("project");
  /** Steps the team has been through, so a new form isn't full of ticks. */
  const [seen, setSeen] = useState<BuilderStep[]>([]);
  const [ready, setReady] = useState(false);
  const [restored, setRestored] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const topRef = useRef<HTMLDivElement>(null);
  const data = useBuilderData(slug, draft.guildId);

  const set = useCallback((patch: Partial<RaffleDraft>) => {
    setMessage(null);
    setDraft((current) => ({ ...current, ...patch }));
  }, []);

  // Start from a past raffle, from what was left unfinished here, or blank.
  useEffect(() => {
    let cancelled = false;
    if (from === null) {
      const saved = readSavedDraft(localStorage.getItem(savedDraftKey(slug)));
      if (saved) {
        setDraft(saved);
        setRestored(true);
      }
      setReady(true);
      return;
    }
    fetchJson(`/api/${slug}/raffles/${from}/duplicate?variant=SAME`)
      .then((body) => {
        if (cancelled) return;
        if (body.blueprint) {
          setDraft(draftFromBlueprint(body.blueprint));
          setReady(true);
        } else setMessage(body.error ?? "Couldn’t load that raffle.");
      })
      .catch(() => {
        if (!cancelled) setMessage("Couldn’t load that raffle.");
      });
    return () => {
      cancelled = true;
    };
  }, [from, slug]);

  // A copy can always be made again, so only a new raffle is kept.
  useEffect(() => {
    if (!ready || from !== null || busy) return;
    const key = savedDraftKey(slug);
    try {
      if (isUntouched(draft)) localStorage.removeItem(key);
      else localStorage.setItem(key, JSON.stringify(draft));
    } catch {
      /* Storage can be full or blocked. The form still works. */
    }
  }, [draft, ready, from, slug, busy]);

  const { meta } = data;
  useUsualServer({ ready, keep: from !== null, draft, fill: set, data });

  const index = BUILDER_STEPS.findIndex((item) => item.key === step);
  const next = BUILDER_STEPS[index + 1];
  const untouched = isUntouched(draft);

  function show(target: BuilderStep) {
    setSeen((list) => (list.includes(step) ? list : [...list, step]));
    setStep(target);
    setMessage(null);
    topRef.current?.scrollIntoView({ block: "nearest" });
  }

  function goNext() {
    const problem = stepProblem(step, draft, Date.now());
    if (problem) return setMessage(problem);
    if (next) show(next.key);
  }

  async function publish() {
    if (data.guildError) return setMessage(data.guildError);
    const missing = firstProblem(draft, Date.now());
    if (missing) {
      show(missing.step);
      return setMessage(missing.problem);
    }
    setBusy(true);
    setMessage(null);
    try {
      const response = await fetch(
        from === null
          ? `/api/${slug}/raffles`
          : `/api/${slug}/raffles/${from}/duplicate?variant=SAME`,
        {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify(draftPayload(draft)),
        },
      );
      const body = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(body.error);
      if (from === null) localStorage.removeItem(savedDraftKey(slug));
      router.push(`/${slug}/raffles/${body.id}`);
      router.refresh();
    } catch (error) {
      setBusy(false);
      setMessage(
        (error instanceof Error && error.message) ||
          "Couldn’t publish the raffle. Try again.",
      );
    }
  }

  function startOver() {
    localStorage.removeItem(savedDraftKey(slug));
    setDraft(EMPTY_DRAFT);
    setSeen([]);
    setStep("project");
    setRestored(false);
    setMessage(null);
  }

  if (!ready)
    return message ? (
      <Empty>
        {message}{" "}
        <Link
          href={`/${slug}/raffles/new`}
          className="font-medium text-kos-fg underline underline-offset-4"
        >
          Start a blank raffle
        </Link>
      </Empty>
    ) : (
      <Loading label="Loading the raffle" />
    );

  const channelName =
    meta?.channels.find((channel) => channel.id === draft.channelId)?.name ??
    null;
  const steps = entrySteps(
    draft,
    new Map(data.tasks.map((task) => [task.id, task.title])),
    (chain) => walletChainLabel(chain as never),
  );
  const stepProps = { draft, set, data, slug };

  return (
    <div ref={topRef} className="scroll-mt-24">
      <header className="flex flex-wrap items-center gap-x-4 gap-y-1">
        <h1 className="text-3xl font-semibold tracking-[-0.04em] sm:text-4xl">
          New raffle
        </h1>
        {from === null ? (
          <div className="flex min-h-11 basis-full items-center gap-4 text-sm text-kos-muted sm:basis-auto">
            <p>
              {untouched
                ? "Kept on this device as you type"
                : restored
                  ? "Picked up where you left off"
                  : "Saved on this device"}
            </p>
            {untouched ? null : (
              <button
                type="button"
                onClick={startOver}
                className="kos-focus min-h-11 rounded-lg font-medium underline-offset-4 hover:text-kos-fg hover:underline"
              >
                Start over
              </button>
            )}
          </div>
        ) : null}
      </header>

      <ol className="mt-5 grid grid-cols-4 gap-2 sm:gap-5">
        {BUILDER_STEPS.map((item, position) => {
          const current = item.key === step;
          const done =
            !current &&
            seen.includes(item.key) &&
            !stepProblem(item.key, draft, Date.now());
          return (
            <li key={item.key} className="min-w-0">
              <button
                type="button"
                onClick={() => show(item.key)}
                aria-current={current ? "step" : undefined}
                className="kos-focus flex min-h-12 w-full flex-col items-start gap-2 rounded-lg text-left sm:flex-row sm:items-center sm:gap-3"
              >
                <span
                  className={`kos-cut flex h-8 w-8 shrink-0 items-center justify-center font-semibold [--cut:7px] ${
                    current || done
                      ? "bg-kos-primary text-kos-on"
                      : "bg-kos-card text-kos-muted"
                  }`}
                >
                  {done ? (
                    <>
                      <IconCheck width={16} height={16} strokeWidth={2.75} />
                      <span className="sr-only">Done</span>
                    </>
                  ) : (
                    position + 1
                  )}
                </span>
                <span className="min-w-0 max-w-full leading-tight">
                  <span
                    className={`block text-[13px] sm:text-[15px] ${
                      current
                        ? "font-semibold"
                        : done
                          ? "font-medium"
                          : "font-medium text-kos-muted"
                    }`}
                  >
                    {item.label}
                  </span>
                  <span className="mt-0.5 hidden truncate text-sm text-kos-muted lg:block">
                    {stepSummary(item.key, draft, channelName)}
                  </span>
                </span>
              </button>
            </li>
          );
        })}
      </ol>

      {data.guildError ? (
        <p role="alert" className="mt-5 text-sm text-kos-warn">
          {data.guildError}
        </p>
      ) : null}

      <div className="mt-7 grid gap-x-12 gap-y-10 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
        <form
          noValidate
          className="min-w-0"
          onSubmit={(event) => {
            event.preventDefault();
            if (next) goNext();
            else void publish();
          }}
        >
          <div className="space-y-6">
            {step === "project" ? (
              <>
                {data.past.length > 0 ? (
                  <StartFrom past={data.past} from={from} slug={slug} />
                ) : null}
                <ProjectStep {...stepProps} />
              </>
            ) : null}
            {step === "entry" ? <EntryStep {...stepProps} /> : null}
            {step === "schedule" ? <ScheduleStep {...stepProps} /> : null}
            {step === "post" ? (
              <PostStep
                {...stepProps}
                lockedServer={from !== null}
                onGuild={(guildId) =>
                  set({
                    guildId,
                    channelId: "",
                    announceChannelId: "",
                    proofChannelId: "",
                    roles: [],
                  })
                }
              />
            ) : null}
          </div>

          <div className="sticky bottom-0 z-10 -mx-4 mt-6 border-t border-kos-border kos-bar px-4 pb-[calc(12px+env(safe-area-inset-bottom))] pt-3 sm:mx-0 sm:px-0">
            {message ? (
              <p role="alert" className="mb-2.5 text-sm text-kos-warn">
                {message}
              </p>
            ) : null}
            <div className="flex gap-3">
              {index > 0 ? (
                <button
                  type="button"
                  className="kos-btn kos-focus min-h-12"
                  onClick={() => show(BUILDER_STEPS[index - 1]!.key)}
                >
                  Back
                </button>
              ) : null}
              <WorkButton
                type="submit"
                data-magnetic
                busy={busy}
                failed={Boolean(message)}
                busyLabel="Publishing…"
                className="kos-btn-primary kos-focus min-h-12 flex-1 text-[15px] sm:flex-none sm:px-6"
              >
                {next ? `Next: ${next.label.toLowerCase()}` : "Publish raffle"}
              </WorkButton>
            </div>
          </div>
        </form>
        <RafflePreview
          draft={draft}
          steps={steps}
          orgName={org.name}
          hostName={org.user.name}
        />
      </div>
    </div>
  );
}

/** Any earlier raffle can be the starting point for the next one. */
function StartFrom({
  past,
  from,
  slug,
}: {
  past: { id: number; projectName: string; title: string }[];
  from: number | null;
  slug: string;
}) {
  const router = useRouter();
  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-2 bg-kos-card px-4 py-3">
      <label htmlFor="start-from" className="text-[15px] font-semibold">
        Start from
      </label>
      <select
        id="start-from"
        className="kos-input min-h-11 flex-1 basis-56"
        value={from ?? ""}
        onChange={(event) =>
          router.replace(
            `/${slug}/raffles/new${event.target.value ? `?from=${event.target.value}` : ""}`,
          )
        }
      >
        <option value="">A blank raffle</option>
        {from !== null && !past.some((raffle) => raffle.id === from) ? (
          <option value={from}>Raffle #{from}</option>
        ) : null}
        {past.slice(0, 40).map((raffle) => (
          <option key={raffle.id} value={raffle.id}>
            {raffle.projectName}, {raffle.title} (#{raffle.id})
          </option>
        ))}
      </select>
    </div>
  );
}
