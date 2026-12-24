import { redirect, notFound } from "next/navigation";
import { prisma } from "@/lib/db";
import { AccessError, requireOrgAccess, getUserOrgs } from "@/lib/access";
import { OrgShell } from "@/components/OrgShell";

export const dynamic = "force-dynamic";

export default async function OrgLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: { org: string };
}) {
  let access;
  try {
    access = await requireOrgAccess(params.org);
  } catch (err) {
    if (err instanceof AccessError) {
      if (err.status === 401) {
        redirect(
          `/login?next=${encodeURIComponent(`/${params.org}/dashboard`)}`,
        );
      }
      if (err.status === 404) notFound();
      redirect("/"); // 403 — bounce to their own orgs
    }
    throw err;
  }

  const { user, org, isOwner, permissions, guildIds } = access;

  // Suspended by a KOS super-admin — show a notice instead of the dashboard.
  if (org.suspendedAt) {
    return (
      <main className="flex min-h-dvh flex-col items-start justify-center px-6 sm:px-14 lg:px-24">
        <h1 className="max-w-4xl text-[clamp(2.75rem,8vw,6.5rem)] font-semibold leading-[0.92] tracking-[-0.06em]">
          {org.name} is paused
        </h1>
        <p className="mt-6 max-w-lg text-[17px] leading-relaxed text-kos-muted">
          Mazli has paused this team, so its pages are closed for now. If you
          think that’s a mistake, write to us.
        </p>
        <a
          href="mailto:Theonlyrealoutis@gmail.com"
          className="kos-btn-primary mt-8 min-h-11"
        >
          Write to support
        </a>
      </main>
    );
  }

  const orgs = await getUserOrgs(user.id);
  const missingLogoOrgIds = orgs.filter((o) => !o.logoUrl).map((o) => o.id);
  const fallbackLogoByOrgId = new Map<string, string>();
  if (missingLogoOrgIds.length) {
    const connections = await prisma.guildConnection.findMany({
      where: { organizationId: { in: missingLogoOrgIds } },
      select: { organizationId: true, guildId: true, isPrimary: true },
      orderBy: [{ isPrimary: "desc" }, { createdAt: "asc" }],
    });
    const guilds = await prisma.guild.findMany({
      where: {
        id: { in: connections.map((c) => c.guildId) },
        iconUrl: { not: null },
      },
      select: { id: true, iconUrl: true },
    });
    const guildIconById = new Map<string, string>();
    for (const guild of guilds) {
      if (guild.iconUrl) guildIconById.set(guild.id, guild.iconUrl);
    }
    for (const connection of connections) {
      const iconUrl = guildIconById.get(connection.guildId);
      if (iconUrl && !fallbackLogoByOrgId.has(connection.organizationId)) {
        fallbackLogoByOrgId.set(connection.organizationId, iconUrl);
      }
    }
  }

  // Active announcements: platform-wide (null) or targeted at this org.
  const announcements = await prisma.announcement.findMany({
    where: {
      active: true,
      OR: [{ organizationId: null }, { organizationId: org.id }],
    },
    orderBy: { createdAt: "desc" },
    take: 5,
    select: { id: true, title: true, body: true, level: true },
  });

  // Fall back to the connected Discord server's icon when no logo is set.
  let logoUrl = org.logoUrl;
  if (!logoUrl && guildIds.length) {
    const g = await prisma.guild.findFirst({
      where: { id: { in: guildIds }, iconUrl: { not: null } },
      select: { iconUrl: true },
    });
    logoUrl = g?.iconUrl ?? null;
  }

  const ctx = {
    slug: org.slug,
    name: org.name,
    logoUrl,
    isOwner,
    isSuperAdmin: user.isSuperAdmin,
    permissions,
    user: {
      id: user.id,
      name: user.globalName ?? user.username,
      avatarUrl: user.avatarUrl,
    },
    orgs: orgs.map((o) => ({
      slug: o.slug,
      name: o.name,
      logoUrl: o.logoUrl ?? fallbackLogoByOrgId.get(o.id) ?? null,
    })),
  };

  return (
    <OrgShell ctx={ctx} announcements={announcements}>
      {children}
    </OrgShell>
  );
}
