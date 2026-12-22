"use client";

import useSWR from "swr";
import { useState } from "react";
import { useOrg, useCan } from "@/lib/org-context";
import { PERMISSIONS } from "@/lib/permissions";
import { Crest } from "@/components/Face";
import { Empty, Said, SectionTitle } from "@/components/ui";
import { confirmHold } from "@/components/live/HoldDialog";
import { Loading } from "@/components/live/Handoff";
import { RowMenu } from "@/components/live/RowMenu";
import { WorkButton } from "@/components/live/WorkButton";

const fetcher = (url: string) => fetch(url).then((r) => r.json());

interface Manageable {
  id: string;
  name: string;
  icon: string | null;
  owner: boolean;
  connectedHere: boolean;
  connectedElsewhere: boolean;
}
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
  const { data, mutate } = useSWR<{
    guilds: Manageable[];
    connected: Connected[];
    inviteBase: string;
    error?: string;
  }>(`/api/${slug}/guilds`, fetcher);
  const [busy, setBusy] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);

  async function connect(guildId: string) {
    setBusy(guildId);
    setMsg(null);
    const res = await fetch(`/api/${slug}/guilds/connect`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ guildId }),
    });
    const body = await res.json().catch(() => ({}));
    setBusy(null);
    if (res.ok) {
      setMsg("Server connected.");
      mutate();
    } else if (body.error === "bot_not_in_server" && body.inviteUrl) {
      window.open(body.inviteUrl, "_blank");
      setMsg(
        "Add the bot in the tab that just opened, then press Connect again.",
      );
    } else {
      setMsg(body.error ?? "Couldn’t connect that server.");
    }
  }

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
  const addable = (data?.guilds ?? []).filter((g) => !g.connectedHere);
  // Bot invite link with the server preselected.
  const inviteFor = (id: string) =>
    data?.inviteBase
      ? `${data.inviteBase}&guild_id=${id}&disable_guild_select=true`
      : "#";

  return (
    <div className="max-w-3xl space-y-10">
      <section>
        <SectionTitle>Connected</SectionTitle>
        {!data ? (
          <Loading label="Loading your servers" rows={2} />
        ) : connected.length === 0 ? (
          <Empty>No server is connected yet. Add your first one below.</Empty>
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
        <section>
          <SectionTitle>Add a server</SectionTitle>
          {data.error === "reconnect_discord" ? (
            <Empty
              action={
                <a className="kos-btn min-h-11" href="/api/auth/discord/login">
                  Sign in with Discord again
                </a>
              }
            >
              Discord signed you out, so we can’t see your servers right now.
            </Empty>
          ) : addable.length === 0 ? (
            <Empty>
              Every server you own or manage is already here. Servers where
              you’re neither owner nor admin don’t show up.
            </Empty>
          ) : (
            <>
              <p className="-mt-1 mb-3 text-[15px] text-kos-muted">
                Add the KOS bot to the server first, then connect it.
              </p>
              <ul className="divide-y divide-kos-border border-t border-kos-border">
                {addable.map((g) => (
                  <li
                    key={g.id}
                    className="flex flex-wrap items-center gap-x-3.5 gap-y-3 py-3"
                  >
                    <Crest
                      name={g.name}
                      src={g.icon}
                      className={`h-11 w-11 [--cut:9px] ${g.connectedElsewhere ? "opacity-50 grayscale" : ""}`}
                    />
                    <span className="min-w-0 flex-1 basis-40">
                      <span className="block truncate font-semibold">
                        {g.name}
                      </span>
                      <span className="block text-sm text-kos-muted">
                        {g.connectedElsewhere
                          ? "Already connected by another team"
                          : g.owner
                            ? "You own it"
                            : "You’re an admin"}
                      </span>
                    </span>
                    {g.connectedElsewhere ? null : (
                      <span className="flex w-full gap-2 sm:w-auto">
                        <a
                          href={inviteFor(g.id)}
                          target="_blank"
                          rel="noreferrer"
                          className="kos-btn min-h-11 flex-1 sm:flex-none"
                        >
                          Add the bot
                        </a>
                        <WorkButton
                          busy={busy === g.id}
                          busyLabel="Connecting…"
                          className="kos-btn-primary min-h-11 flex-1 sm:flex-none"
                          onClick={() => connect(g.id)}
                        >
                          Connect
                        </WorkButton>
                      </span>
                    )}
                  </li>
                ))}
              </ul>
            </>
          )}
          {msg ? (
            <p className="mt-3">
              <Said>{msg}</Said>
            </p>
          ) : null}
        </section>
      ) : null}
    </div>
  );
}
