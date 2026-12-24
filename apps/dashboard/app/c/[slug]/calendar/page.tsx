import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { cache } from "react";
import { Crest } from "@/components/Face";
import { MazliLogo } from "@/components/MazliLogo";
import { Calendar } from "@/components/calendar/Calendar";
import { LiveColour } from "@/components/live/LiveColour";
import { prisma } from "@/lib/db";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const community = cache(async (slug: string) => {
  const org = await prisma.organization.findUnique({
    where: { slug },
    select: {
      name: true,
      slug: true,
      logoUrl: true,
      bannerUrl: true,
      suspendedAt: true,
      guildConnections: { select: { guildId: true } },
    },
  });
  return org && !org.suspendedAt ? org : null;
});

export async function generateMetadata({
  params,
}: {
  params: { slug: string };
}): Promise<Metadata> {
  const org = await community(params.slug);
  return org
    ? {
        title: `${org.name} raffle calendar`,
        description: `When raffles in ${org.name} open and close.`,
      }
    : {};
}

/** The calendar behind the link a team shares: its public raffles, by date. */
export default async function CommunityCalendarPage({
  params,
}: {
  params: { slug: string };
}) {
  const org = await community(params.slug);
  if (!org) notFound();
  const guild = org.logoUrl
    ? null
    : await prisma.guild.findFirst({
        where: { id: { in: org.guildConnections.map((link) => link.guildId) } },
        select: { iconUrl: true },
      });
  const logo = org.logoUrl ?? guild?.iconUrl ?? null;
  return (
    <main className="mx-auto max-w-[1360px] px-4 pb-6 sm:px-6 lg:px-8">
      <LiveColour name={org.name} src={org.bannerUrl ?? logo} />
      <div className="flex h-16 items-center justify-between gap-4 sm:h-20">
        <Link
          href="/me"
          aria-label="Mazli home"
          className="kos-focus -my-2 flex min-h-11 items-center"
        >
          <MazliLogo className="h-6" />
        </Link>
        <Link
          href={`/c/${org.slug}`}
          className="kos-focus group flex min-h-11 min-w-0 items-center gap-2.5 rounded-lg text-[15px] font-medium"
        >
          <span className="truncate underline-offset-4 group-hover:underline">
            {org.name}
          </span>
          <Crest name={org.name} src={logo} className="h-9 w-9 [--cut:7px]" />
        </Link>
      </div>
      <div className="mt-2 sm:mt-4">
        <Calendar
          source={`/api/me/calendar/${org.slug}`}
          base="/"
          name={org.name}
          slug={org.slug}
          shareNote="The link opens for anyone signed in to Mazli and keeps itself up to date."
        />
      </div>
    </main>
  );
}
