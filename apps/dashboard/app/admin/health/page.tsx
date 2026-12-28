import type { ReactNode } from "react";
import { prisma } from "@/lib/db";
import { guardAdmin } from "@/lib/admin-guard";
import {
  followChecksOn,
  xBudgetSnapshot,
  xSweepConfigured,
  xVerifyConfigured,
  xVerifyMode,
} from "@kos/db";
import { LocalTime } from "@/components/LocalTime";
import { Figures, PageTitle, SectionTitle } from "@/components/ui";
import { plural } from "@/lib/format";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export default async function AdminHealthPage() {
  await guardAdmin();

  const [orgs, guilds, raffles, live, participants, wallets] =
    await Promise.all([
      prisma.organization.count(),
      prisma.guildConnection.count(),
      prisma.raffle.count(),
      prisma.raffle.count({ where: { status: "LIVE" } }),
      prisma.participant.count(),
      prisma.walletProfile.count(),
    ]);

  const hb = await prisma.systemStatus.findUnique({
    where: { key: "bot-heartbeat" },
  });
  const hbInfo = (() => {
    try {
      return hb?.value
        ? (JSON.parse(hb.value) as {
            guilds?: number;
            user?: string;
            scheduler?: { nextTickAt?: string | null };
          })
        : null;
    } catch {
      return null;
    }
  })();

  // The bot sleeps between ticks so the database compute can suspend, so a
  // quiet heartbeat is normal rather than a fault. It publishes the deadline
  // it intends to write by, so trust that (plus grace) instead of a fixed
  // window. Older bot builds don't send it — fall back to the ~60s cadence.
  const GRACE_MS = 3 * 60_000;
  const nextTickAt = hbInfo?.scheduler?.nextTickAt
    ? Date.parse(hbInfo.scheduler.nextTickAt)
    : NaN;
  const dueBy = Number.isNaN(nextTickAt)
    ? (hb?.updatedAt.getTime() ?? 0) + 60_000
    : nextTickAt;
  const botOnline = Boolean(hb && Date.now() < dueBy + GRACE_MS);
  // X follow checks cost real money per member, so the ceiling has to be
  // visible here — otherwise it trips silently and follows quietly drop back
  // to attest with nobody the wiser.
  const xBudget = await xBudgetSnapshot(prisma);
  const followsOn = await followChecksOn(prisma);
  const xOn = followsOn || xSweepConfigured();
  const xOff = xVerifyMode() === "off" || (xVerifyConfigured() && !xOn);
  const xScope = xSweepConfigured()
    ? followsOn
      ? "Checks follows, likes and reposts"
      : "Checks likes and reposts only"
    : xVerifyMode() === "full"
      ? "Checks follows only. Likes and reposts need X_BEARER_TOKEN"
      : "Checks follows only";

  return (
    <>
      <PageTitle title="Server health" subtitle="Is everything running?" />

      <ul className="mb-12 divide-y divide-kos-border border-y border-kos-border">
        <Service name="Database" ok says="Running" />
        <Service
          name="Discord bot"
          ok={botOnline}
          says={botOnline ? "Running" : hb ? "Not answering" : "Never started"}
        >
          {botOnline ? (
            hbInfo?.guilds != null ? (
              `In ${plural(hbInfo.guilds, "server")}`
            ) : null
          ) : hb ? (
            <>
              Last heard from{" "}
              <LocalTime value={hb.updatedAt.toISOString()} inline />
            </>
          ) : (
            "It hasn’t said hello yet"
          )}
        </Service>
        <Service
          name="X checks"
          ok={xOn && xBudget.remaining > 0}
          says={
            !xOn
              ? xOff
                ? "Switched off"
                : "Not set up"
              : xBudget.remaining > 0
                ? "Running"
                : "Out of checks"
          }
        >
          {xOn
            ? `${xScope}. ${xBudget.reads.toLocaleString("en-US")} of ${xBudget.budget.toLocaleString("en-US")} used this month, at most $${xBudget.spentUsd.toFixed(2)}`
            : xOff
              ? "People open the link and say they did it"
              : "Add the X keys and a monthly limit"}
        </Service>
      </ul>

      {xOn && xBudget.remaining === 0 ? (
        <p className="-mt-6 mb-12 max-w-2xl text-[15px] text-kos-warn">
          This month’s X checks are used up. Until {xBudget.month} is over,
          people open the link and say they did it. Raise
          X_VERIFY_MONTHLY_READ_BUDGET to switch checks back on.
        </p>
      ) : null}

      <SectionTitle>On Mazli so far</SectionTitle>
      <Figures
        items={[
          { label: "Communities", value: orgs },
          { label: "Servers", value: guilds },
          { label: "Raffles", value: raffles },
          { label: "Open now", value: live },
          { label: "Entries", value: participants },
          { label: "Wallets", value: wallets },
        ]}
      />
      <p className="max-w-2xl text-sm text-kos-muted">
        The bot sleeps between jobs, so a quiet spell is normal. It counts as
        not answering only once it misses the time it said it would be back.
      </p>
    </>
  );
}

function Service({
  name,
  ok,
  says,
  children,
}: {
  name: string;
  ok: boolean;
  says: string;
  children?: ReactNode;
}) {
  return (
    <li className="flex flex-wrap items-center gap-x-6 gap-y-1 py-5">
      <span
        aria-hidden
        className={`h-3 w-3 shrink-0 rounded-full ${ok ? "kos-pulse bg-kos-ok" : "bg-kos-warn"}`}
      />
      <span className="min-w-0 flex-1 basis-40">
        <span className="block text-xl font-semibold tracking-[-0.025em]">
          {name}
        </span>
        {children ? (
          <span className="block text-[15px] text-kos-muted">{children}</span>
        ) : null}
      </span>
      <span
        className={`text-lg font-semibold ${ok ? "text-kos-ok" : "text-kos-warn"}`}
      >
        {says}
      </span>
    </li>
  );
}
