import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { SetupFlow } from "@/components/setup/SetupFlow";
import { AccessError, requireOrgAccess } from "@/lib/access";
import { prisma } from "@/lib/db";
import { hasPermission, PERMISSIONS } from "@/lib/permissions";
import { DEFAULT_PUBLIC_RAFFLE_ORIGIN } from "@/lib/raffle-share";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Set up your community" };

const HOST = new URL(DEFAULT_PUBLIC_RAFFLE_ORIGIN).host;

/**
 * Set up a new community, or with ?org= carry on with one: at its channels
 * when it has a server, and at picking a server when it has none or with ?add=1.
 */
export default async function OnboardingPage({
  searchParams,
}: {
  searchParams: { org?: string; server?: string; add?: string };
}) {
  const slug = typeof searchParams.org === "string" ? searchParams.org : "";
  const wanted = /^\d{5,25}$/u.test(searchParams.server ?? "")
    ? searchParams.server!
    : null;
  if (!slug)
    return <SetupFlow org={null} server={null} wanted={wanted} host={HOST} />;

  const access = await requireOrgAccess(slug).catch((err: unknown) => {
    if (!(err instanceof AccessError)) throw err;
    if (err.status === 401)
      redirect(`/login?next=${encodeURIComponent(`/onboarding?org=${slug}`)}`);
    if (err.status === 404) notFound();
    redirect("/");
  });
  const org = { slug: access.org.slug, name: access.org.name };

  const connection = searchParams.add
    ? null
    : await prisma.guildConnection.findFirst({
        where: {
          organizationId: access.org.id,
          ...(wanted ? { guildId: wanted } : {}),
        },
        orderBy: [{ isPrimary: "desc" }, { createdAt: "asc" }],
        select: { guildId: true },
      });
  const needed = connection
    ? PERMISSIONS.SETTINGS_EDIT
    : PERMISSIONS.GUILD_CONNECT;
  if (access.org.suspendedAt || !hasPermission(access, needed))
    redirect(`/${org.slug}/dashboard`);

  const guild = connection
    ? await prisma.guild.findUnique({
        where: { id: connection.guildId },
        select: { id: true, name: true, iconUrl: true },
      })
    : null;
  return (
    <SetupFlow
      // A link from one community's setup to another starts it over.
      key={`${org.slug}-${guild?.id ?? "new"}`}
      org={org}
      server={
        guild
          ? {
              id: guild.id,
              name: guild.name ?? org.name,
              icon: guild.iconUrl,
            }
          : null
      }
      wanted={guild ? null : wanted}
      host={HOST}
    />
  );
}
