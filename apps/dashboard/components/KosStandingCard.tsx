"use client";

import { useState } from "react";
import useSWR from "swr";
import { KosLevel } from "@/components/KosPointsSection";
import { CopyText } from "@/components/live/CopyText";
import { Empty, Said, SectionTitle, StatusBadge } from "@/components/ui";
import {
  KOS_NOTIFICATION_KEYS,
  KOS_NOTIFICATION_LABELS,
  type KosNotificationKey,
} from "@/lib/kos/notifications";
import type { KosMemberResponse } from "@/lib/kos/types";
import { Toggle } from "@/components/live/Toggle";

const fetcher = (url: string) => fetch(url).then((r) => r.json());

const ACCESS_WORDS: Record<string, string> = {
  APPROVED: "You’re in",
  PENDING: "Waiting for the team",
  REJECTED: "Not accepted",
};

/** A member's KOS level, invite code, community access and messages. */
export function KosStandingCard() {
  const { data, mutate } = useSWR<KosMemberResponse>("/api/me/kos", fetcher);
  const [saving, setSaving] = useState<KosNotificationKey | null>(null);
  const [error, setError] = useState<string | null>(null);

  if (!data) return null;

  if (!data.linked) {
    return (
      <section className="min-w-0">
        <SectionTitle>Mazli level</SectionTitle>
        <Empty>
          Connect Telegram to start earning Mazli points and invite friends.
          They follow you, so they show up here too.
        </Empty>
      </section>
    );
  }

  async function toggle(key: KosNotificationKey, next: boolean) {
    if (!data?.linked) return;
    setSaving(key);
    setError(null);
    // Optimistic: the row is authoritative, so reconcile with the response.
    await mutate(
      async (current) => {
        const res = await fetch("/api/me/kos/notifications", {
          method: "PATCH",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ [key]: next }),
        });
        const body = await res.json();
        if (!res.ok) {
          setError(body.error ?? "Couldn’t save that. Try again.");
          return current;
        }
        return current && current.linked
          ? { ...current, notifications: body.notifications }
          : current;
      },
      {
        optimisticData: (current) =>
          current && current.linked
            ? {
                ...current,
                notifications: { ...current.notifications, [key]: next },
              }
            : (current as KosMemberResponse),
        revalidate: false,
        rollbackOnError: true,
      },
    ).catch(() => setError("Couldn’t save that. Try again."));
    setSaving(null);
  }

  const { points, referral, communities, notifications } = data;

  return (
    <>
      <section className="min-w-0">
        <SectionTitle>Mazli level</SectionTitle>
        <KosLevel points={points} />
        <div className="mt-8 flex flex-wrap items-center gap-x-6 gap-y-3 border-t border-kos-border pt-5">
          <div className="min-w-0 flex-1 basis-52">
            <h3 className="font-semibold">Invite friends</h3>
            <p className="mt-0.5 text-[15px] text-kos-muted">
              {referral.code
                ? "You earn points once they finish signing up and a team lets them in."
                : "You get a code when you sign up in the Mazli bot."}
            </p>
            {referral.code ? (
              <p className="mt-1 text-sm text-kos-muted">
                {referral.completed} joined, {referral.pending} on the way
              </p>
            ) : null}
          </div>
          {referral.code ? (
            <CopyText
              text={referral.code}
              label="Copy your invite code"
              className="min-h-12 text-2xl font-semibold tracking-[0.02em] underline decoration-kos-border decoration-2 underline-offset-8 hover:decoration-kos-primary"
            >
              {referral.code}
            </CopyText>
          ) : null}
        </div>
      </section>

      {communities.length > 0 ? (
        <section className="min-w-0">
          <SectionTitle>Telegram groups</SectionTitle>
          <ul className="divide-y divide-kos-border border-t border-kos-border">
            {communities.map((community) => (
              <li
                key={community.communityId}
                className="flex min-h-14 items-center justify-between gap-4 py-2.5"
              >
                <span className="min-w-0 break-words font-medium">
                  {community.communityName}
                  {community.status !== "ACTIVE" ? (
                    <span className="block text-sm font-normal text-kos-muted">
                      You’ve left the group
                    </span>
                  ) : null}
                </span>
                <StatusBadge
                  status={community.approvalStatus}
                  word={ACCESS_WORDS[community.approvalStatus]}
                />
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <section className="min-w-0">
        <SectionTitle>Messages from the Mazli bot</SectionTitle>
        <ul className="divide-y divide-kos-border border-t border-kos-border">
          {KOS_NOTIFICATION_KEYS.map((key) => (
            <li key={key}>
              <label className="flex min-h-14 cursor-pointer items-center justify-between gap-3 font-medium">
                <span>{KOS_NOTIFICATION_LABELS[key]}</span>
                <Toggle
                  checked={notifications[key]}
                  disabled={saving === key}
                  onChange={(checked) => toggle(key, checked)}
                />
              </label>
            </li>
          ))}
        </ul>
        {error ? (
          <p className="mt-2">
            <Said bad>{error}</Said>
          </p>
        ) : null}
      </section>
    </>
  );
}
