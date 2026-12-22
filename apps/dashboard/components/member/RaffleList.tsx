"use client";

import Link from "next/link";
import { useRef, useState } from "react";
import { Bone, Handoff } from "@/components/live/Handoff";
import { LiveColour, useArtColour } from "@/components/live/LiveColour";
import { SearchField } from "@/components/live/SearchField";
import { artChip } from "@/lib/live-colour";
import { PageTitle, Segmented } from "@/components/ui";
import {
  raffleStage,
  spotsText,
  stageText,
  type MemberRaffle,
} from "@/lib/member-raffles";
import { RaffleArt } from "./RaffleArt";
import { timeText } from "./RaffleRow";
import { ReconnectDiscordNotice } from "./ReconnectDiscordNotice";
import { useMemberRaffles, useNow } from "./useMemberRaffles";

type View = "open" | "entered" | "upcoming" | "ended";

const EMPTY: Record<View, string> = {
  open: "No raffles are open in your communities right now.",
  entered: "You haven’t entered a raffle that’s still running.",
  upcoming: "Nothing is scheduled yet.",
  ended: "No raffles have ended recently.",
};

export function RaffleList() {
  const { loading, error, membershipKnown, live, upcoming, ended } =
    useMemberRaffles();
  const now = useNow(20_000);
  const [view, setView] = useState<View>("open");
  const [query, setQuery] = useState("");
  const wanted = query.trim().toLowerCase();
  const matches = (raffle: MemberRaffle) =>
    !wanted ||
    `${raffle.projectName} ${raffle.org?.name ?? ""}`
      .toLowerCase()
      .includes(wanted);
  const lists: Record<View, MemberRaffle[]> = {
    open: live.filter(matches),
    entered: live.filter((raffle) => raffle.entered && matches(raffle)),
    upcoming: upcoming.filter(matches),
    ended: ended.filter(matches),
  };
  // The page takes the colours of the raffle the mouse rests on.
  const [lit, setLit] = useState<number | null>(null);
  const rest = useRef<number>();
  const shown =
    lists[view].find((raffle) => raffle.id === lit) ?? lists[view][0];
  function point(id: number | null) {
    window.clearTimeout(rest.current);
    if (id !== null) rest.current = window.setTimeout(() => setLit(id), 160);
  }
  const count = (key: View) => (loading ? "" : ` ${lists[key].length}`);

  return (
    <div data-testid="member-raffles-workspace">
      <PageTitle title="Raffles" />
      {shown ? (
        <LiveColour src={shown.bannerUrl} name={shown.projectName} />
      ) : null}
      {membershipKnown === false ? (
        <ReconnectDiscordNotice next="/me/raffles" />
      ) : null}
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <Segmented
          value={view}
          onChange={setView}
          options={[
            { key: "open", label: `Open${count("open")}` },
            { key: "entered", label: `Entered${count("entered")}` },
            { key: "upcoming", label: `Upcoming${count("upcoming")}` },
            { key: "ended", label: `Ended${count("ended")}` },
          ]}
        />
        <SearchField
          pageSearch
          value={query}
          onChange={setQuery}
          label="Search raffles"
          placeholder="Raffle or community"
        />
      </div>

      <Handoff
        ready={!loading}
        outline={<TilesOutline />}
        label="Loading raffles"
      >
        {error ? (
          <p role="alert" className="text-kos-muted">
            {error} This page keeps trying.
          </p>
        ) : lists[view].length === 0 ? (
          <div className="py-6">
            <p className="text-lg font-medium">
              {wanted ? `Nothing here matches “${query.trim()}”.` : EMPTY[view]}
            </p>
            {wanted ? (
              <button
                type="button"
                className="kos-btn mt-4"
                onClick={() => setQuery("")}
              >
                Clear the search
              </button>
            ) : view === "open" ? (
              <Link href="/me/communities?view=all" className="kos-btn mt-4">
                Find communities
              </Link>
            ) : null}
          </div>
        ) : (
          <ul className="grid gap-x-6 gap-y-9 sm:grid-cols-2 xl:grid-cols-3">
            {lists[view].map((raffle) => (
              <RaffleTile
                key={raffle.id}
                raffle={raffle}
                now={now}
                onPoint={point}
              />
            ))}
          </ul>
        )}
      </Handoff>
    </div>
  );
}

function TilesOutline() {
  return (
    <div className="grid gap-x-6 gap-y-9 sm:grid-cols-2 xl:grid-cols-3">
      {[0, 1, 2, 3, 4, 5].map((tile) => (
        <div key={tile}>
          <Bone className="kos-cut h-56 w-full [--cut:26px]" />
          <Bone className="mt-3.5 h-5 w-3/5" />
          <Bone className="mt-2.5 h-4 w-2/5" />
          <Bone className="mt-2.5 h-4 w-1/3" />
        </div>
      ))}
    </div>
  );
}

function RaffleTile({
  raffle,
  now,
  onPoint,
}: {
  raffle: MemberRaffle;
  now: number | null;
  onPoint: (id: number | null) => void;
}) {
  const colour = useArtColour(raffle.bannerUrl, raffle.projectName);
  const chip = colour ? artChip(colour) : null;
  const stage = raffleStage(raffle);
  const mine = stage === "entered" || stage === "won";
  const urgent = stage === "won-needs-wallet";
  return (
    <li>
      <Link
        href={`/me/raffles/${raffle.id}`}
        onPointerEnter={(event) => {
          if (event.pointerType === "mouse") onPoint(raffle.id);
        }}
        onPointerLeave={() => onPoint(null)}
        className="kos-focus group block rounded-xl transition-transform duration-300 ease-out hover:-translate-y-1.5 active:scale-[0.985]"
      >
        <span className="relative block">
          <RaffleArt
            src={raffle.bannerUrl}
            name={raffle.projectName}
            lively
            className="kos-cut h-56 w-full [--cut:26px]"
          />
          {now !== null ? (
            <span
              className="absolute bottom-0 right-0 border-l-4 border-t-4 border-kos-bg px-3 py-1.5 text-[15px] font-semibold tabular-nums"
              style={{ background: chip?.fill, color: chip?.ink }}
            >
              {raffle.status === "ENDED"
                ? `Ended ${timeText(raffle, now)}`
                : timeText(raffle, now)}
            </span>
          ) : null}
        </span>
        <span className="mt-3 block break-words text-xl font-semibold leading-tight tracking-[-0.02em] underline-offset-4 group-hover:underline">
          {raffle.projectName}
        </span>
        <span className="mt-1 block text-[15px] text-kos-muted">
          {spotsText(raffle)}
          {raffle.org ? ` from ${raffle.org.name}` : ""}
        </span>
        <span
          className={`mt-1 block text-[15px] font-medium ${
            urgent ? "text-kos-hot" : mine ? "text-kos-ok" : "text-kos-fg"
          }`}
        >
          {stageText(raffle)}
        </span>
      </Link>
    </li>
  );
}
