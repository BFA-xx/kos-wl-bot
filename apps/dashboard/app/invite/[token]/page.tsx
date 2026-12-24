import { redirect } from "next/navigation";
import { prisma } from "@/lib/db";
import { getSessionUser } from "@/lib/auth";
import Link from "next/link";
import { AcceptInvite } from "@/components/AcceptInvite";
import { MazliLogo } from "@/components/MazliLogo";
import { LiveColour } from "@/components/live/LiveColour";
import { RaffleArt } from "@/components/member/RaffleArt";
import { TEAM_ROLES } from "@/lib/team-roles";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export default async function InvitePage({
  params,
}: {
  params: { token: string };
}) {
  const user = await getSessionUser();
  if (!user)
    redirect(`/login?next=${encodeURIComponent(`/invite/${params.token}`)}`);

  const invite = await prisma.organizationInvite.findUnique({
    where: { token: params.token },
    include: { organization: true, role: { select: { name: true } } },
  });

  const valid = invite && !invite.acceptedAt && invite.expiresAt > new Date();
  const team = valid ? invite.organization : null;

  return (
    <main className="mx-auto grid min-h-dvh max-w-[1360px] gap-x-14 px-4 pb-10 sm:px-6 lg:grid-cols-[1fr_1.05fr] lg:px-8 lg:pb-8">
      {team ? <LiveColour name={team.name} src={team.logoUrl} /> : null}
      <div className="order-2 flex min-w-0 flex-col lg:order-1">
        <div className="hidden h-24 items-center lg:flex">
          <MazliLogo className="h-6" />
        </div>
        <div className="flex flex-1 flex-col pt-8 lg:justify-center lg:pb-24 lg:pt-0">
          {valid && team ? (
            <>
              <h1 className="max-w-[14ch] break-words text-[46px] font-semibold leading-[0.96] tracking-[-0.055em] sm:text-7xl">
                Join the {team.name} team
              </h1>
              <p className="mt-5 max-w-[42ch] text-lg leading-snug text-kos-muted">
                You’ll be their{" "}
                <strong className="font-semibold text-kos-fg">
                  {invite.role.name}
                </strong>
                . {TEAM_ROLES[invite.role.name] ?? ""}
              </p>
              <AcceptInvite token={params.token} slug={team.slug} />
            </>
          ) : (
            <>
              <h1 className="max-w-[12ch] text-[46px] font-semibold leading-[0.96] tracking-[-0.055em] sm:text-7xl">
                This invite doesn’t work any more
              </h1>
              <p className="mt-5 max-w-[42ch] text-lg leading-snug text-kos-muted">
                It was already used, or it ran out. Ask the team for a new one.
              </p>
              <Link
                href="/"
                className="kos-btn mt-8 min-h-12 self-start px-6 text-base"
              >
                Go home
              </Link>
            </>
          )}
        </div>
      </div>
      <div className="order-1 -mx-4 h-[34dvh] sm:-mx-6 lg:order-2 lg:mx-0 lg:h-auto lg:py-8">
        <RaffleArt
          src={team ? (team.bannerUrl ?? team.logoUrl) : null}
          name={team?.name ?? "an old invite"}
          lively
          className={`h-full w-full lg:kos-cut lg:[--cut:64px] ${team ? "" : "opacity-50 grayscale"}`}
        />
      </div>
      <div className="absolute left-4 top-5 lg:hidden">
        <MazliLogo className="h-6" />
      </div>
    </main>
  );
}
