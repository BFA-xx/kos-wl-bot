import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { AccessError, requireOrgAccess } from "@/lib/access";
import { prisma } from "@/lib/db";
import { plural, signed, statusWord } from "@/lib/format";
import { hasPermission, PERMISSIONS } from "@/lib/permissions";
import { walletChainLabel } from "@/lib/wallet-validation";
import { Face } from "@/components/Face";
import { LocalTime } from "@/components/LocalTime";
import { CopyText } from "@/components/live/CopyText";
import { MoreList } from "@/components/live/MoreList";
import { RaffleArt } from "@/components/member/RaffleArt";
import { Empty, Figures, SectionTitle, StatusBadge } from "@/components/ui";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export default async function ParticipantDetailPage({
  params,
}: {
  params: { org: string; userId: string };
}) {
  let access;
  try {
    access = await requireOrgAccess(params.org, PERMISSIONS.PARTICIPANT_VIEW);
  } catch (err) {
    if (err instanceof AccessError) {
      if (err.status === 401) redirect("/login");
      if (err.status === 404) notFound();
      redirect(`/${params.org}/participants`);
    }
    throw err;
  }

  const { guildIds, org } = access;
  const canViewWallets = hasPermission(
    { isOwner: access.isOwner, permissions: access.permissions },
    PERMISSIONS.WALLET_VIEW,
  );
  const user = await prisma.user.findFirst({
    where: {
      id: params.userId,
      OR: [
        { participants: { some: { raffle: { guildId: { in: guildIds } } } } },
        { winners: { some: { raffle: { guildId: { in: guildIds } } } } },
        { pointsLedger: { some: { organizationId: org.id } } },
        {
          TaskCompletion: {
            some: { task: { organizationId: org.id } },
          },
        },
        { rewardRedemptions: { some: { organizationId: org.id } } },
      ],
    },
    select: {
      id: true,
      username: true,
      globalName: true,
      avatarUrl: true,
    },
  });
  if (!user) notFound();

  const [
    entries,
    wins,
    pointEvents,
    taskCompletions,
    redemptions,
    snapshot,
    walletProfiles,
    entryStats,
    activeWinCount,
    pointsBalanceAggregate,
    pointsEarnedAggregate,
    verifiedTaskCount,
    redemptionCount,
  ] = await Promise.all([
    prisma.participant.findMany({
      where: {
        userId: params.userId,
        raffle: { guildId: { in: guildIds } },
      },
      orderBy: { enteredAt: "desc" },
      take: 100,
      select: {
        id: true,
        enteredAt: true,
        weight: true,
        flagged: true,
        flagReason: true,
        raffle: {
          select: {
            id: true,
            projectName: true,
            title: true,
            status: true,
            bannerUrl: true,
          },
        },
      },
    }),
    prisma.winner.findMany({
      where: {
        userId: params.userId,
        raffle: { guildId: { in: guildIds } },
      },
      orderBy: { selectedAt: "desc" },
      take: 50,
      select: {
        id: true,
        position: true,
        selectedAt: true,
        fromReroll: true,
        replaced: true,
        raffle: {
          select: {
            id: true,
            projectName: true,
            title: true,
            bannerUrl: true,
          },
        },
      },
    }),
    prisma.pointsLedger.findMany({
      where: { organizationId: org.id, userId: params.userId },
      orderBy: { createdAt: "desc" },
      take: 50,
      select: {
        id: true,
        delta: true,
        reason: true,
        sourceType: true,
        createdAt: true,
      },
    }),
    prisma.taskCompletion.findMany({
      where: {
        userId: params.userId,
        task: { organizationId: org.id },
      },
      orderBy: { updatedAt: "desc" },
      take: 50,
      select: {
        id: true,
        status: true,
        verifiedAt: true,
        updatedAt: true,
        task: {
          select: { id: true, title: true, type: true, points: true },
        },
      },
    }),
    prisma.rewardRedemption.findMany({
      where: { organizationId: org.id, userId: params.userId },
      orderBy: { createdAt: "desc" },
      take: 50,
      select: {
        id: true,
        cost: true,
        status: true,
        createdAt: true,
        reward: { select: { title: true } },
      },
    }),
    prisma.participant.findFirst({
      where: {
        userId: params.userId,
        raffle: { guildId: { in: guildIds } },
      },
      orderBy: { enteredAt: "desc" },
      select: { accountCreatedAt: true, joinedGuildAt: true },
    }),
    canViewWallets
      ? prisma.walletProfile.findMany({
          where: { userId: params.userId },
          orderBy: { updatedAt: "desc" },
          select: { chain: true, updatedAt: true },
        })
      : Promise.resolve([]),
    prisma.participant.aggregate({
      where: {
        userId: params.userId,
        raffle: { guildId: { in: guildIds } },
      },
      _count: true,
      _sum: { weight: true },
    }),
    prisma.winner.count({
      where: {
        userId: params.userId,
        replaced: false,
        raffle: { guildId: { in: guildIds } },
      },
    }),
    prisma.pointsLedger.aggregate({
      where: { organizationId: org.id, userId: params.userId },
      _sum: { delta: true },
    }),
    prisma.pointsLedger.aggregate({
      where: {
        organizationId: org.id,
        userId: params.userId,
        delta: { gt: 0 },
      },
      _sum: { delta: true },
    }),
    prisma.taskCompletion.count({
      where: {
        userId: params.userId,
        status: "VERIFIED",
        task: { organizationId: org.id },
      },
    }),
    prisma.rewardRedemption.count({
      where: { organizationId: org.id, userId: params.userId },
    }),
  ]);

  const displayName = user.globalName || user.username;
  const pointsBalance = pointsBalanceAggregate._sum.delta ?? 0;
  const pointsEarned = pointsEarnedAggregate._sum.delta ?? 0;

  const spent = redemptions.map((redemption) => ({
    id: redemption.id,
    title: redemption.reward.title,
    detail: `Reward, ${statusWord(redemption.status).toLowerCase()}`,
    delta: -redemption.cost,
    date: redemption.createdAt,
  }));
  const earned = pointEvents
    // Claiming a reward also writes a ledger line; the claim itself says more.
    .filter((event) => event.sourceType !== "REWARD_REDEEM")
    .map((event) => ({
      id: event.id,
      title: event.reason,
      detail: statusWord(event.sourceType),
      delta: event.delta,
      date: event.createdAt,
    }));
  const pointLines = [...earned, ...spent].sort(
    (a, b) => b.date.getTime() - a.date.getTime(),
  );

  return (
    <>
      <Link
        href={`/${params.org}/participants`}
        className="kos-focus -ml-1 inline-flex min-h-11 items-center rounded-lg px-1 text-[15px] font-medium text-kos-muted hover:text-kos-fg"
      >
        ← All participants
      </Link>

      <header className="mb-8 mt-2 flex flex-wrap items-center gap-x-6 gap-y-5">
        <Face
          name={displayName}
          src={user.avatarUrl}
          className="h-20 w-20 sm:h-28 sm:w-28"
        />
        <div className="min-w-0 flex-1 basis-60">
          <h1 className="break-words text-3xl font-semibold leading-none tracking-[-0.045em] sm:text-5xl">
            {displayName}
          </h1>
          <p className="mt-2.5 flex flex-wrap items-center gap-x-4 text-[15px] text-kos-muted">
            <span>@{user.username}</span>
            <CopyText
              text={user.id}
              label={`Copy the Discord ID ${user.id}`}
              className="min-h-8 tabular-nums underline-offset-4 hover:text-kos-fg hover:underline"
            >
              {user.id}
            </CopyText>
          </p>
        </div>
        <a
          href={`https://discord.com/users/${user.id}`}
          target="_blank"
          rel="noreferrer"
          className="kos-btn kos-focus min-h-11"
        >
          Open in Discord
        </a>
      </header>

      <Figures
        items={[
          {
            label: "Points",
            value: pointsBalance,
            hint: `${pointsEarned.toLocaleString("en-US")} earned in all`,
          },
          { label: "Raffles entered", value: entryStats._count },
          { label: "Won", value: activeWinCount },
          { label: "Tasks done", value: verifiedTaskCount },
          { label: "Rewards claimed", value: redemptionCount },
        ]}
      />

      <div className="grid gap-x-14 gap-y-12 xl:grid-cols-[1.35fr_1fr]">
        <div className="min-w-0 space-y-12">
          {wins.length > 0 ? (
            <section>
              <SectionTitle>Won</SectionTitle>
              <ul className="grid grid-cols-2 gap-x-5 gap-y-7 pt-1 sm:grid-cols-3">
                {wins.map((winner) => (
                  <li key={winner.id} className="min-w-0">
                    <Link
                      href={`/${params.org}/raffles/${winner.raffle.id}`}
                      className="kos-focus group block rounded-xl"
                    >
                      <RaffleArt
                        lively
                        src={winner.raffle.bannerUrl}
                        name={winner.raffle.projectName}
                        className={`kos-cut aspect-[4/3] w-full transition-transform duration-300 [--cut:18px] group-hover:-translate-y-1 ${winner.replaced ? "opacity-50 grayscale" : ""}`}
                      />
                      <span className="mt-2.5 block truncate font-semibold underline-offset-4 group-hover:underline">
                        {winner.raffle.projectName}
                      </span>
                      <span className="block text-sm text-kos-muted">
                        {winner.replaced
                          ? "Swapped out later"
                          : `Winner ${winner.position}${winner.fromReroll ? ", from a reroll" : ""}`}
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          ) : null}

          <section>
            <SectionTitle>Raffles entered</SectionTitle>
            {entries.length === 0 ? (
              <Empty>They haven’t entered a raffle here.</Empty>
            ) : (
              <MoreList step={10}>
                {entries.map((entry) => (
                  <li key={entry.id}>
                    <Link
                      href={`/${params.org}/raffles/${entry.raffle.id}`}
                      className="kos-focus group flex min-h-16 items-center gap-3.5 rounded-xl py-2.5"
                    >
                      <RaffleArt
                        src={entry.raffle.bannerUrl}
                        name={entry.raffle.projectName}
                        className="kos-cut h-12 w-12 shrink-0 [--cut:9px]"
                      />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate font-semibold underline-offset-4 group-hover:underline">
                          {entry.raffle.projectName}
                        </span>
                        <span className="block truncate text-sm text-kos-muted">
                          {entry.raffle.title}, entered{" "}
                          <LocalTime
                            inline
                            value={entry.enteredAt.toISOString()}
                          />
                        </span>
                        {entry.flagged ? (
                          <span className="block text-sm text-kos-warn">
                            {entry.flagReason ?? "Flagged"}
                          </span>
                        ) : null}
                      </span>
                      <span className="shrink-0 text-right">
                        <StatusBadge status={entry.raffle.status} />
                        {entry.weight !== 1 ? (
                          <span className="block text-sm text-kos-muted">
                            Weight {entry.weight}
                          </span>
                        ) : null}
                      </span>
                    </Link>
                  </li>
                ))}
              </MoreList>
            )}
          </section>
        </div>

        <div className="min-w-0 space-y-12">
          <section>
            <SectionTitle>Points</SectionTitle>
            {pointLines.length === 0 ? (
              <Empty>No points yet.</Empty>
            ) : (
              <MoreList>
                {pointLines.map((line) => (
                  <Line
                    key={line.id}
                    title={line.title}
                    detail={line.detail}
                    date={line.date}
                    end={
                      <span
                        className={`text-lg font-semibold tabular-nums tracking-[-0.02em] ${line.delta < 0 ? "text-kos-muted" : "text-kos-ok"}`}
                      >
                        {signed(line.delta)}
                      </span>
                    }
                  />
                ))}
              </MoreList>
            )}
          </section>

          <section>
            <SectionTitle>Tasks</SectionTitle>
            {taskCompletions.length === 0 ? (
              <Empty>They haven’t tried a task yet.</Empty>
            ) : (
              <MoreList>
                {taskCompletions.map((completion) => (
                  <Line
                    key={completion.id}
                    title={completion.task.title}
                    detail={`${statusWord(completion.task.type)}, ${plural(completion.task.points, "point")}`}
                    date={completion.verifiedAt ?? completion.updatedAt}
                    end={<StatusBadge status={completion.status} />}
                  />
                ))}
              </MoreList>
            )}
          </section>

          <section>
            <SectionTitle>About them</SectionTitle>
            <dl className="divide-y divide-kos-border border-t border-kos-border text-[15px]">
              <Fact label="Discord account made">
                {snapshot?.accountCreatedAt
                  ? day(snapshot.accountCreatedAt)
                  : "Not known"}
              </Fact>
              <Fact label="Joined your server">
                {snapshot?.joinedGuildAt
                  ? day(snapshot.joinedGuildAt)
                  : "Not known"}
              </Fact>
              <Fact label="Weight of all entries">
                {(entryStats._sum.weight ?? 0).toLocaleString("en-US")}
              </Fact>
              <Fact label="Wallets saved for">
                {!canViewWallets
                  ? "You need the wallet permission"
                  : walletProfiles.length
                    ? walletProfiles
                        .map((wallet) => walletChainLabel(wallet.chain))
                        .join(", ")
                    : "None yet"}
              </Fact>
            </dl>
            {canViewWallets && walletProfiles.length ? (
              <p className="mt-3 text-sm text-kos-muted">
                The addresses themselves are on the{" "}
                <Link
                  href={`/${params.org}/wallets`}
                  className="font-medium underline underline-offset-4 hover:text-kos-fg"
                >
                  Wallets page
                </Link>
                .
              </p>
            ) : null}
          </section>
        </div>
      </div>
    </>
  );
}

const day = (date: Date) =>
  date.toLocaleDateString("en-GB", {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  });

function Fact({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <div className="flex items-baseline justify-between gap-6 py-3">
      <dt className="text-kos-muted">{label}</dt>
      <dd className="min-w-0 text-right font-medium">{children}</dd>
    </div>
  );
}

function Line({
  title,
  detail,
  date,
  end,
}: {
  title: string;
  detail: string;
  date: Date;
  end: React.ReactNode;
}) {
  return (
    <li className="flex min-h-16 items-center gap-4 py-2.5">
      <span className="min-w-0 flex-1">
        <span className="block truncate font-medium">{title}</span>
        <span className="block truncate text-sm text-kos-muted">
          {detail}, <LocalTime inline value={date.toISOString()} />
        </span>
      </span>
      <span className="shrink-0">{end}</span>
    </li>
  );
}
