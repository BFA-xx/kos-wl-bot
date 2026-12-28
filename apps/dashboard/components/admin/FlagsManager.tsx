"use client";

import { useState } from "react";
import { Reveal } from "@/components/live/Reveal";
import { Toggle } from "@/components/live/Toggle";
import { WorkButton } from "@/components/live/WorkButton";
import { Field } from "@/components/team/BuilderFields";
import { Empty, Said } from "@/components/ui";

interface Flag {
  key: string;
  enabled: boolean;
  description: string | null;
}

export function FlagsManager({ initial }: { initial: Flag[] }) {
  const [flags, setFlags] = useState(initial);
  const [key, setKey] = useState("");
  const [description, setDescription] = useState("");
  const [adding, setAdding] = useState(false);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);

  async function upsert(k: string, enabled: boolean, desc?: string) {
    const res = await fetch("/api/admin/flags", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ key: k, enabled, description: desc }),
    });
    setFailed(!res.ok);
    if (res.ok) {
      const { flag } = await res.json();
      setFlags((fs) => {
        const rest = fs.filter((f) => f.key !== flag.key);
        return [...rest, flag].sort((a, b) => a.key.localeCompare(b.key));
      });
    }
    return res.ok;
  }

  async function create(e: React.FormEvent) {
    e.preventDefault();
    if (!key.trim()) return;
    setBusy(true);
    const saved = await upsert(key.trim(), false, description || undefined);
    setBusy(false);
    if (!saved) return;
    setKey("");
    setDescription("");
    setAdding(false);
  }

  return (
    <div className="max-w-3xl">
      <button
        type="button"
        aria-expanded={adding}
        aria-controls="new-flag"
        onClick={() => setAdding((open) => !open)}
        className="kos-btn min-h-11"
      >
        {adding ? "Close" : "Add a flag"}
      </button>
      <Reveal id="new-flag" open={adding} focus>
        <form
          onSubmit={create}
          className="grid gap-x-5 gap-y-4 pt-5 sm:grid-cols-2"
        >
          <Field label="Key" hint="The name the code uses.">
            {(id) => (
              <input
                id={id}
                className="kos-input min-h-12 font-mono"
                placeholder="collab.templates"
                autoCapitalize="off"
                spellCheck={false}
                value={key}
                onChange={(e) => setKey(e.target.value)}
              />
            )}
          </Field>
          <Field label="What it does">
            {(id) => (
              <input
                id={id}
                className="kos-input min-h-12"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
              />
            )}
          </Field>
          <WorkButton
            type="submit"
            busy={busy}
            failed={failed}
            busyLabel="Adding…"
            disabled={!busy && !key.trim()}
            className="kos-btn-primary min-h-12 justify-self-start px-7"
          >
            Add it, switched off
          </WorkButton>
        </form>
      </Reveal>
      {failed ? (
        <p className="mt-3">
          <Said bad>That didn’t save. Try again.</Said>
        </p>
      ) : null}

      {flags.length === 0 ? (
        <Empty>No flags yet.</Empty>
      ) : (
        <ul className="mt-7 divide-y divide-kos-border border-t border-kos-border">
          {flags.map((flag) => (
            <li key={flag.key}>
              <label className="flex min-h-16 cursor-pointer items-center justify-between gap-5 py-3">
                <span className="min-w-0">
                  <span className="block break-words font-semibold">
                    {flag.description || flag.key}
                  </span>
                  {flag.description ? (
                    <span className="block break-all font-mono text-sm text-kos-muted">
                      {flag.key}
                    </span>
                  ) : null}
                </span>
                <Toggle
                  checked={flag.enabled}
                  onChange={(on) =>
                    void upsert(flag.key, on, flag.description ?? undefined)
                  }
                />
              </label>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
