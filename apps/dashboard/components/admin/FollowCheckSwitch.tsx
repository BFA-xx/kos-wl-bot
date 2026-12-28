"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Toggle } from "@/components/live/Toggle";
import { Said } from "@/components/ui";

/** Turns follow checks on or off for every community, straight away. */
export function FollowCheckSwitch({
  flag,
  initial,
  ready,
}: {
  flag: string;
  initial: boolean;
  /** False when the server has no X keys or monthly limit to check with. */
  ready: boolean;
}) {
  const router = useRouter();
  const [on, setOn] = useState(initial);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);

  async function change(next: boolean) {
    setOn(next);
    setBusy(true);
    const saved = await fetch("/api/admin/flags", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ key: flag, enabled: next }),
    })
      .then((res) => res.ok)
      .catch(() => false);
    setBusy(false);
    setFailed(!saved);
    if (saved) router.refresh();
    else setOn(!next);
  }

  return (
    <section className="mb-10 max-w-3xl border-y border-kos-border">
      <label className="flex min-h-16 cursor-pointer items-center justify-between gap-5 py-4">
        <span className="min-w-0">
          <span className="block text-lg font-semibold">
            Check follows on X
          </span>
          <span className="block text-[15px] text-kos-muted">
            {!ready
              ? "Add the X keys and a monthly limit on the server first."
              : on
                ? "On for every community. Members connect X, and Mazli checks each follow step before they can enter."
                : "Off for every community. Members say they followed, and nobody has to connect X."}
          </span>
        </span>
        <Toggle
          checked={ready && on}
          disabled={!ready || busy}
          onChange={(next) => void change(next)}
        />
      </label>
      {failed ? (
        <p className="pb-4">
          <Said bad>That didn’t save. Try again.</Said>
        </p>
      ) : null}
    </section>
  );
}
