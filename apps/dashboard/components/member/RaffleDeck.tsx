"use client";

import Link from "next/link";
import { IconArrowDown } from "@/components/icons";
import { CardStack } from "@/components/live/CardStack";
import { Bone } from "@/components/live/Handoff";
import { LiveColour, useArtColour } from "@/components/live/LiveColour";
import { artChip } from "@/lib/live-colour";
import {
  raffleStage,
  spotsText,
  stageText,
  type MemberRaffle,
} from "@/lib/member-raffles";
import { RaffleArt } from "./RaffleArt";
import { timeText } from "./RaffleRow";

const ACTIONS: Partial<Record<ReturnType<typeof raffleStage>, string>> = {
  steps: "Finish",
  open: "Enter",
  "won-needs-wallet": "Add wallet",
};

/**
 * The raffles that matter now, as a stack of cards. Throw one aside, use the
 * arrows or pick a square, and the page takes on the next raffle's colours.
 */
export function RaffleDeck({
  raffles,
  index,
  onIndex,
  now,
}: {
  raffles: MemberRaffle[];
  index: number;
  onIndex: (index: number) => void;
  now: number | null;
}) {
  const count = raffles.length;
  const raffle = raffles[index]!;
  const step = (by: number) => onIndex((index + by + count) % count);
  const action = ACTIONS[raffleStage(raffle)];
  const href = `/me/raffles/${raffle.id}`;
  return (
    <section
      aria-label="Next up"
      aria-roledescription={count > 1 ? "carousel" : undefined}
      onKeyDown={(event) => {
        if (count < 2) return;
        if (event.key === "ArrowRight") step(1);
        if (event.key === "ArrowLeft") step(-1);
      }}
    >
      <LiveColour src={raffle.bannerUrl} name={raffle.projectName} />
      <CardStack
        items={raffles}
        keyOf={(item) => item.id}
        index={index}
        onIndex={onIndex}
        className={`h-64 [--peek:28px] sm:h-96 sm:[--peek:46px] lg:h-[460px] ${
          count > 2 ? "mr-9 sm:mr-16" : count > 1 ? "mr-5 sm:mr-9" : ""
        }`}
      >
        {(item, top) => <DeckCard raffle={item} now={now} top={top} />}
      </CardStack>

      <div className="mt-5 flex items-end gap-4">
        <div key={raffle.id} className="kos-fade min-w-0 flex-1">
          <h1 className="break-words text-[34px] font-semibold leading-[1.05] tracking-[-0.035em] sm:text-5xl">
            {raffle.projectName}
          </h1>
          <p className="mt-1.5 text-[15px] text-kos-muted">
            {spotsText(raffle)}, {lowerFirst(stageText(raffle))}
          </p>
        </div>
        <Link
          href={href}
          data-magnetic
          className={`${action ? "kos-btn-primary" : "kos-btn"} min-h-12 shrink-0 px-6 text-base`}
        >
          {action ?? "View"}
        </Link>
      </div>

      {count > 1 ? (
        <div className="mt-3 flex items-center justify-between gap-3">
          <div className="-ml-2.5 flex min-w-0 flex-wrap">
            {raffles.map((item, place) => (
              <Pick
                key={item.id}
                raffle={item}
                chosen={place === index}
                onPick={() => onIndex(place)}
              />
            ))}
          </div>
          <div className="flex shrink-0 gap-2">
            <button
              type="button"
              aria-label="Previous raffle"
              onClick={() => step(-1)}
              className="kos-btn kos-focus h-11 w-11 px-0"
            >
              <IconArrowDown className="rotate-90" width={18} height={18} />
            </button>
            <button
              type="button"
              aria-label="Next raffle"
              onClick={() => step(1)}
              className="kos-btn kos-focus h-11 w-11 px-0"
            >
              <IconArrowDown className="-rotate-90" width={18} height={18} />
            </button>
          </div>
        </div>
      ) : null}
    </section>
  );
}

/** The shape of the deck while the raffles load. */
export function DeckOutline() {
  return (
    <div>
      <Bone className="kos-cut mr-9 h-64 [--cut:34px] sm:mr-16 sm:h-96 lg:h-[460px]" />
      <div className="mt-5 flex items-end gap-4">
        <div className="min-w-0 flex-1">
          <Bone className="h-10 w-3/5 sm:h-12" />
          <Bone className="mt-3 h-4 w-2/5" />
        </div>
        <Bone className="h-12 w-28 !rounded-xl" />
      </div>
    </div>
  );
}

function DeckCard({
  raffle,
  now,
  top,
}: {
  raffle: MemberRaffle;
  now: number | null;
  top: boolean;
}) {
  const colour = useArtColour(raffle.bannerUrl, raffle.projectName);
  const chip = colour ? artChip(colour) : null;
  const time = timeText(raffle, now);
  const lead =
    raffle.status === "LIVE"
      ? time === "Closing"
        ? time
        : `Ends in ${time}`
      : raffle.status === "UPCOMING"
        ? `Opens ${time.replace(/^T/u, "t")}`
        : `Ended ${time}`;
  return (
    <Link
      href={`/me/raffles/${raffle.id}`}
      draggable={false}
      tabIndex={top ? undefined : -1}
      aria-label={`Open ${raffle.projectName}`}
      className="kos-focus relative block h-full"
    >
      <RaffleArt
        src={raffle.bannerUrl}
        name={raffle.projectName}
        lively={top}
        whole="if-soft"
        className="kos-cut h-full w-full [--cut:34px]"
      />
      {time && top ? (
        <span
          className="absolute bottom-0 right-0 border-l-[5px] border-t-[5px] border-kos-bg px-4 py-2.5 text-base font-semibold tabular-nums"
          style={{ background: chip?.fill, color: chip?.ink }}
        >
          {lead}
        </span>
      ) : null}
    </Link>
  );
}

function Pick({
  raffle,
  chosen,
  onPick,
}: {
  raffle: MemberRaffle;
  chosen: boolean;
  onPick: () => void;
}) {
  const colour = useArtColour(raffle.bannerUrl, raffle.projectName);
  return (
    <button
      type="button"
      onClick={onPick}
      aria-label={`Show ${raffle.projectName}`}
      aria-current={chosen || undefined}
      className="kos-focus group flex h-11 w-9 items-center justify-center rounded-lg"
    >
      <span
        aria-hidden
        className={`kos-cut block h-4 w-4 transition-transform duration-300 [--cut:4px] ${
          chosen ? "scale-150" : "group-hover:scale-125"
        }`}
        style={{
          background: colour ? artChip(colour).fill : "rgb(var(--kos-border))",
        }}
      />
    </button>
  );
}

const lowerFirst = (text: string) =>
  text.charAt(0).toLowerCase() + text.slice(1);
