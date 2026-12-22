"use client";

import Link from "next/link";
import { useRef, useState } from "react";
import { deckRaffles, homeRows, pickFeatured } from "@/lib/member-raffles";
import { Handoff, RowBones } from "@/components/live/Handoff";
import { DeckOutline, RaffleDeck } from "./RaffleDeck";
import { RaffleRow } from "./RaffleRow";
import { ReconnectDiscordNotice } from "./ReconnectDiscordNotice";
import { useMemberRaffles, useNow } from "./useMemberRaffles";

export function MemberHome({ telegramLinked }: { telegramLinked: boolean }) {
  const { loading, error, membershipKnown, live, upcoming, ended } =
    useMemberRaffles();
  const now = useNow(20_000);
  const all = [...live, ...upcoming, ...ended];
  const featured = pickFeatured(all);
  const rows = homeRows(all, featured?.id, now ?? 0);
  const deck = featured ? deckRaffles(all, featured) : [];
  // By id, so a refresh that reorders the raffles doesn't switch the card.
  const [shown, setShown] = useState<number | null>(null);
  const index = Math.max(
    0,
    deck.findIndex((raffle) => raffle.id === shown),
  );
  const peek = useRef<number>();

  /** Resting on a raffle in the list brings its card to the top. */
  function point(id: number | null) {
    window.clearTimeout(peek.current);
    if (id !== null) peek.current = window.setTimeout(() => setShown(id), 140);
  }

  return (
    <div data-testid="member-home">
      {membershipKnown === false ? <ReconnectDiscordNotice next="/me" /> : null}

      <div className="grid gap-8 lg:grid-cols-[minmax(0,1.5fr)_minmax(320px,1fr)] lg:gap-12">
        <Handoff
          ready={!loading}
          outline={<DeckOutline />}
          label="Loading your raffles"
          className="min-w-0"
        >
          {featured ? (
            <RaffleDeck
              raffles={deck}
              index={index}
              onIndex={(next) => setShown(deck[next]!.id)}
              now={now}
            />
          ) : (
            <div>
              <h1 className="max-w-[14ch] text-4xl font-semibold leading-[1.05] tracking-[-0.04em] sm:text-5xl">
                {error ? "Your raffles didn’t load" : "Nothing open right now"}
              </h1>
              <p className="mt-3 max-w-[46ch] text-base text-kos-muted">
                {error
                  ? `${error} This page keeps trying.`
                  : "When one of your communities starts a raffle, it shows up here."}
              </p>
              {error ? null : (
                <Link
                  href="/me/communities?view=all"
                  className="kos-btn-primary mt-6"
                >
                  Find communities
                </Link>
              )}
            </div>
          )}
        </Handoff>

        <section aria-labelledby="your-raffles" className="min-w-0">
          <div className="flex items-baseline justify-between gap-4">
            <h2
              id="your-raffles"
              className="text-lg font-semibold tracking-[-0.015em]"
            >
              Your raffles
            </h2>
            <Link
              href="/me/raffles"
              className="kos-focus -my-3 py-3 text-[15px] font-medium text-kos-muted hover:text-kos-fg"
            >
              See all
            </Link>
          </div>
          <Handoff
            ready={!loading}
            outline={<RowBones art rows={5} />}
            label="Loading your list"
            className="mt-2"
          >
            {rows.length > 0 ? (
              <ul>
                {rows.map((raffle) => (
                  <RaffleRow
                    key={raffle.id}
                    raffle={raffle}
                    now={now}
                    onPoint={point}
                  />
                ))}
              </ul>
            ) : (
              <p className="mt-3 text-[15px] text-kos-muted">
                {featured
                  ? "Nothing else at the moment."
                  : "Raffles you enter are listed here with their results."}
              </p>
            )}
          </Handoff>

          {telegramLinked ? null : (
            <div className="mt-6 flex items-center gap-4 border-t border-kos-border pt-5">
              <div className="min-w-0 flex-1">
                <div className="font-semibold">Connect Telegram</div>
                <p className="text-sm text-kos-muted">
                  Enter raffles from your chats.
                </p>
              </div>
              <Link href="/me/profile" className="kos-btn shrink-0">
                Connect
              </Link>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
