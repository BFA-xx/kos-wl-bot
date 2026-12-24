"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { confirmHold } from "@/components/live/HoldDialog";
import { Reveal } from "@/components/live/Reveal";
import { RowMenu } from "@/components/live/RowMenu";
import { WorkButton } from "@/components/live/WorkButton";
import { Field } from "@/components/team/BuilderFields";
import { Said } from "@/components/ui";

export function UserAdminToggle({
  id,
  name,
  isSuperAdmin,
  isSelf,
}: {
  id: string;
  name: string;
  isSuperAdmin: boolean;
  isSelf: boolean;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);

  async function toggle() {
    const yes = await confirmHold({
      title: isSuperAdmin
        ? `Take super admin away from ${name}?`
        : `Make ${name} a super admin?`,
      body: isSuperAdmin
        ? "They keep their own teams."
        : "They’ll see and change every community on Mazli.",
      action: isSuperAdmin ? "take it away" : "make them admin",
    });
    if (!yes) return;
    setBusy(true);
    await fetch(`/api/admin/users/${id}`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ isSuperAdmin: !isSuperAdmin }),
    });
    setBusy(false);
    router.refresh();
  }

  if (isSelf && isSuperAdmin)
    return <span className="text-sm text-kos-muted">You</span>;
  return (
    <RowMenu
      label={`Actions for ${name}`}
      items={[
        {
          label: isSuperAdmin ? "Take away super admin" : "Make super admin",
          danger: isSuperAdmin,
          disabled: busy,
          onSelect: () => void toggle(),
        },
      ]}
    />
  );
}

export function AddSuperAdmin() {
  const router = useRouter();
  const [id, setId] = useState("");
  const [msg, setMsg] = useState<{ text: string; bad: boolean } | null>(null);
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);

  async function add(e: React.FormEvent) {
    e.preventDefault();
    if (!/^\d{5,25}$/.test(id.trim())) {
      setMsg({ text: "That isn’t a Discord user ID.", bad: true });
      return;
    }
    setBusy(true);
    const res = await fetch(`/api/admin/users/${id.trim()}`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ isSuperAdmin: true }),
    });
    if (res.ok) {
      setId("");
      setMsg({ text: "Done. It works from their next sign-in.", bad: false });
      router.refresh();
    } else {
      const b = await res.json().catch(() => ({}));
      setMsg({ text: b.error ?? "That didn’t work. Try again.", bad: true });
    }
    setBusy(false);
  }

  return (
    <div className="mb-8">
      <button
        type="button"
        aria-expanded={open}
        aria-controls="new-admin"
        onClick={() => setOpen((now) => !now)}
        className="kos-btn min-h-11"
      >
        {open ? "Close" : "Add a super admin"}
      </button>
      <Reveal id="new-admin" open={open} focus>
        <form
          onSubmit={add}
          className="flex max-w-2xl flex-wrap items-end gap-x-4 gap-y-3 pt-5"
        >
          <Field
            label="Their Discord user ID"
            hint="In Discord, right-click them and choose Copy User ID."
            className="flex-1 basis-64"
          >
            {(field) => (
              <input
                id={field}
                className="kos-input min-h-12 tabular-nums"
                inputMode="numeric"
                value={id}
                onChange={(e) => setId(e.target.value)}
              />
            )}
          </Field>
          <WorkButton
            type="submit"
            busy={busy}
            failed={msg?.bad ?? false}
            busyLabel="Adding…"
            disabled={!busy && !id.trim()}
            className="kos-btn-primary mb-7 min-h-12 px-7"
          >
            Add
          </WorkButton>
        </form>
        {msg ? <Said bad={msg.bad}>{msg.text}</Said> : null}
      </Reveal>
    </div>
  );
}
