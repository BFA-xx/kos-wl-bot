import Link from "next/link";
import { prisma } from "@/lib/db";
import { getSessionUser } from "@/lib/auth";
import { guildIconUrl } from "@/lib/discord-oauth";
import { fetchMemberGuilds } from "@/lib/member-guilds";
import { xProfileUrl } from "@/lib/organization-social";
import { communityHasGuildMembership } from "@/lib/communities";
import { Crest } from "@/components/Face";
import { LinkTabs } from "@/components/live/LinkTabs";
import { RaffleArt } from "@/components/member/RaffleArt";
import { Empty, PageTitle } from "@/components/ui";
import { plural } from "@/lib/format";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

type Community = {
  id: string;
  slug: string;
  name: string;
  description: string | null;
  logoUrl: string | null;
  bannerUrl: string | null;
  xHandle: string | null;
  guildConnections: { guildId: string }[];
};

/** Member-aware directory: Discord communities the member is in + all KOS tenants. */
export default async function CommunitiesPage({
  searchParams,
}: {
  searchParams?: { view?: string };
}) {
  const user = await getSessionUser();
  const orgs = await prisma.organization.findMany({
    where: { suspendedAt: null },
    orderBy: { name: "asc" },
    include: { guildConnections: { select: { guildId: true } } },
  });

  const guildIds = orgs.flatMap((org) =>
    org.guildConnections.map((connection) => connection.guildId),
  );
  const discordMemberships = user
    ? fetchMemberGuilds(user.id)
    : Promise.resolve({ ok: false, guilds: [] });
  const [liveCounts, storedGuilds, discordResult] = await Promise.all([
    guildIds.length
      ? prisma.raffle.groupBy({
          by: ["guildId"],
          where: { guildId: { in: guildIds }, status: "LIVE" },
          _count: true,
        })
      : [],
    guildIds.length
      ? prisma.guild.findMany({
          where: { id: { in: guildIds } },
          select: { id: true, iconUrl: true },
        })
      : [],
    discordMemberships,
  ]);

  const liveByGuild = new Map(
    liveCounts.map((row) => [row.guildId, row._count]),
  );
  const storedIconByGuild = new Map(
    storedGuilds.map((guild) => [guild.id, guild.iconUrl]),
  );
  const discordGuildById = new Map(
    discordResult.guilds.map((guild) => [guild.id, guild]),
  );
  const memberGuildIds = new Set(discordResult.guilds.map((guild) => guild.id));
  const myCommunities = orgs.filter((org) =>
    communityHasGuildMembership(org.guildConnections, memberGuildIds),
  );
  const view = searchParams?.view === "all" ? "all" : "mine";
  const visible = view === "mine" ? myCommunities : orgs;

  const liveFor = (org: Community) =>
    org.guildConnections.reduce(
      (sum, connection) => sum + (liveByGuild.get(connection.guildId) ?? 0),
      0,
    );
  const logoFor = (org: Community) => {
    if (org.logoUrl) return org.logoUrl;
    for (const connection of org.guildConnections) {
      const discordGuild = discordGuildById.get(connection.guildId);
      const icon = discordGuild
        ? guildIconUrl(discordGuild)
        : storedIconByGuild.get(connection.guildId);
      if (icon) return icon;
    }
    return null;
  };

  const totalLive = liveCounts.reduce((sum, row) => sum + row._count, 0);
  // What is on right now comes first.
  const ordered = [...visible].sort((a, b) => liveFor(b) - liveFor(a));

  return (
    <div data-testid="communities-directory">
      <PageTitle
        title="Communities"
        subtitle="The ones you’re in, and everyone else running raffles on Mazli."
        action={
          <Link href="/onboarding" className="kos-btn min-h-11">
            Create your own
          </Link>
        }
      />

      <div className="mb-8 flex flex-wrap items-center gap-x-6 gap-y-3">
        <LinkTabs
          label="Which communities"
          current={view}
          tabs={[
            {
              key: "mine",
              label: "Your communities",
              count: discordResult.ok ? myCommunities.length : undefined,
              href: "/me/communities?view=mine",
            },
            {
              key: "all",
              label: "Discover all",
              count: orgs.length,
              href: "/me/communities?view=all",
            },
          ]}
        />
        <p
          data-testid="communities-metrics"
          className="text-[15px] text-kos-muted"
        >
          {totalLive === 0
            ? "No raffles are open right now"
            : `${plural(totalLive, "raffle")} open right now`}
        </p>
      </div>

      {view === "mine" && !discordResult.ok ? (
        <Empty
          action={
            <a
              href="/api/auth/discord/login?next=%2Fme%2Fcommunities"
              className="kos-btn-primary"
            >
              Reconnect Discord
            </a>
          }
        >
          <span className="block font-semibold text-kos-fg">
            Reconnect Discord to load your communities
          </span>
          We match them to the servers you’re in. Nobody else sees that list.
        </Empty>
      ) : ordered.length === 0 ? (
        <Empty
          action={
            view === "mine" ? (
              <Link href="/me/communities?view=all" className="kos-btn">
                See every community
              </Link>
            ) : null
          }
        >
          {view === "mine"
            ? "None of your Discord servers use Mazli yet."
            : "No communities yet."}
        </Empty>
      ) : (
        <ul className="grid gap-x-7 gap-y-11 sm:grid-cols-2 xl:grid-cols-3">
          {ordered.map((org) => (
            <CommunityTile
              key={org.id}
              community={org}
              logoUrl={logoFor(org)}
              live={liveFor(org)}
              joined={myCommunities.some(
                (memberOrg) => memberOrg.id === org.id,
              )}
            />
          ))}
        </ul>
      )}
    </div>
  );
}

