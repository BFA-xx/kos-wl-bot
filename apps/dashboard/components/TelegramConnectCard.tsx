"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { confirmHold } from "@/components/live/HoldDialog";
import { WorkButton } from "@/components/live/WorkButton";
import { AccountRow } from "@/components/member/AccountRow";
import { Said } from "@/components/ui";

export function TelegramConnectCard({
  linked,
}: {
  linked: {
    handle: string | null;
    displayName: string | null;
    since: string;
  } | null;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");

  async function connect() {
    setBusy(true);
    setMessage("");
    const response = await fetch("/api/me/connections/telegram/link", {
      method: "POST",
    });
    const body = await response.json().catch(() => ({}));
    setBusy(false);
    if (!response.ok || !body.url) {
      setMessage(body.error ?? "Couldn’t open Telegram. Try again.");
      return;
    }
    window.location.assign(body.url);
  }

  async function unlink() {
    const yes = await confirmHold({
      title: "Disconnect Telegram?",
      body: "You can connect it again at any time.",
      action: "disconnect",
      danger: false,
    });
    if (!yes) return;
    setBusy(true);
    const response = await fetch("/api/me/connections/telegram", {
      method: "DELETE",
    });
    setBusy(false);
    if (!response.ok) {
      setMessage("Couldn’t disconnect Telegram. Try again.");
      return;
    }
    router.refresh();
  }

  return (
    <AccountRow
      mark={
        <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor">
          <path d="M21.6 3.2 2.9 10.4c-1 .4-1 1.7 0 2l4.7 1.5 1.8 5.6c.3.8 1.3 1 1.9.4l2.6-2.5 4.8 3.5c.7.5 1.6.1 1.8-.7L23.4 4.6c.2-1-.8-1.8-1.8-1.4ZM9.6 13.6l8.2-6.3c.3-.2.6.2.4.4l-6.7 6.6-.3 3Z" />
        </svg>
      }
      name="Telegram"
      detail={
        linked
          ? `${linked.handle ? `@${linked.handle}` : linked.displayName || "Connected"}, since ${linked.since}`
          : "To enter raffles and earn Mazli points there"
      }
      below={
        message ? (
          <p className="mt-2">
            <Said bad>{message}</Said>
          </p>
        ) : null
      }
    >
      <WorkButton
        type="button"
        busy={busy}
        busyLabel="Working…"
        onClick={linked ? unlink : connect}
        className={`${linked ? "kos-btn" : "kos-btn-primary"} min-h-11 shrink-0`}
      >
        {linked ? "Disconnect" : "Connect"}
      </WorkButton>
    </AccountRow>
  );
}
