"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Face } from "@/components/Face";
import { LocalDay } from "@/components/LocalDay";
import { confirmHold } from "@/components/live/HoldDialog";
import { RowMenu } from "@/components/live/RowMenu";
import { Said, StatusBadge } from "@/components/ui";

interface Row {
  identityId: string;
  displayName: string;
  telegramUsername: string | null;
  xHandle: string | null;
  xUserId: string;
  linkedAt: string | null;
  followConfirmed: boolean;
}

export function XLinksTable({ links }: { links: Row[] }) {
  const router = useRouter();
  const [busy, setBusy] = useState<string | null>(null);
  const [msg, setMsg] = useState<{ text: string; bad: boolean } | null>(null);

  async function unlink(row: Row) {
    const label = row.xHandle ? `@${row.xHandle}` : row.xUserId;
    const yes = await confirmHold({
      title: `Unlink ${label} from ${row.displayName}?`,
      body: "They have to connect X and follow again to finish signing up. Another member can then use this X account.",
      action: "unlink",
    });
    if (!yes) return;
    setBusy(row.identityId);
    setMsg(null);
    const res = await fetch(`/api/admin/x-links/${row.identityId}`, {
      method: "DELETE",
    });
    const body = await res.json().catch(() => ({}));
    setBusy(null);
    setMsg(
      res.ok
        ? { text: `Unlinked ${label}.`, bad: false }
        : { text: body.error ?? "Couldn’t unlink it. Try again.", bad: true },
    );
    if (res.ok) router.refresh();
  }

  return (
    <>
      {msg ? (
        <p className="mb-4">
          <Said bad={msg.bad}>{msg.text}</Said>
        </p>
      ) : null}
      <ul className="divide-y divide-kos-border border-t border-kos-border">
        {links.map((row) => (
          <li
            key={row.identityId}
            className="flex flex-wrap items-center gap-x-5 gap-y-2 py-3"
          >
            <span className="flex min-w-0 flex-1 basis-56 items-center gap-3.5">
              <Face name={row.displayName} />
              <span className="min-w-0">
                <span className="block truncate font-semibold">
                  {row.displayName}
                </span>
                <span className="block truncate text-sm text-kos-muted">
                  {row.telegramUsername
                    ? `@${row.telegramUsername} on Telegram`
                    : "No Telegram name"}
                </span>
              </span>
            </span>
            <span className="min-w-0 basis-44">
              {row.xHandle ? (
                <a
                  className="kos-focus block truncate rounded font-medium underline underline-offset-4"
                  href={`https://x.com/${row.xHandle}`}
                  target="_blank"
                  rel="noreferrer"
                >
                  @{row.xHandle}
                </a>
              ) : (
                <span className="block truncate font-medium">
                  {row.xUserId}
                </span>
              )}
              <span className="block text-sm text-kos-muted">
                {row.linkedAt ? <LocalDay value={row.linkedAt} /> : "No date"}
              </span>
            </span>
            <span className="basis-32">
              <StatusBadge
                status={row.followConfirmed ? "VERIFIED" : "PENDING"}
                word={row.followConfirmed ? "Follows" : "Not following"}
              />
            </span>
            <RowMenu
              label={`Actions for ${row.displayName}`}
              items={[
                {
                  label: busy === row.identityId ? "Unlinking…" : "Unlink X",
                  danger: true,
                  disabled: busy === row.identityId,
                  onSelect: () => void unlink(row),
                },
              ]}
            />
          </li>
        ))}
      </ul>
    </>
  );
}
