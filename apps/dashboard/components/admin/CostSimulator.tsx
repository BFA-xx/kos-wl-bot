"use client";

import { useState, type ReactNode } from "react";
import { WorkButton } from "@/components/live/WorkButton";
import { Field } from "@/components/team/BuilderFields";
import { Figures, Said, SectionTitle } from "@/components/ui";
import { plural } from "@/lib/format";

/**
 * Pre-flight cost estimate for a raffle.
 *
 * Runs server-side through the same pricing table the verifier bills against,
 * so the projection and the real spend cannot drift apart in code — only in
 * assumptions, which are printed alongside the number.
 */

interface SimLine {
  label: string;
  requests: number;
  estimatedCostUsd: number;
}

interface SimResult {
  withCaching: {
    lines: SimLine[];
    requests: number;
    estimatedCostUsd: number;
    costPerParticipantUsd: number;
  };
  withoutCaching: { requests: number; estimatedCostUsd: number };
  estimatedSavingsUsd: number;
  assumptions: string[];
}

const PRESETS = [100, 500, 1000, 10000];

export function CostSimulator({
  pricing,
}: {
  pricing: Record<string, number>;
}) {
  const [participants, setParticipants] = useState(500);
  const [followTasks, setFollowTasks] = useState(1);
  const [likeTasks, setLikeTasks] = useState(0);
  const [repostTasks, setRepostTasks] = useState(0);
  const [winnerCount, setWinnerCount] = useState(10);
  const [result, setResult] = useState<SimResult | null>(null);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);

  async function run() {
    setBusy(true);
    try {
      const res = await fetch("/api/admin/x-costs/simulate", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          participants,
          followTasks,
          likeTasks,
          repostTasks,
          winnerCount,
        }),
      });
      setFailed(!res.ok);
      setResult(res.ok ? await res.json() : null);
    } catch {
      setFailed(true);
    } finally {
      setBusy(false);
    }
  }

  const usd = (n: number) => `$${n.toFixed(n < 1 ? 4 : 2)}`;

  const parts: [string, number, (count: number) => void][] = [
    ["People entering", participants, setParticipants],
    ["Follow tasks", followTasks, setFollowTasks],
    ["Like tasks", likeTasks, setLikeTasks],
    ["Repost tasks", repostTasks, setRepostTasks],
    ["Winners", winnerCount, setWinnerCount],
  ];

  return (
    <section className="mt-14 border-t border-kos-border pt-8">
      <SectionTitle>What would a raffle cost?</SectionTitle>
      <p className="-mt-1 mb-6 max-w-2xl text-[15px] text-kos-muted">
        Likes and reposts cost far more than follows, because X charges for
        everyone who liked the post, not only the people entering.
      </p>

      <form
        onSubmit={(event) => {
          event.preventDefault();
          void run();
        }}
      >
        <div
          role="group"
          aria-label="Quick numbers of people"
          className="mb-5 flex flex-wrap gap-2"
        >
          {PRESETS.map((count) => (
            <button
              key={count}
              type="button"
              aria-pressed={participants === count}
              onClick={() => setParticipants(count)}
              className={`kos-focus min-h-11 rounded-xl px-4 text-[15px] font-medium tabular-nums transition-colors ${
                participants === count
                  ? "bg-kos-primary text-kos-on"
                  : "bg-kos-card hover:bg-white/10"
              }`}
            >
              {count.toLocaleString("en-US")} people
            </button>
          ))}
        </div>
        <div className="grid grid-cols-2 gap-x-5 gap-y-4 sm:grid-cols-3 lg:grid-cols-5">
          {parts.map(([label, value, change]) => (
            <Field key={label} label={label}>
              {(id) => (
                <input
                  id={id}
                  type="number"
                  min={0}
                  inputMode="numeric"
                  value={value}
                  onChange={(e) =>
                    change(Math.max(0, Number(e.target.value) || 0))
                  }
                  className="kos-input min-h-12 tabular-nums"
                />
              )}
            </Field>
          ))}
        </div>
        <div className="mt-5 flex flex-wrap items-center gap-4">
          <WorkButton
            type="submit"
            busy={busy}
            failed={failed}
            busyLabel="Working it out…"
            className="kos-btn-primary min-h-12 px-7 text-base"
          >
            Work it out
          </WorkButton>
          {failed ? <Said bad>That didn’t work. Try again.</Said> : null}
        </div>
      </form>

      {result ? (
        <div className="mt-9">
          <Figures
            className="mb-7"
            items={[
              {
                label: "About",
                value: usd(result.withCaching.estimatedCostUsd),
                tone: "hot",
              },
              {
                label: "Each person",
                value: usd(result.withCaching.costPerParticipantUsd),
              },
              { label: "Checks with X", value: result.withCaching.requests },
            ]}
          />
          <div className="grid gap-x-14 gap-y-7 lg:grid-cols-2">
            <dl className="divide-y divide-kos-border border-y border-kos-border">
              {result.withCaching.lines.map((line) => (
                <Line
                  key={line.label}
                  label={line.label}
                  about={plural(line.requests, "check")}
                >
                  {usd(line.estimatedCostUsd)}
                </Line>
              ))}
              <Line label="Asking X every time instead">
                {usd(result.withoutCaching.estimatedCostUsd)}
              </Line>
              <Line label="Saved by remembering answers">
                <span className="text-kos-ok">
                  {usd(result.estimatedSavingsUsd)}
                </span>
              </Line>
            </dl>
            <div>
              <p className="text-[15px] font-semibold">This assumes</p>
              <ul className="mt-1.5 list-disc space-y-1 pl-5 text-[15px] text-kos-muted">
                {result.assumptions.map((assumption) => (
                  <li key={assumption}>{assumption}</li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      ) : null}

      <p className="mt-6 text-sm text-kos-muted">
        Prices used: {usd(pricing.USER_READ ?? 0)} for a person and{" "}
        {usd(pricing.POST_READ ?? 0)} for a post. Change them with{" "}
        <code className="font-mono">X_PRICE_*</code>.
      </p>
    </section>
  );
}

function Line({
  label,
  about,
  children,
}: {
  label: string;
  about?: string;
  children: ReactNode;
}) {
  return (
    <div className="flex items-baseline justify-between gap-4 py-3">
      <dt className="min-w-0">
        {label}
        {about ? (
          <span className="ml-2 text-sm text-kos-muted">{about}</span>
        ) : null}
      </dt>
      <dd className="shrink-0 font-semibold tabular-nums">{children}</dd>
    </div>
  );
}
