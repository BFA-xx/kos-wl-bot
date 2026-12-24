import type { ReactNode } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/db";
import { Crest } from "@/components/Face";
import { MazliLogo } from "@/components/MazliLogo";
import { LocalTime } from "@/components/LocalTime";
import { LiveColour } from "@/components/live/LiveColour";
import { RaffleArt } from "@/components/member/RaffleArt";
import { Empty, SectionTitle } from "@/components/ui";
import { plural } from "@/lib/format";
import { xProfileUrl } from "@/lib/organization-social";
import { publicRafflePath } from "@/lib/raffle-share";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/**
 * Public community page — any signed-in KOS member can browse a community and
 * its raffles here, no org membership required. Entry happens on the raffle
 * page with full gate checks.
 */
export default async function CommunityPage({
  params,
}: {
  params: { slug: string };
}) {
  const org = await prisma.organization.findUnique({
    where: { slug: params.slug },
    include: { guildConnections: { select: { guildId: true } } },
  });
  if (!org || org.suspendedAt) notFound();

  const guildIds = org.guildConnections.map((g) => g.guildId);
  const [live, ended, guild] = await Promise.all([
    prisma.raffle.findMany({
      where: {
        guildId: { in: guildIds },
        status: { in: ["LIVE", "UPCOMING"] },
      },
      orderBy: { endAt: "asc" },
      take: 24,
    }),
    prisma.raffle.findMany({
      where: { guildId: { in: guildIds }, status: "ENDED" },
      orderBy: { endedAt: "desc" },
      take: 6,
    }),
    guildIds.length
      ? prisma.guild.findFirst({
          where: { id: { in: guildIds } },
          select: { iconUrl: true },
        })
      : null,
  ]);
  const communityLogoUrl = org.logoUrl ?? guild?.iconUrl ?? null;

  const open = live.filter((raffle) => raffle.status === "LIVE");
  const soon = live.filter((raffle) => raffle.status !== "LIVE");
  const pathOf = (raffle: { id: number; projectName: string }) =>
    publicRafflePath({
      raffleId: raffle.id,
      organizationSlug: org.slug,
      projectName: raffle.projectName,
    });

  return (
    <main className="mx-auto max-w-[1360px] px-4 pb-16 sm:px-6 lg:px-8">
      <LiveColour name={org.name} src={org.bannerUrl ?? communityLogoUrl} />
      <div className="flex h-16 items-center justify-between sm:h-20">
        <Link
          href="/me"
          aria-label="Mazli home"
          className="kos-focus -my-2 flex min-h-11 items-center"
        >
          <MazliLogo className="h-6" />
        </Link>
        <Link
          href="/me/communities?view=all"
          className="kos-focus inline-flex min-h-11 items-center px-1 text-[15px] font-medium text-kos-muted hover:text-kos-fg"
        >
          All communities
        </Link>
      </div>

      <header>
        <RaffleArt
          src={org.bannerUrl}
          name={org.name}
          lively
          className="kos-cut aspect-[16/9] w-full [--cut:28px] sm:aspect-[3/1] sm:[--cut:48px]"
        />
        <div className="mt-6 flex flex-wrap items-end justify-between gap-x-10 gap-y-5">
          <div className="min-w-0 flex-1 basis-80">
            <div className="flex items-center gap-4 sm:gap-6">
              {communityLogoUrl ? (
                <Crest
                  name={org.name}
                  src={communityLogoUrl}
                  className="h-16 w-16 [--cut:12px] sm:h-24 sm:w-24 sm:[--cut:18px]"
                />
              ) : null}
              <h1 className="min-w-0 break-words text-[clamp(2.75rem,8vw,6.5rem)] font-semibold leading-[0.92] tracking-[-0.06em]">
                {org.name}
              </h1>
            </div>
            {org.description ? (
              <p className="mt-4 max-w-2xl text-lg leading-snug text-kos-muted">
                {org.description}
              </p>
            ) : null}
          </div>
          {org.xHandle ? (
            <a
              href={xProfileUrl(org.xHandle)}
              target="_blank"
              rel="noreferrer"
              className="kos-btn min-h-11"
            >
              @{org.xHandle} on X
            </a>
          ) : null}
        </div>
      </header>

      <section className="mt-14">
        <SectionTitle>
          {open.length > 0
            ? `${plural(open.length, "raffle")} open now`
            : "Raffles"}
        </SectionTitle>
        {open.length === 0 ? (
          <Empty>
            {soon.length > 0
              ? "Nothing is open yet, but there is more on the way."
              : "Nothing is open right now. Come back soon."}
          </Empty>
        ) : (
          <ul className="grid gap-x-7 gap-y-11 sm:grid-cols-2 lg:grid-cols-3">
            {open.map((raffle) => (
              <li key={raffle.id} className="min-w-0">
                <Link
                  href={pathOf(raffle)}
                  className="kos-focus group block rounded-xl"
                >
                  <div className="relative">
                    <RaffleArt
                      src={raffle.bannerUrl}
                      name={raffle.projectName}
                      lively
                      className="kos-cut aspect-[4/3] w-full transition-transform duration-300 [--cut:28px] group-hover:-translate-y-1"
                    />
                    <span className="absolute bottom-0 right-0 bg-kos-bg px-3.5 pb-0.5 pt-2 text-3xl font-semibold tabular-nums tracking-[-0.04em]">
                      {raffle.spots}
                      <span className="ml-1.5 text-sm font-medium tracking-normal text-kos-muted">
                        {raffle.spots === 1 ? "spot" : "spots"}
                      </span>
                    </span>
                  </div>
                  <h3 className="mt-3.5 truncate text-2xl font-semibold leading-tight tracking-[-0.035em]">
                    {raffle.projectName}
                  </h3>
                  <p className="mt-0.5 truncate text-[15px] text-kos-muted">
                    {raffle.title}
                  </p>
                  <p className="mt-0.5 text-[15px]">
                    Closes{" "}
                    <LocalTime value={raffle.endAt.toISOString()} inline />
                  </p>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>

      <div className="mt-14 grid gap-x-14 gap-y-12 lg:grid-cols-2">
        {soon.length > 0 ? (
          <section className="min-w-0">
            <SectionTitle>Coming up</SectionTitle>
            <ul className="divide-y divide-kos-border border-t border-kos-border">
              {soon.map((raffle) => (
                <RaffleLine
                  key={raffle.id}
                  href={pathOf(raffle)}
                  raffle={raffle}
                >
                  <LocalTime value={raffle.startAt.toISOString()} />
                </RaffleLine>
              ))}
            </ul>
          </section>
        ) : null}
        {ended.length > 0 ? (
          <section className="min-w-0">
            <SectionTitle>Just finished</SectionTitle>
            <ul className="divide-y divide-kos-border border-t border-kos-border">
              {ended.map((raffle) => (
                <RaffleLine
                  key={raffle.id}
                  href={pathOf(raffle)}
                  raffle={raffle}
                >
                  See results
                </RaffleLine>
              ))}
            </ul>
          </section>
        ) : null}
      </div>
    </main>
  );
}

function RaffleLine({
  href,
  raffle,
  children,
}: {
  href: string;
  raffle: { projectName: string; title: string; bannerUrl: string | null };
  children: ReactNode;
}) {
  return (
    <li>
      <Link
        href={href}
        className="kos-focus group flex min-h-16 items-center gap-3.5 rounded-xl py-2.5"
      >
        <RaffleArt
          src={raffle.bannerUrl}
          name={raffle.projectName}
          className="kos-cut h-12 w-12 shrink-0 transition-transform duration-300 [--cut:9px] group-hover:-rotate-3 group-hover:scale-110"
        />
        <span className="min-w-0 flex-1">
          <span className="block truncate font-semibold transition-transform duration-300 group-hover:translate-x-1">
            {raffle.projectName}
          </span>
          <span className="block truncate text-sm text-kos-muted">
            {raffle.title}
          </span>
        </span>
        <span className="shrink-0 text-[15px] text-kos-muted">{children}</span>
      </Link>
    </li>
  );
}
