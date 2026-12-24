import { prisma } from "@/lib/db";
import { guardAdmin } from "@/lib/admin-guard";
import { Face } from "@/components/Face";
import { LocalDay } from "@/components/LocalDay";
import { Figures, PageTitle, TableShell } from "@/components/ui";
import {
  AddSuperAdmin,
  UserAdminToggle,
} from "@/components/admin/UserAdminControls";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export default async function AdminUsersPage() {
  const { user: me } = await guardAdmin();

  const [users, totalUsers, superAdmins] = await Promise.all([
    prisma.user.findMany({
      where: { OR: [{ lastLoginAt: { not: null } }, { isSuperAdmin: true }] },
      orderBy: [{ lastLoginAt: "desc" }],
      take: 200,
      include: { _count: { select: { memberships: true, ownedOrgs: true } } },
    }),
    prisma.user.count(),
    prisma.user.count({ where: { isSuperAdmin: true } }),
  ]);

  return (
    <>
      <PageTitle
        title="Users"
        subtitle="Everyone who has signed in to Mazli."
      />

      <Figures
        items={[
          { label: "People Mazli knows", value: totalUsers },
          { label: "Signed in here", value: users.length },
          { label: "Super admins", value: superAdmins },
        ]}
      />

      <AddSuperAdmin />

      <TableShell>
        <table className="kos-table">
          <thead>
            <tr>
              <th>Person</th>
              <th>Email</th>
              <th className="text-right">Teams</th>
              <th>Last here</th>
              <th>
                <span className="sr-only">Actions</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {users.map((user) => {
              const name = user.globalName ?? user.username;
              return (
                <tr key={user.id}>
                  <td>
                    <span className="flex min-h-11 items-center gap-3">
                      <Face name={name} src={user.avatarUrl} />
                      <span>
                        <span className="block font-semibold">
                          {name}
                          {user.isSuperAdmin ? (
                            <span className="ml-2 text-sm font-medium text-kos-hot">
                              Super admin
                            </span>
                          ) : null}
                        </span>
                        <span className="block text-sm tabular-nums text-kos-muted">
                          {user.id}
                        </span>
                      </span>
                    </span>
                  </td>
                  <td className="text-kos-muted">{user.email ?? "None"}</td>
                  <td className="text-right tabular-nums">
                    {user._count.memberships}
                  </td>
                  <td className="whitespace-nowrap text-kos-muted">
                    {user.lastLoginAt ? (
                      <LocalDay value={user.lastLoginAt.toISOString()} />
                    ) : (
                      "Never"
                    )}
                  </td>
                  <td className="text-right">
                    <UserAdminToggle
                      id={user.id}
                      name={name}
                      isSuperAdmin={user.isSuperAdmin}
                      isSelf={user.id === me.id}
                    />
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </TableShell>
    </>
  );
}
