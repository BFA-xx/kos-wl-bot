"use client";

import Link from "next/link";
import {
  dayAndTime,
  raffleStage,
  stageText,
  type MemberRaffle,
} from "@/lib/member-raffles";
import { raffleFacts } from "@/lib/raffle-project";
import { publicRafflePath } from "@/lib/raffle-share";
import { Bone, Handoff, RowBones } from "@/components/live/Handoff";
import { LiveColour } from "@/components/live/LiveColour";
import { useJustTurned } from "@/components/live/useJustTurned";
import { WorkButton } from "@/components/live/WorkButton";
import { EntryTicket } from "./EntryTicket";
import { ActionBar, BackLink, fillStyle } from "./RaffleChrome";
import {
  AboutProject,
  RAFFLE_FRAME,
  RaffleHead,
  RafflePage,
} from "./RafflePage";
import { RaffleSteps } from "./RaffleSteps";
import { RaffleTiming } from "./RaffleTiming";
import { WinnerCard } from "./WinnerCard";
import { useMemberRaffle } from "./useMemberRaffles";

export function RaffleScreen({
  id,
  connectX = false,
}: {
  id: number;
  connectX?: boolean;
}) {
  const state = useMemberRaffle(id, connectX);
  const justEntered = useJustTurned(state.entry?.entered);

  if (!state.raffle && state.error)
    return (
      <div className="pt-6 md:pt-0">
        <BackLink />
        <p role="alert" className="mt-6 text-lg font-medium">
          {state.error}
        </p>
      </div>
    );
  return (
    <Handoff
      ready={Boolean(state.raffle)}
      outline={<RaffleOutline />}
      label="Loading raffle"
    >
      {state.raffle ? (
        <Raffle state={state} raffle={state.raffle} justEntered={justEntered} />
      ) : null}
    </Handoff>
  );
}

function RaffleOutline() {
  return (
    <div className="pt-4 md:pt-0">
      <Bone className="mb-4 h-5 w-24" />
      <div className="lg:grid lg:grid-cols-[minmax(0,1.35fr)_minmax(340px,1fr)] lg:gap-x-16">
        <div>
          <Bone className={RAFFLE_FRAME} />
          <Bone className="mt-8 h-10 w-3/5 md:h-12" />
          <Bone className="mt-3 h-4 w-1/3" />
          <Bone className="mt-6 h-[74px] w-full" />
        </div>
        <div className="pt-6 lg:pt-0">
          <Bone className="h-14 w-full" />
          <div className="mt-8">
            <RowBones rows={3} />
          </div>
        </div>
      </div>
    </div>
  );
}

