"use client";

import Link from "next/link";
import { useState } from "react";
import useSWR from "swr";
import { useJustTurned } from "@/components/live/useJustTurned";
import { WorkButton } from "@/components/live/WorkButton";
import { EntryTicket } from "@/components/member/EntryTicket";
import { ActionBar, fillStyle } from "@/components/member/RaffleChrome";
import { Step } from "@/components/member/RaffleSteps";

export interface PublicStep {
  key: string;
  label: string;
  detail?: string;
  url?: string;
}

interface EntryStatus {
  status: string;
  entered: boolean;
  canEnter: boolean;
  discordOnly: boolean;
  gates: {
    key: string;
    label: string;
    ok: boolean;
    reason?: string;
    url?: string;
  }[];
  error?: string;
}

const fetcher = (url: string) => fetch(url).then((r) => r.json());

/**
 * The steps and the button on a public raffle page. Visitors see what is asked
 * for; once signed in, each step shows whether they have done it.
 */
export function PublicEntry({
  raffleId,
  status,
  steps,
  loginHref,
  artUrl,
  name,
}: {
  raffleId: number;
  /** From the server, so the button is right before the check returns. */
  status: string;
  steps: PublicStep[];
  loginHref: string;
  artUrl: string | null;
  name: string;
}) {
  const endpoint = `/api/me/raffles/${raffleId}`;
  const { data, error, mutate } = useSWR<EntryStatus>(endpoint, fetcher, {
    refreshInterval: 15_000,
  });
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  async function act(action: "enter" | "leave") {
    setBusy(true);
    setMessage(null);
    try {
      const res = await fetch(`${endpoint}/${action}`, { method: "POST" });
      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        setMessage(
          body.error === "requirements"
            ? "Some steps aren’t done yet."
            : (body.error ?? "Something went wrong. Try again."),
        );
      }
      await mutate();
    } catch {
      setMessage("Couldn’t reach Mazli. Try again.");
    } finally {
      setBusy(false);
    }
  }

  const signedOut = data?.error === "unauthorized";
  const ready = data && !data.error ? data : null;
  const live = (ready?.status ?? status) === "LIVE";
  const gates = live && ready && !ready.entered ? ready.gates : [];
  const justEntered = useJustTurned(ready?.entered);
  const left = gates.filter((gate) => !gate.ok).length;

  return (
    <>
      {live && ready?.entered ? (
        <EntryTicket
          src={artUrl}
          name={name}
          detail="Winners are drawn after entries close."
          fresh={justEntered}
        />
      ) : null}
      {gates.length > 0 ? (
        <ul className="border-b border-kos-border">
          {gates.map((gate) => (
            <Step
              key={gate.key}
              done={gate.ok}
              label={gate.label}
              meta={gate.ok ? "Done" : gate.reason}
            >
              {gate.ok || !gate.url ? null : gate.key === "wallet" ? (
                <Link href={gate.url} className="kos-btn">
                  Add wallet
                </Link>
              ) : (
                <Link href={`/me/raffles/${raffleId}`} className="kos-btn">
                  Open
                </Link>
              )}
            </Step>
          ))}
        </ul>
      ) : steps.length > 0 && !ready?.entered ? (
        <ul className="border-b border-kos-border">
          {steps.map((step) => (
            <Step key={step.key} label={step.label} meta={step.detail}>
              {step.url ? (
                <a
                  href={step.url}
                  target="_blank"
                  rel="noreferrer"
                  className="kos-btn"
                >
                  Open
                </a>
              ) : null}
            </Step>
          ))}
        </ul>
      ) : null}

      <ActionBar message={message}>
        {!live && !(signedOut && status === "UPCOMING") ? null : signedOut ? (
          <a
            href={loginHref}
            data-magnetic
            className="kos-btn-primary min-h-[54px] flex-1 text-[17px]"
          >
            {live ? "Sign in with Discord to enter" : "Sign in with Discord"}
          </a>
        ) : ready?.entered ? (
          <button
            type="button"
            onClick={() => act("leave")}
            disabled={busy}
            className="kos-btn min-h-[54px] flex-1 px-6 text-base md:flex-none"
          >
            {busy ? "Leaving…" : "Leave raffle"}
          </button>
        ) : (
          <WorkButton
            data-magnetic
            busy={busy}
            failed={Boolean(message)}
            busyLabel="Entering…"
            onClick={() => act("enter")}
            disabled={busy || !ready?.canEnter}
            className={`${left > 0 && !ready?.discordOnly ? "kos-btn-filling" : "kos-btn-primary"} min-h-[54px] flex-1 text-[17px]`}
            style={fillStyle(gates.length - left, gates.length)}
          >
            {!ready
              ? error || data?.error
                ? "Couldn’t check your entry"
                : "Checking your entry…"
              : ready.canEnter
                ? "Enter raffle"
                : ready.discordOnly
                  ? "Enter this one in Discord"
                  : `${left} ${left === 1 ? "step" : "steps"} left`}
          </WorkButton>
        )}
      </ActionBar>
    </>
  );
}
