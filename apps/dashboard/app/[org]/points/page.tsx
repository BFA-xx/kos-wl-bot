"use client";

import useSWR from "swr";
import { useParams } from "next/navigation";
import { useEffect, useState, type CSSProperties } from "react";
import Link from "next/link";
import { Face } from "@/components/Face";
import { Empty, Figures, PageTitle, Said, SectionTitle } from "@/components/ui";
import { ago, plural, signed } from "@/lib/format";
import { Loading } from "@/components/live/Handoff";
import { Rolling } from "@/components/live/Rolling";
import { useMore } from "@/components/live/useMore";
import { WorkButton } from "@/components/live/WorkButton";
import { useNow } from "@/components/member/useMemberRaffles";
import { Field } from "@/components/team/BuilderFields";

const fetcher = (url: string) => fetch(url).then((r) => r.json());

interface Ranked {
  rank: number;
  userId: string;
  name: string;
  avatarUrl: string | null;
  points: number;
  events: number;
}

interface PointsData {
  totalPoints: number;
  eventCount: number;
  leaderboard: Ranked[];
  recent: {
    id: string;
    userId: string;
    name: string;
    avatarUrl: string | null;
    delta: number;
    reason: string;
    createdAt: string;
  }[];
  guilds: {
    id: string;
    name: string;
    pointsChannelId: string | null;
  }[];
  error?: string;
}

export default function PointsPage() {
  const { org } = useParams<{ org: string }>();
  const { data, mutate } = useSWR<PointsData>(`/api/${org}/points`, fetcher, {
    refreshInterval: 15000,
  });

  return (
    <>
      <PageTitle
        title="Points"
        subtitle="Members earn points for tasks you can check, and spend them on rewards."
        action={
          <Link href={`/${org}/rewards`} className="kos-btn kos-focus min-h-11">
            Open rewards
          </Link>
        }
      />

      {data?.error ? (
        <Empty>{data.error}</Empty>
      ) : (
        <>
          <Figures
            items={[
              { label: "Points held", value: data?.totalPoints },
              { label: "Awards", value: data?.eventCount },
              { label: "Members ranked", value: data?.leaderboard.length },
            ]}
          />
          <div className="grid gap-x-14 gap-y-12 xl:grid-cols-[1.35fr_1fr]">
            <Leaderboard org={org} people={data?.leaderboard} />
            <div className="min-w-0 space-y-10">
              <Recent org={org} awards={data?.recent} />
              <PointsChannel org={org} data={data} mutate={mutate} />
            </div>
          </div>
        </>
      )}
    </>
  );
}

function Leaderboard({ org, people }: { org: string; people?: Ranked[] }) {
  const top = people?.slice(0, 3) ?? [];
  const { shown, more } = useMore(people?.slice(3) ?? [], 12);
  const most = Math.max(1, people?.[0]?.points ?? 1);
  return (
    <section className="min-w-0">
      <SectionTitle>Leaderboard</SectionTitle>
      {!people ? (
        <Loading label="Loading points" rows={7} />
      ) : people.length === 0 ? (
        <Empty
          action={
            <Link href={`/${org}/tasks`} className="kos-btn">
              Open tasks
            </Link>
          }
        >
          Nobody has points yet. Give a task some points and members earn them
          when it’s checked.
        </Empty>
      ) : (
        <>
          <ol className="grid grid-cols-3 gap-4 pb-7 pt-2 sm:gap-6">
            {top.map((person) => (
              <li key={person.userId} className="min-w-0">
                <Link
                  href={`/${org}/participants/${person.userId}`}
                  className="kos-focus group block rounded-xl"
                >
                  <Face
                    name={person.name}
                    src={person.avatarUrl}
                    className={`transition-transform duration-300 group-hover:-translate-y-1 ${person.rank === 1 ? "h-20 w-20 sm:h-28 sm:w-28" : "mt-4 h-16 w-16 sm:mt-8 sm:h-20 sm:w-20"}`}
                  />
                  <span className="mt-3 block truncate font-semibold underline-offset-4 group-hover:underline">
                    {person.name}
                  </span>
                  <span
                    className={`block font-semibold leading-tight tracking-[-0.04em] ${person.rank === 1 ? "text-3xl text-kos-primary sm:text-4xl" : "text-2xl"}`}
                  >
                    <Rolling value={person.points} />
                  </span>
                  <span className="block text-sm text-kos-muted">
                    {["1st", "2nd", "3rd"][person.rank - 1]}
                  </span>
                </Link>
              </li>
            ))}
          </ol>
          {shown.length > 0 ? (
            <ol className="divide-y divide-kos-border border-t border-kos-border">
              {shown.map((person) => (
                <li key={person.userId}>
                  <Link
                    href={`/${org}/participants/${person.userId}`}
                    className="kos-focus group flex min-h-16 items-center gap-3.5 rounded-xl py-2"
                  >
                    <span className="w-6 shrink-0 text-right text-[15px] tabular-nums text-kos-muted">
                      {person.rank}
                    </span>
                    <Face name={person.name} src={person.avatarUrl} />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-medium underline-offset-4 group-hover:underline">
                        {person.name}
                      </span>
                      <span className="block text-sm text-kos-muted">
                        {plural(person.events, "award")}
                      </span>
                    </span>
                    <span
                      aria-hidden
                      className="kos-share hidden w-28 shrink-0 sm:block"
                      style={
                        {
                          "--share": `${Math.max(2, (person.points / most) * 100)}%`,
                        } as CSSProperties
                      }
                    >
                      <span />
                    </span>
                    <span className="w-16 shrink-0 text-right text-lg font-semibold tabular-nums tracking-[-0.02em]">
                      {person.points.toLocaleString("en-US")}
                    </span>
                  </Link>
                </li>
              ))}
            </ol>
          ) : null}
          {more}
        </>
      )}
    </section>
  );
}

