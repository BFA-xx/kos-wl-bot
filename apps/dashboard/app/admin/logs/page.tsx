import { prisma } from "@/lib/db";
import { guardAdmin } from "@/lib/admin-guard";
import { LogsView } from "@/components/admin/LogsView";
import { PageTitle } from "@/components/ui";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export default async function AdminLogsPage() {
  await guardAdmin();

  const [audit, botLogs] = await Promise.all([
    prisma.auditLog.findMany({
      orderBy: { createdAt: "desc" },
      take: 100,
      include: { organization: { select: { name: true, slug: true } } },
    }),
    prisma.log.findMany({ orderBy: { createdAt: "desc" }, take: 100 }),
  ]);

  return (
    <>
      <PageTitle
        title="Logs"
        subtitle="The last 100 things teams did, and the last 100 the bot did."
      />
      <LogsView
        teams={audit.map((row) => ({
          id: row.id,
          action: row.action,
          detail: `${row.organization.name}, ${row.actorId ? `by ${row.actorId}` : "by Mazli itself"}`,
          at: row.createdAt.toISOString(),
        }))}
        bot={botLogs.map((row) => ({
          id: String(row.id),
          action: row.action,
          detail: row.message ?? "",
          at: row.createdAt.toISOString(),
        }))}
      />
    </>
  );
}
