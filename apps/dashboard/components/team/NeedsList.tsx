"use client";

import Link from "next/link";
import { useState } from "react";
import { RaffleArt } from "@/components/member/RaffleArt";
import { IconCheck, IconUsers, IconCard, IconServer } from "@/components/icons";
import { needText, type TeamNeed } from "@/lib/team-needs";

const SHOWN = 4;
const KIND_ICONS = {
  server: IconServer,
  channels: IconServer,
  "task-proofs": IconCheck,
  "raid-proofs": IconUsers,
  rewards: IconCard,
} as const;

/** What is waiting for the team, most urgent first. */
export function NeedsList({
  needs,
  slug,
  now,
}: {
  needs: TeamNeed[];
  slug: string;
  now: number;
}) {
  const [all, setAll] = useState(false);
  const hidden = needs.length - SHOWN;
  return (
    <>
      <ul className="divide-y divide-kos-border border-y border-kos-border">
        {(all ? needs : needs.slice(0, SHOWN)).map((need, index) => {
          const text = needText(need, now);
          const Icon =
            KIND_ICONS[need.kind as keyof typeof KIND_ICONS] ?? IconCheck;
          return (
            <li
              key={`${need.kind}-${need.raffle?.id ?? "team"}`}
              className="flex flex-wrap items-center gap-x-4 gap-y-3 py-3.5"
            >
              {need.raffle ? (
                <RaffleArt
                  src={need.raffle.bannerUrl}
                  name={need.raffle.projectName}
                  className="kos-cut h-14 w-14 shrink-0 [--cut:10px]"
                />
              ) : (
                <span className="kos-cut flex h-14 w-14 shrink-0 items-center justify-center bg-kos-card text-kos-muted [--cut:10px]">
                  <Icon width={22} height={22} />
                </span>
              )}
              <div className="min-w-0 flex-1 basis-48">
                <h2 className="text-[17px] font-semibold leading-snug tracking-[-0.01em]">
                  {text.title}
                </h2>
                <p className="mt-0.5 text-sm text-kos-muted">{text.meta}</p>
              </div>
              <Link
                href={`/${slug}/${text.path}`}
                className={`kos-focus min-h-11 w-full sm:w-auto ${index === 0 ? "kos-btn-primary" : "kos-btn"}`}
              >
                {text.action}
              </Link>
            </li>
          );
        })}
      </ul>
      {hidden > 0 ? (
        <button
          type="button"
          onClick={() => setAll((open) => !open)}
          className="kos-focus mt-1 min-h-11 rounded-lg text-sm font-medium text-kos-muted hover:text-kos-fg"
        >
          {all ? "Show fewer" : `Show ${hidden} more`}
        </button>
      ) : null}
    </>
  );
}
