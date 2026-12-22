"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import useSWR from "swr";
import { Toggle } from "@/components/live/Toggle";

const fetcher = (url: string) => fetch(url).then((response) => response.json());

interface PublicationData {
  communities: {
    id: string;
    communityName: string;
    telegramChatId: string;
    defaultRaffleSettings: unknown;
  }[];
  publications: {
    id: string;
    communityId: string;
    telegramMessageId: string | null;
    winnerVisibility: "PUBLIC" | "ANONYMOUS" | "ADMIN_ONLY";
    autoAnnouncements: boolean;
    eligibilityRules: { type: string; checkAt: string }[];
  }[];
  error?: string;
}

export function TelegramPublicationManager({
  orgSlug,
  raffleId,
  canPublish,
}: {
  orgSlug: string;
  raffleId: number;
  canPublish: boolean;
}) {
  const endpoint = `/api/${orgSlug}/raffles/${raffleId}/telegram/publish`;
  const { data, mutate } = useSWR<PublicationData>(endpoint, fetcher);
  const [communityId, setCommunityId] = useState("");
  const [membershipRequired, setMembershipRequired] = useState(false);
  const [remainUntilEnd, setRemainUntilEnd] = useState(false);
  const [autoAnnouncements, setAutoAnnouncements] = useState(true);
  const [winnerVisibility, setWinnerVisibility] = useState<
    "PUBLIC" | "ANONYMOUS" | "ADMIN_ONLY"
  >("PUBLIC");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");

  useEffect(() => {
    if (!communityId && data?.communities[0]) {
      setCommunityId(data.communities[0].id);
    }
  }, [communityId, data?.communities]);

  async function publish() {
    setBusy(true);
    setMessage("");
    const response = await fetch(endpoint, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        communityId,
        membershipRequired,
        remainUntilEnd,
        autoAnnouncements,
        winnerVisibility,
      }),
    });
    const body = await response.json().catch(() => ({}));
    setBusy(false);
    setMessage(
      response.ok
        ? "Telegram publication queued."
        : (body.error ?? "It didn’t reach Telegram. Try again."),
    );
    if (response.ok) await mutate();
  }

  const names = (data?.publications ?? []).map(
    (publication) =>
      data?.communities.find(
        (community) => community.id === publication.communityId,
      )?.communityName ?? "Telegram",
  );

  return (
    <section>
      <h2 className="text-lg font-semibold tracking-[-0.02em]">Telegram</h2>
      <p className="mt-1 text-[15px] text-kos-muted">
        {!data
          ? "Loading…"
          : names.length
            ? `Posted in ${names.join(", ")}`
            : "Not posted to Telegram"}
      </p>

      {canPublish && data ? (
        data.communities.length === 0 ? (
          <Link
            href={`/${orgSlug}/settings#telegram`}
            className="kos-focus inline-flex min-h-11 items-center text-[15px] font-medium underline underline-offset-4"
          >
            Connect a Telegram group
          </Link>
        ) : (
          <div className="mt-4 space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <label>
                <span className="kos-label">Post to</span>
                <select
                  className="kos-input"
                  value={communityId}
                  onChange={(event) => setCommunityId(event.target.value)}
                >
                  {data.communities.map((community) => (
                    <option key={community.id} value={community.id}>
                      {community.communityName}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                <span className="kos-label">Show winners as</span>
                <select
                  className="kos-input"
                  value={winnerVisibility}
                  onChange={(event) =>
                    setWinnerVisibility(
                      event.target.value as typeof winnerVisibility,
                    )
                  }
                >
                  <option value="PUBLIC">Names</option>
                  <option value="ANONYMOUS">Anonymous</option>
                  <option value="ADMIN_ONLY">Admins only</option>
                </select>
              </label>
            </div>
            <div className="border-b border-kos-border">
              <Check
                label="Only group members can enter"
                checked={membershipRequired}
                onChange={setMembershipRequired}
              />
              <Check
                label="Check they’re still in the group at the draw"
                checked={remainUntilEnd}
                onChange={setRemainUntilEnd}
                disabled={!membershipRequired}
              />
              <Check
                label="Send reminders and results"
                checked={autoAnnouncements}
                onChange={setAutoAnnouncements}
              />
            </div>
            <button
              className="kos-btn min-h-11"
              disabled={busy || !communityId}
              onClick={publish}
            >
              {busy ? "Posting…" : "Post to Telegram"}
            </button>
          </div>
        )
      ) : null}
      {message ? (
        <p
          role="status"
          className={`mt-3 text-[15px] ${message.includes("queued") ? "text-kos-ok" : "text-kos-bad"}`}
        >
          {message}
        </p>
      ) : null}
    </section>
  );
}

function Check({
  label,
  checked,
  onChange,
  disabled = false,
}: {
  label: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
  disabled?: boolean;
}) {
  return (
    <label
      className={`flex min-h-12 items-center justify-between gap-3 border-t border-kos-border py-2 text-[15px] ${disabled ? "" : "cursor-pointer"}`}
    >
      {label}
      <Toggle checked={checked} disabled={disabled} onChange={onChange} />
    </label>
  );
}
