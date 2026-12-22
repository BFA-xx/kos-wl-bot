"use client";

import useSWR from "swr";
import { useState } from "react";
import Link from "next/link";
import { useOrg } from "@/lib/org-context";
import { LocalTime } from "@/components/LocalTime";
import { Loading } from "@/components/live/Handoff";

const fetcher = (url: string) => fetch(url).then((r) => r.json());

interface Participant {
  userId: string;
  username: string;
  enteredAt: string;
  flagged: boolean;
  flagReason: string | null;
}

interface Data {
  count: number;
  status: string | null;
  spots: number | null;
  participants: Participant[];
}

export function ParticipantsLive({ raffleId }: { raffleId: number }) {
  const { slug } = useOrg();
  // Poll every 4s while a raffle is live so entries stream in.
  const { data } = useSWR<Data>(
    `/api/${slug}/raffles/${raffleId}/participants`,
    fetcher,
    { refreshInterval: 4000 },
  );
  const [q, setQ] = useState("");
  const [copied, setCopied] = useState(false);

  const all = data?.participants ?? [];
  const filtered = q
    ? all.filter(
        (p) =>
          p.username.toLowerCase().includes(q.toLowerCase()) ||
          p.userId.includes(q),
      )
    : all;
  const live = data?.status === "LIVE";

  async function copyUsernames() {
    try {
      await navigator.clipboard.writeText(
        filtered.map((p) => p.username).join("\n"),
      );
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      /* ignore */
    }
  }

  return (
    <section>
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <h2 className="text-lg font-semibold tracking-[-0.02em]">
          {data
            ? `${data.count.toLocaleString("en-US")} ${data.count === 1 ? "entry" : "entries"}`
            : "Entries"}
          {live ? (
            <span className="font-normal text-kos-ok">, updating live</span>
          ) : null}
        </h2>
        {all.length > 0 ? (
          <div className="flex gap-2">
            <input
              className="kos-input sm:w-48"
              placeholder="Name or ID"
              aria-label="Search entries"
              value={q}
              onChange={(e) => setQ(e.target.value)}
            />
            <button className="kos-btn shrink-0" onClick={copyUsernames}>
              {copied ? "Copied" : "Copy names"}
            </button>
          </div>
        ) : null}
      </div>

      {!data ? (
        <div className="mt-3">
          <Loading label="Loading entries" rows={5} />
        </div>
      ) : all.length === 0 ? (
        <p className="mt-2 text-[15px] text-kos-muted">
          Nobody has entered yet.
        </p>
      ) : filtered.length === 0 ? (
        <p className="mt-3 text-[15px] text-kos-muted">No one matches “{q}”.</p>
      ) : (
        <ol
          tabIndex={0}
          aria-label="Entries"
          className="kos-focus mt-3 max-h-[440px] overflow-y-auto overscroll-contain border-y border-kos-border"
        >
          {filtered.map((p) => (
            <li
              key={p.userId}
              className="border-t border-kos-border first:border-t-0"
            >
              <Link
                href={`/${slug}/participants/${p.userId}`}
                className="flex min-h-[52px] items-center gap-4 py-2 pr-2 hover:bg-white/[0.03]"
              >
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-medium">
                    {p.username}
                  </span>
                  {p.flagged ? (
                    <span className="block text-sm text-kos-warn">
                      {p.flagReason ?? "Flagged"}
                    </span>
                  ) : null}
                </span>
                <span className="shrink-0 text-sm text-kos-muted">
                  <LocalTime value={p.enteredAt} />
                </span>
              </Link>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}
