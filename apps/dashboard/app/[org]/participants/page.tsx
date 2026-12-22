"use client";

import useSWR from "swr";
import Link from "next/link";
import { useDeferredValue, useMemo, useState } from "react";
import { useParams } from "next/navigation";
import { Face } from "@/components/Face";
import { Empty, Figures, PageTitle, Segmented } from "@/components/ui";
import { ago, plural } from "@/lib/format";
import { Loading } from "@/components/live/Handoff";
import { SearchField } from "@/components/live/SearchField";
import { useMore } from "@/components/live/useMore";
import { RaffleArt } from "@/components/member/RaffleArt";
import { useNow } from "@/components/member/useMemberRaffles";

const fetcher = (url: string) => fetch(url).then((r) => r.json());

interface Row {
  userId: string;
  username: string;
  enteredAt: string;
  flagged: boolean;
  flagReason: string | null;
  raffleId: number;
  project: string;
  bannerUrl: string | null;
}

interface Person {
  userId: string;
  name: string;
  latest: string;
  entries: Row[];
  flags: string[];
}

/** The newest entries, as many as the server sends at once. */
const MOST = 500;

/** One line per person, newest first, instead of one per entry. */
function byPerson(rows: Row[]): Person[] {
  const people = new Map<string, Person>();
  for (const row of rows) {
    const person = people.get(row.userId) ?? {
      userId: row.userId,
      name: row.username,
      latest: row.enteredAt,
      entries: [],
      flags: [],
    };
    person.entries.push(row);
    if (row.flagged) person.flags.push(row.flagReason ?? "Flagged");
    people.set(row.userId, person);
  }
  return [...people.values()];
}

export default function ParticipantsPage() {
  const { org } = useParams<{ org: string }>();
  const [query, setQuery] = useState("");
  const [only, setOnly] = useState<"all" | "flagged">("all");
  const words = useDeferredValue(query.trim().toLowerCase());
  const now = useNow(30_000);
  const { data } = useSWR<{
    uniqueEntrants: number;
    participants: Row[];
    error?: string;
  }>(`/api/${org}/participants`, fetcher);

  const people = useMemo(() => byPerson(data?.participants ?? []), [data]);
  const flagged = people.filter((person) => person.flags.length > 0).length;
  const found = people.filter(
    (person) =>
      (only === "all" || person.flags.length > 0) &&
      (!words ||
        person.name.toLowerCase().includes(words) ||
        person.userId.includes(words) ||
        person.entries.some((entry) =>
          entry.project.toLowerCase().includes(words),
        )),
  );
  const { shown, more } = useMore(found, 25, `${only} ${words}`);

  return (
    <>
      <PageTitle
        title="Participants"
        subtitle="Everyone who has entered your raffles, newest first."
      />

      {data?.error ? (
        <Empty>You don’t have permission to see participants.</Empty>
      ) : (
        <>
          <Figures
            className="mb-7"
            items={[
              { label: "People", value: data?.uniqueEntrants },
              { label: "Entries", value: data?.participants.length },
              ...(flagged > 0
                ? [
                    {
                      label: "Flagged",
                      value: flagged,
                      tone: "warn" as const,
                    },
                  ]
                : []),
            ]}
          />
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            {flagged > 0 ? (
              <Segmented
                value={only}
                onChange={setOnly}
                options={[
                  { key: "all", label: "Everyone" },
                  { key: "flagged", label: `Flagged ${flagged}` },
                ]}
              />
            ) : (
              <span />
            )}
            <SearchField
              value={query}
              onChange={setQuery}
              label="Search participants"
              placeholder="Name, Discord ID or raffle"
            />
          </div>
          {!data ? (
            <Loading label="Loading participants" rows={8} />
          ) : found.length === 0 ? (
            <Empty
              action={
                words ? (
                  <button
                    type="button"
                    className="kos-btn"
                    onClick={() => setQuery("")}
                  >
                    Clear the search
                  </button>
                ) : null
              }
            >
              {words
                ? `Nobody here matches “${query.trim()}”.`
                : "Nobody has entered a raffle yet."}
            </Empty>
          ) : (
            <>
              <ul className="divide-y divide-kos-border border-t border-kos-border">
                {shown.map((person) => (
                  <PersonRow
                    key={person.userId}
                    person={person}
                    org={org}
                    now={now}
                  />
                ))}
              </ul>
              {more}
              {data.participants.length === MOST ? (
                <p className="mt-4 text-sm text-kos-muted">
                  This covers your latest {MOST} entries. Open a raffle for its
                  full list.
                </p>
              ) : null}
            </>
          )}
        </>
      )}
    </>
  );
}

function PersonRow({
  person,
  org,
  now,
}: {
  person: Person;
  org: string;
  now: number | null;
}) {
  const arts = person.entries.slice(0, 6);
  return (
    <li className="flex items-center gap-4 py-2.5">
      <Link
        href={`/${org}/participants/${person.userId}`}
        className="kos-focus group flex min-h-12 min-w-0 flex-1 items-center gap-3.5 rounded-xl"
      >
        <Face name={person.name} className="h-11 w-11" />
        <span className="min-w-0">
          <span className="block truncate font-semibold underline-offset-4 group-hover:underline">
            {person.name}
          </span>
          <span className="block truncate text-sm text-kos-muted">
            {plural(person.entries.length, "raffle")}
            {now === null ? "" : `, last one ${ago(person.latest, now)}`}
          </span>
          {person.flags.length > 0 ? (
            <span className="block truncate text-sm text-kos-warn">
              {person.flags[0]}
              {person.flags.length > 1
                ? ` and ${person.flags.length - 1} more`
                : ""}
            </span>
          ) : null}
        </span>
      </Link>
      <span className="kos-fan hidden shrink-0 sm:flex">
        {arts.map((entry) => (
          <Link
            key={entry.raffleId}
            href={`/${org}/raffles/${entry.raffleId}`}
            title={entry.project}
            aria-label={`Open ${entry.project}`}
            className="kos-focus"
          >
            <RaffleArt
              src={entry.bannerUrl}
              name={entry.project}
              className="kos-cut h-11 w-11 [--cut:8px]"
            />
          </Link>
        ))}
        {person.entries.length > arts.length ? (
          <span className="flex w-14 items-center justify-end text-sm text-kos-muted">
            +{person.entries.length - arts.length}
          </span>
        ) : null}
      </span>
    </li>
  );
}
