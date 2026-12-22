"use client";

import { Loading } from "@/components/live/Handoff";
import { Empty, SectionTitle } from "@/components/ui";
import { RaffleRow } from "./RaffleRow";
import { useMemberRaffles, useNow } from "./useMemberRaffles";

/** Open raffles that ask for something before you're in. */
export function RafflesWithSteps() {
  const { loading, live } = useMemberRaffles();
  const now = useNow(60_000);
  const raffles = live.filter(
    (raffle) => !raffle.entered && raffle.tasks.length > 0,
  );
  return (
    <section>
      <SectionTitle>Raffles with steps to do</SectionTitle>
      {loading ? (
        <Loading label="Loading raffles" art rows={2} />
      ) : raffles.length === 0 ? (
        <Empty>No open raffle is waiting for a step from you.</Empty>
      ) : (
        <ul className="divide-y divide-kos-border border-t border-kos-border">
          {raffles.map((raffle) => (
            <RaffleRow key={raffle.id} raffle={raffle} now={now} />
          ))}
        </ul>
      )}
    </section>
  );
}
