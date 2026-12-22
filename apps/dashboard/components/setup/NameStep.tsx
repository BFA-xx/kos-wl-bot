"use client";

import { useEffect, useState } from "react";
import { WorkButton } from "@/components/live/WorkButton";
import { Field } from "@/components/team/BuilderFields";
import { slugify, typedSlug } from "@/lib/slug";
import { NO_LUCK, send, StepHead } from "./SetupParts";

/** A community without a Discord server, which can be added later. */
export function NameStep({
  host,
  onName,
  onBack,
  onDone,
}: {
  host: string;
  onName: (name: string, slug: string) => void;
  onBack: () => void;
  onDone: (slug: string) => void;
}) {
  const [name, setName] = useState("");
  const [ownSlug, setOwnSlug] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const slug = ownSlug ?? slugify(name);
  useEffect(() => onName(name, slug), [name, slug, onName]);

  async function create() {
    setBusy(true);
    setError(null);
    const { ok, body } = await send("/api/orgs", "POST", { name, slug });
    setBusy(false);
    if (ok) onDone(body.slug);
    else setError(body.error ?? NO_LUCK);
  }

  return (
    <>
      <StepHead
        title="Name your community"
        about="Raffles need a Discord server, so you can’t run one until you add it. Telegram works right away."
      />
      <form
        className="mt-8 max-w-xl space-y-6"
        onSubmit={(event) => {
          event.preventDefault();
          void create();
        }}
      >
        <Field label="Community name">
          {(id) => (
            <input
              id={id}
              className="kos-input min-h-14 !text-xl font-medium"
              placeholder="Neon Tide"
              maxLength={80}
              required
              autoFocus
              value={name}
              onChange={(event) => setName(event.target.value)}
            />
          )}
        </Field>
        <Field label="Web address" hint="Small letters, numbers and dashes.">
          {(id) => (
            <span className="flex min-w-0 items-center gap-2">
              <span className="shrink-0 text-[15px] text-kos-muted">
                {host}/
              </span>
              <input
                id={id}
                className="kos-input min-h-12"
                placeholder="neon-tide"
                autoCapitalize="off"
                spellCheck={false}
                required
                value={slug}
                onChange={(event) => setOwnSlug(typedSlug(event.target.value))}
              />
            </span>
          )}
        </Field>
        {error ? (
          <p role="alert" className="text-[15px] text-kos-bad">
            {error}
          </p>
        ) : null}
        <div className="flex flex-wrap items-center gap-3">
          <WorkButton
            type="submit"
            data-magnetic
            busy={busy}
            busyLabel="Creating…"
            disabled={!name.trim() || !slug}
            className="kos-btn-primary min-h-14 px-7 text-lg max-sm:w-full"
          >
            Create it
          </WorkButton>
          <button
            type="button"
            className="kos-btn min-h-14 px-6 text-base max-sm:w-full"
            onClick={onBack}
          >
            Use a Discord server
          </button>
        </div>
      </form>
    </>
  );
}
