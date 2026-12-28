import type { CSSProperties } from "react";
import { prisma } from "@/lib/db";
import { guardAdmin } from "@/lib/admin-guard";
import {
  FOLLOW_CHECKS_FLAG,
  followChecksOn,
  xCostOverview,
  xRaffleCosts,
  xSweepConfigured,
  xVerifyConfigured,
} from "@kos/db";
import { AmountBars } from "@/components/admin/AmountBars";
import {
  Empty,
  Figures,
  PageTitle,
  SectionTitle,
  TableShell,
} from "@/components/ui";
import { plural } from "@/lib/format";
import { CostSimulator } from "@/components/admin/CostSimulator";
import { FollowCheckSwitch } from "@/components/admin/FollowCheckSwitch";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const usd = (n: number) => `$${n.toFixed(n < 1 ? 4 : 2)}`;
const pct = (n: number) => `${Math.round(n * 100)}%`;

const OPERATION_LABELS: Record<string, string> = {
  follow_check: "Checking follows",
  engager_sweep_page: "Checking likes and reposts",
  post_metrics: "Counting likes and reposts",
  token_refresh: "Renewing X sign-ins",
};

export default async function AdminXCostsPage() {
  await guardAdmin();

  const [overview, raffles, followsOn] = await Promise.all([
    xCostOverview(prisma),
    xRaffleCosts(prisma),
    followChecksOn(prisma),
  ]);

  const checks = xSweepConfigured()
    ? followsOn
      ? "follows, likes and reposts"
      : "likes and reposts"
    : followsOn
      ? "follows only"
      : "nothing right now";
  const { allTime, budget } = overview;

  return (
    <>
      <PageTitle
        title="X costs"
        subtitle={`What checking X tasks costs. Mazli checks ${checks}.`}
      />

      <FollowCheckSwitch
        flag={FOLLOW_CHECKS_FLAG}
        initial={followsOn}
        ready={xVerifyConfigured()}
      />

      <section className="mb-10">
        <p className="text-[clamp(3.5rem,11vw,7rem)] font-semibold leading-[0.9] tracking-[-0.06em] tabular-nums">
          {usd(allTime.estimatedCostUsd)}
        </p>
        <p className="mt-3 max-w-2xl text-[15px] text-kos-muted">
          Our own estimate for all time. X doesn’t tell us the real bill, so
          its Developer Console has the last word. If the two drift apart,
          correct the prices with the{" "}
          <code className="font-mono text-sm">X_PRICE_*</code> settings.
        </p>
      </section>

      <Figures
        items={[
          { label: "Checks today", value: overview.today.requests },
          { label: "Checks this week", value: overview.week.requests },
          { label: "For each person", value: usd(overview.estimatedCostPerUserUsd) },
          { label: "Answered for free", value: pct(allTime.cacheHitRate) },
        ]}
      />

      <div className="grid gap-x-14 gap-y-12 lg:grid-cols-2">
        <section className="min-w-0">
          <SectionTitle>This month’s limit</SectionTitle>
          {budget.budget ? (
            <>
              <p className="text-3xl font-semibold tracking-[-0.04em] tabular-nums">
                {budget.reads.toLocaleString("en-US")}
                <span className="ml-2 text-lg font-medium tracking-normal text-kos-muted">
                  of {budget.budget.toLocaleString("en-US")} checks
                </span>
              </p>
              <span
                aria-hidden
                className="kos-share mt-3 !h-2.5"
                style={
                  {
                    "--share": `${Math.min(100, (budget.reads / budget.budget) * 100)}%`,
                  } as CSSProperties
                }
              >
                <span />
              </span>
            </>
          ) : (
            <Empty>No limit is set.</Empty>
          )}
          <p className="mt-2.5 text-[15px]">
            {budget.budget
              ? `${plural(budget.remaining, "check")} left this month, at most `
              : `${plural(budget.reads, "check")} this month, at most `}
            {usd(budget.spentUsd)} so far
          </p>
          <p className="mt-2 text-sm text-kos-muted">
            This counts high on purpose. X doesn’t charge twice for the same
            thing within a day, so the real cost is this or less.
          </p>
        </section>

        <section className="min-w-0">
          <SectionTitle>Saved by remembering answers</SectionTitle>
          <p className="text-3xl font-semibold tracking-[-0.04em] tabular-nums text-kos-ok">
            {usd(allTime.estimatedSavingsUsd)}
          </p>
          <p className="mt-3 text-[15px]">
            {plural(allTime.cachedRequests, "answer")} came from memory and{" "}
            {allTime.requests.toLocaleString("en-US")} from X.
          </p>
          <p className="mt-2 text-sm text-kos-muted">
            Asking X every time would have cost{" "}
            {usd(allTime.estimatedCostWithoutCacheUsd)}.
          </p>
        </section>
      </div>

      <section className="mt-14">
        <SectionTitle>What the money goes on</SectionTitle>
        {overview.byOperation.length === 0 ? (
          <Empty>Mazli hasn’t asked X anything yet.</Empty>
        ) : (
          <AmountBars
            rows={overview.byOperation.map((op) => ({
              name: OPERATION_LABELS[op.operation] ?? op.operation,
              about: `${plural(op.requests, "check")} for ${plural(op.resources, "item")}, ${op.cachedRequests.toLocaleString("en-US")} from memory`,
              value: op.estimatedCostUsd,
              says: usd(op.estimatedCostUsd),
            }))}
          />
        )}
        <p className="mt-3 max-w-2xl text-sm text-kos-muted">
          Quote and comment tasks cost nothing: X can’t check them for us, so
          people say they did it.
        </p>
      </section>

      <section className="mt-14">
        <SectionTitle>Each raffle</SectionTitle>
        {raffles.length === 0 ? (
          <Empty>No raffle has used X checks yet.</Empty>
        ) : (
          <TableShell>
            <table className="kos-table">
              <thead>
                <tr>
                  <th>Raffle</th>
                  <th className="text-right">People</th>
                  <th className="text-right">Checks</th>
                  <th className="text-right">From memory</th>
                  <th className="text-right">Cost</th>
                  <th className="text-right">Each person</th>
                </tr>
              </thead>
              <tbody>
                {raffles.map((raffle) => (
                  <tr key={raffle.raffleId}>
                    <td className="font-semibold">{raffle.title}</td>
                    <td className="text-right tabular-nums">
                      {raffle.entrants}
                    </td>
                    <td className="text-right tabular-nums">
                      {raffle.requests}
                    </td>
                    <td className="text-right tabular-nums text-kos-muted">
                      {raffle.cachedRequests}
                    </td>
                    <td className="text-right font-semibold tabular-nums">
                      {usd(raffle.estimatedCostUsd)}
                    </td>
                    <td className="text-right tabular-nums">
                      {usd(raffle.estimatedCostPerEntrantUsd)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </TableShell>
        )}
        <p className="mt-3 max-w-2xl text-sm text-kos-muted">
          A task used by several raffles counts for each of them, so these can
          add up to more than the total.
        </p>
      </section>

      <CostSimulator pricing={overview.pricing} />
    </>
  );
}
