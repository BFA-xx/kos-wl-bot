import Link from "next/link";
import { prisma } from "@/lib/db";
import { guardAdmin } from "@/lib/admin-guard";
import { Crest } from "@/components/Face";
import { LocalDay } from "@/components/LocalDay";
import { Empty, Figures, PageTitle, TableShell } from "@/components/ui";
import { OrgAdminActions } from "@/components/admin/OrgAdminActions";
import { statusWord } from "@/lib/format";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export default async function AdminOrgsPage() {
  await guardAdmin();

  const [orgs, totals] = await Promise.all([
    prisma.organization.findMany({
      orderBy: { createdAt: "desc" },
      include: {
        owner: { select: { username: true, globalName: true } },
        subscription: { select: { plan: true, status: true } },
        _count: { select: { members: true, guildConnections: true } },
      },
    }),
    Promise.all([
      prisma.organization.count(),
      prisma.guildConnection.count(),
      prisma.raffle.count(),
    ]),
  ]);
  const [orgCount, guildCount, raffleCount] = totals;

  return (
    <>
      <PageTitle title="Communities" subtitle="Every team on Mazli." />

      <Figures
        items={[
          { label: "Communities", value: orgCount },
          { label: "Discord servers", value: guildCount },
          { label: "Raffles", value: raffleCount },
          {
            label: "Teammates",
            value: orgs.reduce((sum, org) => sum + org._count.members, 0),
          },
        ]}
      />

      {orgs.length === 0 ? (
        <Empty>No communities yet.</Empty>
      ) : (
        <TableShell>
          <table className="kos-table">
            <thead>
              <tr>
                <th>Community</th>
                <th>Owner</th>
                <th>Plan</th>
                <th className="text-right">Teammates</th>
                <th className="text-right">Servers</th>
                <th>Since</th>
                <th>
                  <span className="sr-only">Actions</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {orgs.map((org) => (
                <tr key={org.id}>
                  <td>
                    <Link
                      href={`/${org.slug}/dashboard`}
                      className="kos-focus group flex min-h-11 items-center gap-3 rounded-lg"
                    >
                      <Crest
                        name={org.name}
                        src={org.logoUrl}
                        className="h-10 w-10 [--cut:8px]"
                      />
                      <span>
                        <span className="block font-semibold underline-offset-4 group-hover:underline">
                          {org.name}
                        </span>
                        <span className="block text-sm text-kos-muted">
                          {org.suspendedAt ? (
                            <span className="text-kos-warn">Paused</span>
                          ) : (
                            `/${org.slug}`
                          )}
                        </span>
                      </span>
                    </Link>
                  </td>
                  <td className="text-kos-muted">
                    {org.owner.globalName ?? org.owner.username}
                  </td>
                  <td>{statusWord(org.subscription?.plan ?? "FREE")}</td>
                  <td className="text-right tabular-nums">
                    {org._count.members}
                  </td>
                  <td className="text-right tabular-nums">
                    {org._count.guildConnections}
                  </td>
                  <td className="whitespace-nowrap text-kos-muted">
                    <LocalDay value={org.createdAt.toISOString()} />
                  </td>
                  <td className="text-right">
                    <OrgAdminActions
                      id={org.id}
                      name={org.name}
                      suspended={Boolean(org.suspendedAt)}
                    />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </TableShell>
      )}
    </>
  );
}
