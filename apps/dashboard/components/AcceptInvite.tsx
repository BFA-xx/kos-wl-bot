"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { WorkButton } from "@/components/live/WorkButton";

export function AcceptInvite({ token, slug }: { token: string; slug: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function accept() {
    setBusy(true);
    setError(null);
    const res = await fetch(`/api/invites/${token}/accept`, { method: "POST" });
    const body = await res.json().catch(() => ({}));
    if (res.ok) {
      router.push(`/${body.slug ?? slug}/dashboard`);
      router.refresh();
    } else {
      setBusy(false);
      setError(body.error ?? "That didn’t work. Try again.");
    }
  }

  return (
    <div className="mt-8">
      <WorkButton
        type="button"
        busy={busy}
        failed={Boolean(error)}
        busyLabel="Joining…"
        onClick={accept}
        data-magnetic
        className="kos-btn-primary min-h-14 px-8 text-lg max-sm:w-full"
      >
        Join the team
      </WorkButton>
      {error ? (
        <p role="alert" className="mt-4 text-[15px] text-kos-bad">
          {error}
        </p>
      ) : null}
    </div>
  );
}