function Raffle({
  state,
  raffle,
  justEntered,
}: {
  state: ReturnType<typeof useMemberRaffle>;
  raffle: MemberRaffle;
  justEntered: boolean;
}) {
  const { entry } = state;
  const stage = raffleStage(raffle);
  if (raffle.won && (stage === "won" || stage === "won-needs-wallet"))
    return (
      <>
        <LiveColour src={raffle.bannerUrl} name={raffle.projectName} />
        <WinnerCard raffle={raffle} win={raffle.won} />
      </>
    );

  const live = raffle.status === "LIVE";
  const entered = entry?.entered ?? raffle.entered;
  // Null when the team hides it, and for everyone unless entries are open.
  const entryCount = !live
    ? null
    : entry
      ? entry.entryCount
      : raffle.entryCount;
  const blockers = entry?.gates.filter((gate) => !gate.ok).length ?? 0;
  const passed = entry ? entry.gates.length - blockers : 0;
  const showResults =
    !live && stage !== "upcoming" && raffle.org && !raffle.resultsPending;
  const publicHref = raffle.org
    ? publicRafflePath({
        raffleId: raffle.id,
        organizationSlug: raffle.org.slug,
        projectName: raffle.projectName,
      })
    : null;

  return (
    <div className="pt-3 md:pt-0">
      <LiveColour src={raffle.bannerUrl} name={raffle.projectName} />
      <div className="mb-2 md:mb-3">
        <BackLink />
      </div>
      <RafflePage
        art={raffle.bannerUrl}
        name={raffle.projectName}
        stickAt="lg:top-24"
        head={
          <RaffleHead
            name={raffle.projectName}
            logoUrl={raffle.project?.logoUrl ?? null}
            host={
              raffle.org ? (
                <>
                  Hosted by{" "}
                  <Link
                    href={`/c/${raffle.org.slug}`}
                    className="kos-focus font-medium text-kos-fg underline-offset-4 hover:underline"
                  >
                    {raffle.org.name}
                  </Link>
                </>
              ) : null
            }
            facts={raffleFacts({
              title: raffle.title,
              spots: raffle.spots,
              entryCount,
              chains: raffle.chains ?? [],
            })}
          />
        }
        panel={
          <>
            <RaffleTiming
              status={raffle.status}
              startAt={raffle.startAt}
              endAt={raffle.endAt}
              over={stageText(raffle)}
            />

            {live && entered ? (
              <EntryTicket
                src={raffle.bannerUrl}
                name={raffle.projectName}
                detail={`Closes ${dayAndTime(raffle.endAt, Date.now()).replace(/^To/u, "to")}. Winners are drawn after that.`}
                fresh={justEntered}
              />
            ) : null}

            <RaffleSteps
              tasks={raffle.tasks}
              gates={live && !entered ? (entry?.gates ?? []) : []}
              xLinked={state.xLinked}
              connectUrl={`/api/connect/x/start?raffle=${raffle.id}`}
              open={live}
              busy={state.busy}
              notes={state.notes}
              onOpen={state.openTask}
              onConfirm={state.confirmTask}
            />

            <ActionBar message={state.message}>
              {live ? (
                entered ? (
                  <button
                    type="button"
                    onClick={state.leave}
                    disabled={state.busy !== null}
                    className="kos-btn min-h-[54px] flex-1 px-6 text-base md:flex-none"
                  >
                    {state.busy === "leave" ? "Leaving…" : "Leave raffle"}
                  </button>
                ) : (
                  <WorkButton
                    data-magnetic
                    busy={state.busy === "enter"}
                    failed={Boolean(state.message)}
                    busyLabel="Entering…"
                    onClick={state.enter}
                    disabled={state.busy !== null || !entry?.canEnter}
                    className={`${blockers > 0 && !entry?.discordOnly ? "kos-btn-filling" : "kos-btn-primary"} min-h-[54px] flex-1 text-[17px]`}
                    style={fillStyle(passed, passed + blockers)}
                  >
                    {entry?.canEnter
                      ? "Enter raffle"
                      : entry
                        ? entry.discordOnly
                          ? "Enter this one in Discord"
                          : `${blockers} ${blockers === 1 ? "step" : "steps"} left`
                        : state.entryFailed
                          ? "Couldn’t check your entry"
                          : "Checking your entry…"}
                  </WorkButton>
                )
              ) : showResults && publicHref ? (
                <Link
                  href={publicHref}
                  className="kos-btn-primary min-h-[54px] flex-1 text-[17px]"
                >
                  See results
                </Link>
              ) : null}
            </ActionBar>
            {publicHref && !showResults ? (
              <Link
                href={publicHref}
                className="kos-focus mt-4 md:mt-0 inline-flex min-h-11 items-center text-[15px] font-medium text-kos-muted underline-offset-4 hover:text-kos-fg hover:underline"
              >
                Open the public page
              </Link>
            ) : null}
          </>
        }
      >
        <AboutProject
          name={raffle.projectName}
          project={raffle.project ?? { logoUrl: null, bio: null, links: [] }}
          description={raffle.description}
        />
      </RafflePage>
    </div>
  );
}
