import Link from "next/link";
import { redirect } from "next/navigation";
import { DiscordMark } from "@/components/DiscordButton";
import { Face } from "@/components/Face";
import { KosStandingCard } from "@/components/KosStandingCard";
import { TelegramConnectCard } from "@/components/TelegramConnectCard";
import { XConnectCard } from "@/components/XConnectCard";
import { AccountRow } from "@/components/member/AccountRow";
import { Figures, SectionTitle } from "@/components/ui";
import { getSessionUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { memberWinWhere } from "@/lib/member-raffles";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const day = (date: Date) =>
  date.toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });

export default async function MeProfilePage() {
  const user = await getSessionUser();
  if (!user) redirect("/login?next=/me/profile");

  const [x, telegram, entryCount, winCount, orgCount] = await Promise.all([
    prisma.connectedAccount.findUnique({
      where: { userId_provider: { userId: user.id, provider: "X" } },
    }),
    prisma.connectedAccount.findUnique({
      where: { userId_provider: { userId: user.id, provider: "TELEGRAM" } },
    }),
    prisma.participant.count({ where: { userId: user.id } }),
    prisma.winner.count({ where: memberWinWhere(user.id) }),
    prisma.organizationMember.count({
      where: { userId: user.id, status: "ACTIVE" },
    }),
  ]);
  const meta = (x?.metadata ?? {}) as { avatar?: string | null };

  const name = user.globalName ?? user.username;

  return (
    <>
      <header className="mb-9 flex flex-wrap items-center gap-x-7 gap-y-5">
        <Face
          name={name}
          src={user.avatarUrl}
          className="h-24 w-24 sm:h-32 sm:w-32"
        />
        <div className="min-w-0 flex-1 basis-60">
          <h1 className="break-words text-[clamp(2.5rem,7vw,5rem)] font-semibold leading-[0.95] tracking-[-0.055em]">
            {name}
          </h1>
          <p className="mt-2 text-[15px] text-kos-muted">
            @{user.username}. One account for every community on Mazli.
          </p>
        </div>
      </header>

      <Figures
        items={[
          { label: "Raffles entered", value: entryCount },
          { label: "Raffles won", value: winCount },
          { label: "Teams you’re on", value: orgCount },
        ]}
      />

      <div className="grid gap-x-14 gap-y-12 lg:grid-cols-2">
        <section className="min-w-0">
          <SectionTitle>Your accounts</SectionTitle>
          <ul className="divide-y divide-kos-border border-t border-kos-border">
            {/* Discord is the login, so it is always connected. */}
            <AccountRow
              mark={<DiscordMark />}
              name="Discord"
              detail={`@${user.username}, how you sign in`}
            />
            <XConnectCard
              linked={
                x
                  ? {
                      handle: x.handle ?? x.displayName ?? "connected account",
                      avatar: meta.avatar ?? null,
                      since: day(x.createdAt),
                    }
                  : null
              }
            />
            <TelegramConnectCard
              linked={
                telegram
                  ? {
                      handle: telegram.handle,
                      displayName: telegram.displayName,
                      since: day(telegram.createdAt),
                    }
                  : null
              }
            />
          </ul>
        </section>

        <KosStandingCard />
      </div>

      {/* On phones these live here instead of in the header. */}
      <div className="mt-12 grid gap-3 md:hidden">
        <Link href="/" className="kos-btn min-h-12">
          Open team dashboard
        </Link>
        <form action="/api/auth/logout" method="post">
          <button className="kos-btn min-h-12 w-full">Sign out</button>
        </form>
      </div>
    </>
  );
}
