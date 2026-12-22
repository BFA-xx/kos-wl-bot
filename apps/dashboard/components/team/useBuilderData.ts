"use client";

import { useEffect } from "react";
import useSWR from "swr";
import type { RaffleDraft } from "@/lib/raffle-draft";
import { fetchJson } from "@/components/member/useMemberRaffles";

export interface Named {
  id: string;
  name: string;
}
export interface GuildMeta {
  channels: Named[];
  roles: Named[];
  hasBotToken: boolean;
  defaults?: {
    raffleChannelId: string | null;
    announceChannelId: string | null;
    proofChannelId: string | null;
  };
  error?: string;
}
export interface PastRaffle {
  id: number;
  projectName: string;
  title: string;
}

const once = { revalidateOnFocus: false };

/** Everything the raffle builder offers to pick from. */
export function useBuilderData(slug: string, guildId: string) {
  const guilds = useSWR<{
    connected?: { guildId: string; name: string }[];
    error?: string;
  }>(`/api/${slug}/guilds?connectedOnly=true`, fetchJson, once);
  const meta = useSWR<GuildMeta>(
    guildId ? `/api/${slug}/guilds/${guildId}/meta` : null,
    fetchJson,
    once,
  );
  const tasks = useSWR<{
    tasks?: { id: string; title: string; active: boolean }[];
  }>(`/api/${slug}/tasks`, fetchJson, once);
  const weights = useSWR<{ weights?: { guildId: string; roleId: string }[] }>(
    `/api/${slug}/role-weights`,
    fetchJson,
    once,
  );
  const past = useSWR<{ raffles?: PastRaffle[] }>(
    `/api/${slug}/raffles`,
    fetchJson,
    once,
  );

  const connected = guilds.data?.connected;
  let guildError: string | null = null;
  if (guilds.data?.error === "reconnect_discord")
    guildError = "Reconnect Discord, then open this page again.";
  else if (guilds.data?.error) guildError = guilds.data.error;
  else if (guilds.error)
    guildError = "Couldn’t load your servers. Refresh and try again.";
  else if (connected?.length === 0)
    guildError =
      "No Discord server is connected. Ask an admin to connect one in Settings.";

  return {
    guilds: connected ?? [],
    guildError,
    meta: meta.data?.error ? null : (meta.data ?? null),
    metaFailed: Boolean(meta.error || meta.data?.error),
    tasks: (tasks.data?.tasks ?? []).filter((task) => task.active),
    weightedRoles: (weights.data?.weights ?? []).filter(
      (weight) => weight.guildId === guildId,
    ).length,
    past: past.data?.raffles ?? [],
  };
}

export type BuilderData = ReturnType<typeof useBuilderData>;

/** Puts a new raffle in the first server, and in that server's usual channels. */
export function useUsualServer({
  ready,
  keep,
  draft,
  fill,
  data: { guilds, meta },
}: {
  ready: boolean;
  /** A copied raffle stays in the server it came from. */
  keep: boolean;
  draft: RaffleDraft;
  fill: (patch: Partial<RaffleDraft>) => void;
  data: Pick<BuilderData, "guilds" | "meta">;
}) {
  // Pick a server once the list is in, unless the draft already has one.
  useEffect(() => {
    if (!ready || keep || guilds.length === 0) return;
    if (!guilds.some((guild) => guild.guildId === draft.guildId))
      fill({ guildId: guilds[0]!.guildId, channelId: "", roles: [] });
  }, [ready, guilds, draft.guildId, keep, fill]);

  // The server's usual channels, filled in once and free to change after.
  useEffect(() => {
    if (!ready || !meta?.defaults || draft.channelId) return;
    const { raffleChannelId, announceChannelId, proofChannelId } =
      meta.defaults;
    if (!raffleChannelId) return;
    fill({
      channelId: raffleChannelId,
      announceChannelId: draft.announceChannelId || (announceChannelId ?? ""),
      proofChannelId: draft.proofChannelId || (proofChannelId ?? ""),
    });
    // Only when the server's channels arrive: clearing a field is a choice.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, meta]);
}
