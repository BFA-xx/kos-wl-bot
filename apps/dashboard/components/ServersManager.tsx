"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import useSWR from "swr";
import { useState } from "react";
import { useOrg, useCan } from "@/lib/org-context";
import { PERMISSIONS } from "@/lib/permissions";
import { Crest } from "@/components/Face";
import { Empty, SectionTitle } from "@/components/ui";
import { confirmHold } from "@/components/live/HoldDialog";
import { Loading } from "@/components/live/Handoff";
import { RowMenu } from "@/components/live/RowMenu";

const fetcher = (url: string) => fetch(url).then((r) => r.json());

interface Connected {
  id: string;
  guildId: string;
  name: string;
  icon: string | null;
  isPrimary: boolean;
}

export function ServersManager() {
  const { slug } = useOrg();
  const canConnect = useCan(PERMISSIONS.GUILD_CONNECT);
  const canEdit = useCan(PERMISSIONS.SETTINGS_EDIT);
  const router = useRouter();
  const { data, mutate } = useSWR<{
    connected?: Connected[];
    error?: string;
  }>(`/api/${slug}/guilds?connectedOnly=true`, fetcher);
  const [busy, setBusy] = useState<string | null>(null);

  async function disconnect(id: string) {
    const yes = await confirmHold({
      title: "Disconnect this server?",
      body: "Its raffles will no longer show up here.",
      action: "disconnect",
    });
    if (!yes) return;
    setBusy(id);
    await fetch(`/api/${slug}/guilds/${id}`, { method: "DELETE" });
    setBusy(null);
    mutate();
  }

  const connected = data?.connected ?? [];
  return (
    <div className="max-w-3xl space-y-6">
      <section>
        <SectionTitle>Connected</SectionTitle>
        {!data ? (
          <Loading label="Loading your servers" rows={2} />
        ) : data.error ? (
          <Empty>{data.error}</Empty>
        ) : connected.length === 0 ? (
          <Empty>No server is connected yet. Raffles need one.</Empty>
        ) : (
          <ul className="divide-y divide-kos-border border-t border-kos-border">
            {connected.map((c) => (
              <li
                key={c.id}
                className={`flex min-h-16 items-center gap-3.5 py-2.5 ${busy === c.id ? "opacity-60" : ""}`}
              >
                <Crest name={c.name} src={c.icon} />
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-semibold">{c.name}</span>
                  {c.isPrimary ? (
                    <span className="block text-sm text-kos-muted">
                      Your main server
                    </span>
                  ) : null}
                </span>
                <RowMenu
                  label={`Actions for ${c.name}`}
                  items={[
                    canEdit && {
                      label: "Channels and roles",
                      onSelect: () =>
                        router.push(
                          `/onboarding?org=${slug}&server=${c.guildId}`,
                        ),
                    },
                    {
                      label: "Copy the server ID",
                      onSelect: () =>
                        void navigator.clipboard.writeText(c.guildId),
                    },
                    canConnect && {
                      label: "Disconnect",
                      danger: true,
                      disabled: busy === c.id,
                      onSelect: () => void disconnect(c.id),
                    },
                  ]}
                />
              </li>
            ))}
          </ul>
        )}
      </section>

      {canConnect && data ? (
        <Link
          href={`/onboarding?org=${slug}&add=1`}
          className={`min-h-11 ${connected.length === 0 ? "kos-btn-primary" : "kos-btn"}`}
        >
          Add a server
        </Link>
      ) : null}
    </div>
  );
}
