"use client";

import { useEffect, useState } from "react";
import useSWR, { mutate as mutateKey } from "swr";
import type { MemberRaffle, MemberTask } from "@/lib/member-raffles";

export const fetchJson = (url: string) => fetch(url).then((r) => r.json());
const RAFFLES_KEY = "/api/me/tasks";

interface RafflesData {
  xLinked?: boolean;
  raffles?: MemberRaffle[];
  upcomingRaffles?: MemberRaffle[];
  endedRaffles?: MemberRaffle[];
  /** False when Discord membership couldn't be read: only entered raffles are listed. */
  membershipKnown?: boolean;
  error?: string;
}

export function useMemberRaffles() {
  const { data, error } = useSWR<RafflesData>(RAFFLES_KEY, fetchJson, {
    refreshInterval: 15000,
  });
  return {
    loading: !data && !error,
    error: data?.error ?? (error ? "Couldn’t load your raffles." : null),
    membershipKnown: data?.membershipKnown,
    live: data?.raffles ?? [],
    upcoming: data?.upcomingRaffles ?? [],
    ended: data?.endedRaffles ?? [],
  };
}

export interface EntryGate {
  key: string;
  label: string;
  ok: boolean;
  reason?: string;
  url?: string;
}
interface EntryStatus {
  status: string;
  entered: boolean;
  canEnter: boolean;
  discordOnly: boolean;
  gates: EntryGate[];
  entryCount: number | null;
  error?: string;
}
interface RaffleData {
  raffle?: Omit<MemberRaffle, "tasks">;
  xLinked?: boolean;
  tasks?: MemberTask[];
  error?: string;
}

/** One raffle, its steps and entry checks, and everything a member can do. */
export function useMemberRaffle(id: number, connectX = false) {
  const raffleKey = `/api/me/tasks?raffle=${id}`;
  const entryKey = `/api/me/raffles/${id}`;
  const details = useSWR<RaffleData>(raffleKey, fetchJson, {
    refreshInterval: 30000,
  });
  const entry = useSWR<EntryStatus>(entryKey, fetchJson, {
    refreshInterval: 15000,
  });
  const [busy, setBusy] = useState<string | null>(null);
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [message, setMessage] = useState<string | null>(null);
  // X can turn down a connection that still looks fine from here.
  const [reconnectX, setReconnectX] = useState(connectX);

  const refresh = () =>
    Promise.all([details.mutate(), entry.mutate(), mutateKey(RAFFLES_KEY)]);
  const note = (key: string, text: string) =>
    setNotes((current) => ({ ...current, [key]: text }));

  async function post(url: string) {
    try {
      const res = await fetch(url, { method: "POST" });
      return { ok: res.ok, body: await res.json().catch(() => ({})) };
    } catch {
      return { ok: false, body: { error: "No connection. Try again." } };
    }
  }

  async function openTask(task: MemberTask) {
    if (task.actionUrl)
      window.open(task.actionUrl, "_blank", "noopener,noreferrer");
    if (!task.requiresClick || task.clicked || task.status === "VERIFIED")
      return;
    const { ok, body } = await post(`/api/me/tasks/${task.id}/click`);
    note(
      task.id,
      ok ? "" : (body.error ?? "Couldn’t record that. Open it again."),
    );
    await refresh();
  }

  async function confirmTask(task: MemberTask) {
    setBusy(task.id);
    const { ok, body } = await post(`/api/me/tasks/${task.id}/complete`);
    setReconnectX(body.action === "link_x");
    note(
      task.id,
      body.reason ??
        (ok ? "" : (body.error ?? "Couldn’t check that. Try again.")),
    );
    await refresh();
    setBusy(null);
  }

  async function act(action: "enter" | "leave") {
    setBusy(action);
    setMessage(null);
    const { ok, body } = await post(`/api/me/raffles/${id}/${action}`);
    if (!ok)
      setMessage(
        body.error === "requirements"
          ? "Something is still missing. Check the steps above."
          : (body.error ?? "That didn’t work. Try again."),
      );
    await refresh();
    setBusy(null);
  }

  const raffle: MemberRaffle | null = details.data?.raffle
    ? { ...details.data.raffle, tasks: details.data.tasks ?? [] }
    : null;
  return {
    raffle,
    entry: entry.data && !entry.data.error ? entry.data : null,
    entryFailed: Boolean(entry.error || entry.data?.error),
    xLinked: (details.data?.xLinked ?? false) && !reconnectX,
    error:
      details.data?.error ??
      (details.error ? "Couldn’t load this raffle." : null),
    busy,
    notes,
    message,
    openTask,
    confirmTask,
    enter: () => act("enter"),
    leave: () => act("leave"),
  };
}

/** The current time, ticking. Null until mounted, so server text can't differ. */
export function useNow(everyMs: number): number | null {
  const [now, setNow] = useState<number | null>(null);
  useEffect(() => {
    setNow(Date.now());
    const timer = window.setInterval(() => setNow(Date.now()), everyMs);
    return () => window.clearInterval(timer);
  }, [everyMs]);
  return now;
}