function Recent({
  org,
  awards,
}: {
  org: string;
  awards?: PointsData["recent"];
}) {
  const now = useNow(30_000);
  const { shown, more } = useMore(awards ?? [], 8);
  return (
    <section>
      <SectionTitle>Latest</SectionTitle>
      {!awards ? (
        <Loading label="Loading awards" />
      ) : awards.length === 0 ? (
        <Empty>No points have moved yet.</Empty>
      ) : (
        <>
          <ul className="divide-y divide-kos-border border-t border-kos-border">
            {shown.map((award) => (
              <li key={award.id}>
                <Link
                  href={`/${org}/participants/${award.userId}`}
                  className="kos-focus group flex min-h-16 items-center gap-3.5 rounded-xl py-2"
                >
                  <Face name={award.name} src={award.avatarUrl} />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-medium underline-offset-4 group-hover:underline">
                      {award.name}
                    </span>
                    <span className="block truncate text-sm text-kos-muted">
                      {award.reason}
                    </span>
                  </span>
                  <span className="shrink-0 text-right">
                    <span
                      className={`block text-lg font-semibold tabular-nums tracking-[-0.02em] ${award.delta < 0 ? "text-kos-muted" : "text-kos-ok"}`}
                    >
                      {signed(award.delta)}
                    </span>
                    <span className="block text-sm text-kos-muted">
                      {now === null ? "" : ago(award.createdAt, now)}
                    </span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
          {more}
        </>
      )}
    </section>
  );
}

function PointsChannel({
  org,
  data,
  mutate,
}: {
  org: string;
  data?: PointsData;
  mutate: () => void;
}) {
  const guilds = data?.guilds ?? [];
  const [guildId, setGuildId] = useState("");
  const current = guilds.find((g) => g.id === guildId) ?? guilds[0];
  const { data: meta } = useSWR<{ channels: { id: string; name: string }[] }>(
    current ? `/api/${org}/guilds/${current.id}/meta` : null,
    fetcher,
  );
  const [channelId, setChannelId] = useState("");
  const [saving, setSaving] = useState(false);
  const [failed, setFailed] = useState<boolean | undefined>();
  const [msg, setMsg] = useState("");

  useEffect(() => {
    if (!guildId && guilds[0]) setGuildId(guilds[0].id);
  }, [guildId, guilds]);
  useEffect(() => {
    setChannelId(current?.pointsChannelId ?? "");
  }, [current?.id, current?.pointsChannelId]);

  async function save() {
    if (!current) return;
    setSaving(true);
    setMsg("");
    const res = await fetch(`/api/${org}/points`, {
      method: "PATCH",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ guildId: current.id, pointsChannelId: channelId }),
    });
    const body = await res.json().catch(() => ({}));
    setFailed(!res.ok);
    setSaving(false);
    setMsg(res.ok ? "Saved." : body.error || "Couldn’t save the channel.");
    if (res.ok) mutate();
  }

  if (!data) return null;
  return (
    <section className="border-t border-kos-border pt-6">
      <SectionTitle>Where updates are posted</SectionTitle>
      {guilds.length === 0 ? (
        <Empty
          action={
            <Link href={`/${org}/settings#servers`} className="kos-btn">
              Open settings
            </Link>
          }
        >
          Connect a Discord server first, then pick a channel for points.
        </Empty>
      ) : (
        <div className="space-y-4">
          {guilds.length > 1 ? (
            <Field label="Server">
              {(id) => (
                <select
                  id={id}
                  className="kos-input min-h-11"
                  value={guildId}
                  onChange={(e) => setGuildId(e.target.value)}
                >
                  {guilds.map((g) => (
                    <option key={g.id} value={g.id}>
                      {g.name}
                    </option>
                  ))}
                </select>
              )}
            </Field>
          ) : null}
          <Field
            label="Channel"
            hint="New points, claimed rewards and /points panel go here."
          >
            {(id) => (
              <select
                id={id}
                className="kos-input min-h-11"
                value={channelId}
                onChange={(e) => setChannelId(e.target.value)}
              >
                <option value="">Don’t post</option>
                {(meta?.channels ?? []).map((c) => (
                  <option key={c.id} value={c.id}>
                    #{c.name}
                  </option>
                ))}
              </select>
            )}
          </Field>
          <div className="flex flex-wrap items-center gap-3">
            <WorkButton
              busy={saving}
              failed={failed}
              busyLabel="Saving…"
              className="kos-btn-primary min-h-11"
              onClick={save}
            >
              Save channel
            </WorkButton>
            {msg ? <Said bad={failed}>{msg}</Said> : null}
          </div>
        </div>
      )}
    </section>
  );
}
