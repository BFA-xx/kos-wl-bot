"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { confirmHold } from "@/components/live/HoldDialog";
import { WorkButton } from "@/components/live/WorkButton";
import { AccountRow } from "@/components/member/AccountRow";
import { Said } from "@/components/ui";

const MESSAGES: Record<string, { text: string; bad?: boolean }> = {
  linked: { text: "X is connected." },
  not_configured: {
    text: "X can’t be connected yet. Ask the Mazli team.",
    bad: true,
  },
  invalid_state: { text: "That took too long. Try again.", bad: true },
  token_exchange_failed: {
    text: "X said no. Try again.",
    bad: true,
  },
  profile_fetch_failed: {
    text: "Couldn’t read your X profile. Try again.",
    bad: true,
  },
  already_linked_elsewhere: {
    text: "That X account belongs to someone else on Mazli.",
    bad: true,
  },
};

export function XConnectCard({
  linked,
}: {
  linked: { handle: string; avatar: string | null; since: string } | null;
}) {
  const router = useRouter();
  const [msg, setMsg] = useState<{ text: string; bad?: boolean } | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const code = new URLSearchParams(window.location.search).get("x");
    if (code) {
      setMsg(MESSAGES[code] ?? null);
      // Clean the query so refreshes don't re-show it.
      window.history.replaceState({}, "", "/me/profile");
    }
  }, []);

  async function unlink() {
    const yes = await confirmHold({
      title: "Disconnect X?",
      body: "Tasks you already confirmed with it stay confirmed.",
      action: "disconnect",
      danger: false,
    });
    if (!yes) return;
    setBusy(true);
    await fetch("/api/me/connections/x", { method: "DELETE" });
    setBusy(false);
    router.refresh();
  }

  return (
    <AccountRow
      mark={
        linked?.avatar ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={linked.avatar}
            alt=""
            className="h-full w-full object-cover"
          />
        ) : (
          <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor">
            <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24h-6.657l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231Zm-1.161 17.52h1.833L7.084 4.126H5.117Z" />
          </svg>
        )
      }
      name="X"
      detail={
        linked
          ? `@${linked.handle}, since ${linked.since}`
          : "So we can check X tasks for you"
      }
      below={
        msg ? (
          <p className="mt-2">
            <Said bad={msg.bad}>{msg.text}</Said>
          </p>
        ) : null
      }
    >
      {linked ? (
        <WorkButton
          type="button"
          busy={busy}
          busyLabel="Working…"
          onClick={unlink}
          className="kos-btn min-h-11 shrink-0"
        >
          Disconnect
        </WorkButton>
      ) : (
        <a
          href="/api/connect/x/start"
          className="kos-btn-primary min-h-11 shrink-0"
        >
          Connect
        </a>
      )}
    </AccountRow>
  );
}