function CommunityTile({
  community,
  logoUrl,
  live,
  joined,
}: {
  community: Community;
  logoUrl: string | null;
  live: number;
  joined: boolean;
}) {
  return (
    <li data-testid="community-card" className="min-w-0">
      <Link
        href={`/c/${community.slug}`}
        className="kos-focus group block rounded-xl"
      >
        <span className="relative block">
          <RaffleArt
            src={community.bannerUrl}
            name={community.name}
            lively
            className="kos-cut aspect-[2/1] w-full transition-transform duration-300 [--cut:22px] group-hover:-translate-y-1"
          />
          {logoUrl ? (
            <span className="absolute -bottom-4 left-4 block bg-kos-bg p-1 [clip-path:polygon(0_0,calc(100%-13px)_0,100%_13px,100%_100%,13px_100%,0_calc(100%-13px))]">
              <Crest
                name={community.name}
                src={logoUrl}
                className="h-14 w-14 [--cut:11px]"
              />
            </span>
          ) : null}
        </span>
        <div className={`${logoUrl ? "pt-7" : "pt-3.5"}`}>
          <h2 className="truncate text-xl font-semibold leading-tight tracking-[-0.025em] underline-offset-4 group-hover:underline">
            {community.name}
          </h2>
          <p className="mt-1 flex flex-wrap items-center gap-x-3 text-[15px]">
            <span
              data-testid="community-live-status"
              className={
                live ? "font-medium text-kos-primary" : "text-kos-muted"
              }
            >
              {live ? `${plural(live, "raffle")} open` : "Nothing open"}
            </span>
            {joined ? <span className="text-kos-muted">Joined</span> : null}
          </p>
          {community.description ? (
            <p className="mt-1.5 line-clamp-2 text-[15px] text-kos-muted">
              {community.description}
            </p>
          ) : null}
        </div>
      </Link>
      {community.xHandle ? (
        <a
          href={xProfileUrl(community.xHandle)}
          target="_blank"
          rel="noreferrer"
          className="kos-focus -ml-1 inline-flex min-h-11 items-center rounded-lg px-1 text-sm font-medium text-kos-muted underline-offset-4 hover:text-kos-fg hover:underline"
        >
          @{community.xHandle} on X
        </a>
      ) : null}
    </li>
  );
}
