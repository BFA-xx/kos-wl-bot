import Link from "next/link";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/db";
import { getSessionUser } from "@/lib/auth";
import { MoreList } from "@/components/live/MoreList";
import { RaffleArt } from "@/components/member/RaffleArt";
import { Empty, PageTitle, SectionTitle, StatusBadge } from "@/components/ui";
import { plural } from "@/lib/format";
import { memberWinWhere } from "@/lib/member-raffles";
import { walletChainLabel } from "@/lib/wallet-validation";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const day = (date: Date) =>
  date.toLocaleDateString("en-GB", { day: "numeric", month: "short" });
const month = (date: Date) =>
  date.toLocaleDateString("en-GB", { month: "long", year: "numeric" });

export default async function MeHistoryPage() {
  const user = await getSessionUser();
  if (!user) redirect("/login?next=/me/history");

  const [wins, entries] = await Promise.all([
    prisma.winner.findMany({
      where: memberWinWhere(user.id),
      orderBy: { selectedAt: "desc" },
      take: 50,
      select: {
        id: true,
        raffleId: true,
        position: true,
        selectedAt: true,
        raffle: {
          select: { projectName: true, title: true, bannerUrl: true },
        },
        wallet: { select: { chain: true } },
      },
    }),
    prisma.participant.findMany({
      where: { userId: user.id },
      orderBy: { enteredAt: "desc" },
      take: 100,
      include: {
        raffle: {
          select: {
            projectName: true,
            title: true,
            status: true,
            bannerUrl: true,
          },
        },
      },
    }),
  ]);

  const months = new Map<string, typeof entries>();
  for (const entry of entries) {
    const name = month(entry.enteredAt);
    months.set(name, [...(months.get(name) ?? []), entry]);
  }

  const won = new Set(wins.map((win) => win.raffleId));

  return (
    <>
      <PageTitle
        title="History"
        subtitle={
          entries.length === 0
            ? "Every raffle you enter is kept here."
            : `${plural(entries.length, "raffle")} entered, ${wins.length} won.`
        }
      />

      {wins.length > 0 ? (
        <section className="mb-14">
          <SectionTitle>Won</SectionTitle>
          <ul className="grid grid-cols-2 gap-x-5 gap-y-8 lg:grid-cols-3 2xl:grid-cols-4">
            {wins.map((win) => (
              <li key={win.id} className="min-w-0">
                <Link
                  href={`/me/raffles/${win.raffleId}`}
                  className="kos-focus group block rounded-xl"
                >
                  <RaffleArt
                    src={win.raffle.bannerUrl}
                    name={win.raffle.projectName}
                    lively
                    className="kos-cut aspect-[5/4] w-full transition-transform duration-300 [--cut:22px] group-hover:-translate-y-1"
                  />
                  <p className="mt-3 truncate text-lg font-semibold leading-tight tracking-[-0.02em] underline-offset-4 group-hover:underline">
                    {win.raffle.projectName}
                  </p>
                  <p className="mt-0.5 text-sm text-kos-muted">
                    {win.wallet
                      ? `${walletChainLabel(win.wallet.chain)} wallet sent`
                      : win.raffle.title}
                    , {day(win.selectedAt)}
                  </p>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {entries.length === 0 ? (
        <Empty
          action={
            <Link href="/me/raffles" className="kos-btn-primary">
              Find a raffle
            </Link>
          }
        >
          You haven’t entered a raffle yet.
        </Empty>
      ) : (
        <div className="space-y-10">
          {[...months].map(([name, rows]) => (
            <section key={name}>
              <SectionTitle>{name}</SectionTitle>
              <MoreList step={12}>
                {rows.map((entry) => (
                  <li key={entry.id}>
                    <Link
                      href={`/me/raffles/${entry.raffleId}`}
                      className="kos-focus group flex min-h-16 items-center gap-3.5 rounded-xl py-2.5"
                    >
                      <RaffleArt
                        src={entry.raffle.bannerUrl}
                        name={entry.raffle.projectName}
                        className="kos-cut h-12 w-12 shrink-0 transition-transform duration-300 [--cut:9px] group-hover:-rotate-3 group-hover:scale-110"
                      />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate font-semibold transition-transform duration-300 group-hover:translate-x-1">
                          {entry.raffle.projectName}
                        </span>
                        <span className="block truncate text-sm text-kos-muted">
                          {entry.raffle.title}
                        </span>
                      </span>
                      {won.has(entry.raffleId) ? (
                        <StatusBadge status="VALID" word="Won" />
                      ) : (
                        <StatusBadge status={entry.raffle.status} />
                      )}
                      <span className="w-14 shrink-0 text-right text-sm tabular-nums text-kos-muted">
                        {day(entry.enteredAt)}
                      </span>
                    </Link>
                  </li>
                ))}
              </MoreList>
            </section>
          ))}
        </div>
      )}
    </>
  );
}
