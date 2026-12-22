"use client";

import { useEffect, useMemo, useState } from "react";
import useSWR from "swr";
import { useCan, useOrg } from "@/lib/org-context";
import { PERMISSIONS } from "@/lib/permissions";
import { Empty, Said } from "@/components/ui";
import { Loading } from "@/components/live/Handoff";
import { WorkButton } from "@/components/live/WorkButton";
import { ChannelField, ServerField } from "@/components/team/BuilderFields";
import type { GuildMeta } from "@/components/team/useBuilderData";

const fetcher = (url: string) => fetch(url).then((r) => r.json());

interface ConnectedGuild {
  guildId: string;
  name: string;
  defaultRaffleChannelId: string | null;
  defaultRaidChannelId: string | null;
  defaultAnnounceChannelId: string | null;
  defaultProofChannelId: string | null;
}
export function RaffleChannelDefaults() {
  const { slug } = useOrg();
  const canEdit = useCan(PERMISSIONS.SETTINGS_EDIT);
  const { data, mutate } = useSWR<{
    connected: ConnectedGuild[];
    error?: string;
  }>(`/api/${slug}/guilds`, fetcher);
  const connected = data?.connected ?? [];
  const [guildId, setGuildId] = useState("");
  const { data: meta } = useSWR<GuildMeta>(
    guildId ? `/api/${slug}/guilds/${guildId}/meta` : null,
    fetcher,
  );
  const selected = useMemo(
    () => connected.find((g) => g.guildId === guildId) ?? connected[0] ?? null,
    [connected, guildId],
  );
  const [raffleChannelId, setRaffleChannelId] = useState("");
  const [raidChannelId, setRaidChannelId] = useState("");
  const [announceChannelId, setAnnounceChannelId] = useState("");
  const [proofChannelId, setProofChannelId] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [failed, setFailed] = useState<boolean | undefined>();

  useEffect(() => {
    if (!guildId && connected[0]) setGuildId(connected[0].guildId);
  }, [connected, guildId]);

  useEffect(() => {
    if (!selected) return;
    setRaffleChannelId(selected.defaultRaffleChannelId ?? "");
    setRaidChannelId(selected.defaultRaidChannelId ?? "");
    setAnnounceChannelId(selected.defaultAnnounceChannelId ?? "");
    setProofChannelId(selected.defaultProofChannelId ?? "");
    setMsg(null);
  }, [selected]);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (!selected) return;
    setBusy(true);
    setMsg(null);
    const res = await fetch(
      `/api/${slug}/guilds/${selected.guildId}/defaults`,
      {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          raffleChannelId,
          raidChannelId,
          announceChannelId,
          proofChannelId,
        }),
      },
    );
    const body = await res.json().catch(() => ({}));
    setFailed(!res.ok);
    setBusy(false);
    if (res.ok) {
      setMsg("Saved.");
      mutate();
    } else {
      setMsg(body.error ?? "Couldn’t save the channels.");
    }
  }

  if (data?.error) return <Empty>{data.error}</Empty>;
  if (!data) return <Loading label="Loading your servers" rows={2} />;
  if (connected.length === 0)
    return <Empty>Connect a Discord server first, under Servers.</Empty>;

  const channel = { meta: meta && !meta.error ? meta : null };
  return (
    <form onSubmit={save} className="max-w-3xl space-y-6">
      <ServerField
        servers={connected}
        value={selected?.guildId ?? ""}
        onChange={setGuildId}
      />
      <fieldset disabled={!canEdit} className="grid gap-6 sm:grid-cols-2">
        <ChannelField
          {...channel}
          label="Raffles"
          empty="Choose each time"
          value={raffleChannelId}
          onChange={setRaffleChannelId}
        />
        <ChannelField
          {...channel}
          label="Raids"
          empty="Choose each time"
          value={raidChannelId}
          onChange={setRaidChannelId}
        />
        <ChannelField
          {...channel}
          label="Winners"
          empty="Same as the raffle"
          value={announceChannelId}
          onChange={setAnnounceChannelId}
        />
        <ChannelField
          {...channel}
          label="Proof of the draw"
          empty="Same as the winners"
          value={proofChannelId}
          onChange={setProofChannelId}
        />
      </fieldset>
      {meta?.error ? (
        <Said bad>
          We couldn’t load this server’s channels. Try again in a minute.
        </Said>
      ) : null}
      <div className="flex flex-wrap items-center gap-3">
        {canEdit ? (
          <WorkButton
            type="submit"
            busy={busy}
            failed={failed}
            busyLabel="Saving…"
            className="kos-btn-primary min-h-11"
            disabled={!selected}
          >
            Save
          </WorkButton>
        ) : (
          <Said>Only teammates who may edit settings can change this.</Said>
        )}
        {msg ? <Said bad={failed}>{msg}</Said> : null}
      </div>
    </form>
  );
}
