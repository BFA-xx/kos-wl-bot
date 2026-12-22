"use client";

import { useState } from "react";
import { Crest } from "@/components/Face";
import { Empty, Said } from "@/components/ui";
import { statusWord } from "@/lib/format";

interface Row {
  id: string;
  org: string;
  slug: string;
  plan: string;
  status: string;
}

const PLANS = ["FREE", "PRO", "SCALE"];
const STATUSES = ["ACTIVE", "PAST_DUE", "CANCELLED"];

export function SubscriptionsTable({ initial }: { initial: Row[] }) {
  const [rows, setRows] = useState(initial);
  const [saving, setSaving] = useState<string | null>(null);
  const [said, setSaid] = useState<{ id: string; bad: boolean } | null>(null);

  async function update(id: string, patch: { plan?: string; status?: string }) {
    setSaving(id);
    const res = await fetch(`/api/admin/subscriptions/${id}`, {
      method: "PATCH",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(patch),
    });
    setSaving(null);
    setSaid({ id, bad: !res.ok });
    if (res.ok) {
      setRows((rs) => rs.map((r) => (r.id === id ? { ...r, ...patch } : r)));
    }
  }

  if (rows.length === 0) return <Empty>No subscriptions yet.</Empty>;
  return (
    <ul className="divide-y divide-kos-border border-t border-kos-border">
      {rows.map((row) => (
        <li
          key={row.id}
          className="grid items-center gap-x-5 gap-y-3 py-3.5 sm:grid-cols-[minmax(0,1fr)_9rem_11rem_5rem]"
        >
          <span className="flex min-w-0 items-center gap-3.5">
            <Crest name={row.org} />
            <span className="min-w-0">
              <span className="block truncate font-semibold">{row.org}</span>
              <span className="block truncate text-sm text-kos-muted">
                /{row.slug}
              </span>
            </span>
          </span>
          <select
            aria-label={`Plan for ${row.org}`}
            className="kos-input min-h-11"
            value={row.plan}
            onChange={(e) => update(row.id, { plan: e.target.value })}
          >
            {PLANS.map((plan) => (
              <option key={plan} value={plan}>
                {statusWord(plan)}
              </option>
            ))}
          </select>
          <select
            aria-label={`Status for ${row.org}`}
            className="kos-input min-h-11"
            value={row.status}
            onChange={(e) => update(row.id, { status: e.target.value })}
          >
            {STATUSES.map((status) => (
              <option key={status} value={status}>
                {statusWord(status)}
              </option>
            ))}
          </select>
          <span className="min-h-5 text-sm">
            {saving === row.id ? (
              <span className="text-kos-muted">Saving…</span>
            ) : said?.id === row.id ? (
              <Said bad={said.bad}>{said.bad ? "Not saved" : "Saved"}</Said>
            ) : null}
          </span>
        </li>
      ))}
    </ul>
  );
}
