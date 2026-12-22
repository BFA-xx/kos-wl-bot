"use client";

import Link from "next/link";
import {
  dayAndTime,
  raffleStage,
  spotsText,
  stageText,
  type MemberRaffle,
} from "@/lib/member-raffles";
import { publicRafflePath } from "@/lib/raffle-share";
import { Bone, Handoff, RowBones } from "@/components/live/Handoff";
import { LiveColour } from "@/components/live/LiveColour";
import { Rolling } from "@/components/live/Rolling";
import { useJustTurned } from "@/components/live/useJustTurned";
import { WorkButton } from "@/components/live/WorkButton";
import { EntryTicket } from "./EntryTicket";
import { RaffleArt } from "./RaffleArt";
import { ActionBar, BackLink, fillStyle } from "./RaffleChrome";
import { RaffleSteps } from "./RaffleSteps";
import { RaffleTiming } from "./RaffleTiming";
import { WinnerCard } from "./WinnerCard";
import { useMemberRaffle } from "./useMemberRaffles";

export function RaffleScreen({ id }: { id: number }) {
  const state = useMemberRaffle(id);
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
    <div className="md:grid md:grid-cols-[minmax(0,1.35fr)_minmax(340px,1fr)] md:gap-10 lg:gap-14">
      <Bone className="-mx-4 h-[300px] !rounded-none sm:-mx-6 sm:h-[380px] md:kos-cut md:mx-0 md:h-[min(620px,calc(100dvh-8rem))] md:[--cut:56px]" />
      <div className="pt-5 md:pt-16">
        <Bone className="h-12 w-4/5 lg:h-16" />
        <Bone className="mt-4 h-4 w-1/2" />
        <Bone className="mt-8 h-14 w-2/3" />
        <div className="mt-8">
          <RowBones rows={3} />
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
  const entryCount = entry?.entryCount ?? raffle.entryCount;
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
    <article className="md:grid md:grid-cols-[minmax(0,1.35fr)_minmax(340px,1fr)] md:gap-10 lg:gap-14">
      <LiveColour src={raffle.bannerUrl} name={raffle.projectName} />
      <div className="relative -mx-4 sm:-mx-6 md:mx-0">
        <RaffleArt
          lively
          whole
          src={raffle.bannerUrl}
          name={raffle.projectName}
          className="h-[300px] w-full sm:h-[380px] md:kos-cut md:sticky md:top-24 md:h-[min(620px,calc(100dvh-8rem))] md:[--cut:56px]"
        />
        <BackLink className="absolute left-4 top-4 md:hidden" />
      </div>

      <div className="min-w-0 pt-5 md:pt-0">
        <div className="hidden md:block">
          <BackLink />
        </div>
        <h1 className="break-words text-[40px] font-semibold leading-none tracking-[-0.04em] md:mt-5 lg:text-6xl">
          {raffle.projectName}
        </h1>
        <p className="mt-2.5 text-[15px] text-kos-muted lg:text-base">
          {spotsText(raffle)}
          {raffle.org ? ` from ${raffle.org.name}` : ""}
          {entryCount !== null ? (
            <>
              , <Rolling value={entryCount} /> entered
            </>
          ) : null}
        </p>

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

        {raffle.description ? (
          <p className="mb-5 max-w-[60ch] whitespace-pre-line break-words text-[15px] leading-relaxed text-kos-muted">
            {raffle.description}
          </p>
        ) : null}

        <RaffleSteps
          tasks={raffle.tasks}
          gates={live && !entered ? (entry?.gates ?? []) : []}
          xLinked={state.xLinked}
          open={live}
          busy={state.busy}
          notes={state.notes}
          onOpen={state.openTask}
          onConfirm={state.confirmTask}
        />

        {publicHref && !showResults ? (
          <Link
            href={publicHref}
            className="kos-focus mt-5 inline-flex min-h-11 items-center text-[15px] font-medium text-kos-muted underline-offset-4 hover:text-kos-fg hover:underline"
          >
            Open the public page
          </Link>
        ) : null}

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
      </div>
    </article>
  );
}
