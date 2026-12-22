"use client";

import { useState } from "react";
import { confirmHold } from "@/components/live/HoldDialog";
import { RowMenu } from "@/components/live/RowMenu";
import { WorkButton } from "@/components/live/WorkButton";
import { useNow } from "@/components/member/useMemberRaffles";
import { Field } from "@/components/team/BuilderFields";
import { Empty, Said, SectionTitle, Segmented } from "@/components/ui";
import { ago } from "@/lib/format";

interface Announcement {
  id: string;
  title: string;
  body: string;
  level: string;
  active: boolean;
  organizationId: string | null;
  createdAt: string;
}

const LEVELS = [
  { key: "INFO", label: "News" },
  { key: "WARNING", label: "Heads-up" },
  { key: "CRITICAL", label: "Urgent" },
];
const DOTS: Record<string, string> = {
  INFO: "bg-kos-primary",
  WARNING: "bg-kos-warn",
  CRITICAL: "bg-kos-bad",
};

export function AnnouncementsManager({
  initial,
  orgs,
}: {
  initial: Announcement[];
  orgs: { id: string; name: string }[];
}) {
  const [items, setItems] = useState(initial);
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [level, setLevel] = useState("INFO");
  const [target, setTarget] = useState("all");
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const now = useNow(60_000);

  const orgName = (id: string | null) =>
    id ? (orgs.find((o) => o.id === id)?.name ?? "one team") : "every team";

  async function create(e: React.FormEvent) {
    e.preventDefault();
    if (!title.trim() || !body.trim()) return;
    setBusy(true);
    const res = await fetch("/api/admin/announcements", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        title,
        body,
        level,
        organizationId: target === "all" ? null : target,
      }),
    });
    setFailed(!res.ok);
    setBusy(false);
    if (res.ok) {
      const { announcement } = await res.json();
      setItems((xs) => [announcement, ...xs]);
      setTitle("");
      setBody("");
    }
  }

  async function remove(item: Announcement) {
    const yes = await confirmHold({
      title: `Delete “${item.title}”?`,
      body: "It disappears from their dashboard right away.",
      action: "delete",
    });
    if (!yes) return;
    const { id } = item;
    await fetch(`/api/admin/announcements?id=${id}`, { method: "DELETE" });
    setItems((xs) => xs.filter((x) => x.id !== id));
  }

  return (
    <div className="grid gap-x-14 gap-y-12 lg:grid-cols-2">
      <form onSubmit={create} className="min-w-0 space-y-5">
        <SectionTitle>Write one</SectionTitle>
        <Field label="Title">
          {(id) => (
            <input
              id={id}
              className="kos-input min-h-12"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
            />
          )}
        </Field>
        <Field label="Message">
          {(id) => (
            <textarea
              id={id}
              className="kos-input min-h-28"
              value={body}
              onChange={(e) => setBody(e.target.value)}
            />
          )}
        </Field>
        <div>
          <p className="mb-1.5 text-[15px] font-semibold">Kind</p>
          <Segmented value={level} onChange={setLevel} options={LEVELS} />
        </div>
        <Field label="Who sees it">
          {(id) => (
            <select
              id={id}
              className="kos-input min-h-12"
              value={target}
              onChange={(e) => setTarget(e.target.value)}
            >
              <option value="all">Every team</option>
              {orgs.map((org) => (
                <option key={org.id} value={org.id}>
                  Only {org.name}
                </option>
              ))}
            </select>
          )}
        </Field>
        <div className="flex flex-wrap items-center gap-4">
          <WorkButton
            type="submit"
            busy={busy}
            failed={failed}
            busyLabel="Publishing…"
            disabled={!busy && (!title.trim() || !body.trim())}
            className="kos-btn-primary min-h-12 px-7 text-base"
          >
            Publish
          </WorkButton>
          {failed ? <Said bad>That didn’t work. Try again.</Said> : null}
        </div>
      </form>

      <section className="min-w-0">
        <SectionTitle>Showing now</SectionTitle>
        {items.length === 0 ? (
          <Empty>Nothing is showing.</Empty>
        ) : (
          <ul className="divide-y divide-kos-border border-t border-kos-border">
            {items.map((item) => (
              <li key={item.id} className="flex items-start gap-3.5 py-4">
                <span
                  aria-hidden
                  className={`mt-2 h-2.5 w-2.5 shrink-0 rounded-full ${DOTS[item.level] ?? DOTS.INFO}`}
                />
                <div className="min-w-0 flex-1">
                  <p className="break-words font-semibold">{item.title}</p>
                  <p className="mt-0.5 break-words text-[15px] text-kos-muted">
                    {item.body}
                  </p>
                  <p className="mt-1 text-sm text-kos-muted">
                    For {orgName(item.organizationId)}
                    {now === null ? "" : `, ${ago(item.createdAt, now)}`}
                    {item.active ? "" : ", not showing"}
                  </p>
                </div>
                <RowMenu
                  label={`Actions for ${item.title}`}
                  items={[
                    {
                      label: "Delete",
                      danger: true,
                      onSelect: () => void remove(item),
                    },
                  ]}
                />
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
