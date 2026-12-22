import Link from "next/link";
import { prisma } from "@/lib/db";
import { guardAdmin } from "@/lib/admin-guard";
import { xEntrantTrace, type TaskType } from "@kos/db";
import { LocalTime } from "@/components/LocalTime";
import {
  Empty,
  Figures,
  PageTitle,
  SectionTitle,
  StatusBadge,
} from "@/components/ui";
import { plural } from "@/lib/format";
import { TASK_TYPE_LABELS } from "@/lib/verify";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/**
 * Verification debug view: for one entrant, exactly what each task cost and
 * whether the answer came from cache or from X. This is the view to open when
 * credits are draining faster than expected.
 */
export default async function EntrantDebugPage({
  params,
}: {
  params: { userId: string };
}) {
  await guardAdmin();

  const [user, trace, xAccount] = await Promise.all([
    prisma.user.findUnique({ where: { id: params.userId } }),
    xEntrantTrace(prisma, params.userId),
    prisma.connectedAccount.findUnique({
      where: { userId_provider: { userId: params.userId, provider: "X" } },
      select: { handle: true, externalId: true },
    }),
  ]);

  const totalCost = trace.reduce((sum, t) => sum + t.estimatedCostUsd, 0);
  const apiCalls = trace.reduce((sum, t) => sum + t.apiCalls, 0);
  const cachedCalls = trace.reduce((sum, t) => sum + t.cachedCalls, 0);
  const usd = (n: number) => `$${n.toFixed(4)}`;

  return (
    <>
      <Link
        href="/admin/x-costs"
        className="kos-focus -mt-2 mb-3 inline-flex min-h-11 items-center text-[15px] font-medium text-kos-muted hover:text-kos-fg"
      >
        ← X costs
      </Link>
      <PageTitle
        title={
          xAccount?.handle
            ? `@${xAccount.handle}`
            : (user?.username ?? params.userId)
        }
        subtitle={
          xAccount?.handle
            ? "What checking this person’s X tasks cost."
            : "What checking this person’s X tasks cost. They haven’t connected X."
        }
      />

      <Figures
        items={[
          { label: "Cost so far", value: usd(totalCost) },
          { label: "Checks with X", value: apiCalls },
          { label: "From memory", value: cachedCalls },
        ]}
      />

      <section>
        <SectionTitle>Tasks</SectionTitle>
        {trace.length === 0 ? (
          <Empty>Nothing has been checked for this person yet.</Empty>
        ) : (
          <ul className="divide-y divide-kos-border border-t border-kos-border">
            {trace.map((task) => (
              <li
                key={task.taskId}
                className="flex flex-wrap items-start justify-between gap-x-6 gap-y-1.5 py-4"
              >
                <div className="min-w-0 flex-1 basis-64">
                  <p className="font-semibold">{task.taskTitle}</p>
                  <p className="text-[15px] text-kos-muted">
                    {TASK_TYPE_LABELS[task.taskType as TaskType] ??
                      task.taskType}
                    .{" "}
                    {task.source === "api"
                      ? "The answer came from X"
                      : task.source === "cache"
                        ? "The answer came from memory"
                        : "No answer yet"}
                    {task.evidenceMethod ? ` (${task.evidenceMethod})` : ""}
                  </p>
                  <p className="text-sm text-kos-muted">
                    {plural(task.apiCalls, "check")} with X, {task.cachedCalls}{" "}
                    from memory
                    {task.lastCheckedAt ? (
                      <>
                        , last{" "}
                        <LocalTime
                          value={task.lastCheckedAt.toISOString()}
                          inline
                        />
                      </>
                    ) : null}
                  </p>
                </div>
                <div className="text-right">
                  <StatusBadge
                    status={task.status ?? "NOT_TRIED"}
                    word={task.status ? undefined : "Not tried"}
                  />
                  <p className="mt-0.5 font-semibold tabular-nums">
                    {usd(task.estimatedCostUsd)}
                  </p>
                </div>
              </li>
            ))}
          </ul>
        )}
        <p className="mt-4 max-w-2xl text-sm text-kos-muted">
          Many checks with X on one task usually means someone keeps retrying a
          task they haven’t done.
        </p>
      </section>
    </>
  );
}
