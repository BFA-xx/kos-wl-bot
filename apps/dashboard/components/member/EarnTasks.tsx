"use client";

import Link from "next/link";
import { useState } from "react";
import useSWR, { useSWRConfig } from "swr";
import { Crest } from "@/components/Face";
import { IconCheck } from "@/components/icons";
import { Loading } from "@/components/live/Handoff";
import { WorkButton } from "@/components/live/WorkButton";
import { Empty } from "@/components/ui";
import { plural } from "@/lib/format";
import type { MemberTask } from "@/lib/member-raffles";
import { fetchJson } from "./useMemberRaffles";

interface Group {
  org: { id: string; slug: string; name: string; logoUrl: string | null };
  balance: number;
  tasks: MemberTask[];
}
interface EarnData {
  taskGroups?: Group[];
  xLinked?: boolean;
  error?: string;
}

/** Everything a member can do for points, one community after the other. */
export function EarnTasks() {
  const { data, mutate } = useSWR<EarnData>("/api/me/tasks", fetchJson);
  const { mutate: refresh } = useSWRConfig();
  const [busy, setBusy] = useState<string | null>(null);
  const [notes, setNotes] = useState<Record<string, string>>({});
  const note = (id: string, text: string) =>
    setNotes((now) => ({ ...now, [id]: text }));

  async function confirm(task: MemberTask) {
    setBusy(task.id);
    const res = await fetch(`/api/me/tasks/${task.id}/complete`, {
      method: "POST",
    });
    const body = await res.json().catch(() => ({}));
    note(
      task.id,
      body.reason ??
        (body.action === "link_x"
          ? "Connect your X account first."
          : res.ok
            ? ""
            : (body.error ?? "That didn’t work. Try again.")),
    );
    setBusy(null);
    // The points above the list belong to another request.
    await Promise.all([mutate(), refresh("/api/me/points")]);
  }

  async function open(task: MemberTask) {
    if (task.actionUrl)
      window.open(task.actionUrl, "_blank", "noopener,noreferrer");
    if (!task.requiresClick || task.status === "VERIFIED") return;
    const res = await fetch(`/api/me/tasks/${task.id}/click`, {
      method: "POST",
    });
    const body = await res.json().catch(() => ({}));
    note(
      task.id,
      res.ok ? "" : (body.error ?? "We didn’t catch that. Open it again."),
    );
    if (res.ok) await mutate();
  }

  if (!data) return <Loading label="Loading tasks" rows={4} />;
  if (data.error) return <Empty>{data.error}</Empty>;
  const groups = data.taskGroups ?? [];
  if (groups.length === 0)
    return (
      <Empty>
        Nothing to do right now. New tasks show up here as soon as a community
        adds one.
      </Empty>
    );
  const needsX =
    !data.xLinked &&
    groups.some((group) =>
      group.tasks.some(
        (task) => task.type.startsWith("X_") && task.status !== "VERIFIED",
      ),
    );

  return (
    <div className="space-y-9">
      {needsX ? (
        <p className="flex flex-wrap items-center gap-x-4 gap-y-3 text-[15px]">
          <span className="min-w-0 flex-1 basis-56">
            Connect your X account once, and we can check the X tasks for you.
          </span>
          <a href="/api/connect/x/start" className="kos-btn min-h-11">
            Connect X
          </a>
        </p>
      ) : null}
      {groups.map((group) => {
        // What is still to do comes first.
        const tasks = [...group.tasks].sort(
          (a, b) =>
            Number(a.status === "VERIFIED") - Number(b.status === "VERIFIED"),
        );
        const left = tasks
          .filter((task) => task.status !== "VERIFIED")
          .reduce((sum, task) => sum + task.points, 0);
        return (
          <section key={group.org.id}>
            <Link
              href={`/c/${group.org.slug}`}
              className="kos-focus group flex items-center gap-3.5 rounded-xl pb-3"
            >
              <Crest name={group.org.name} src={group.org.logoUrl} />
              <span className="min-w-0 flex-1">
                <span className="block truncate font-semibold underline-offset-4 group-hover:underline">
                  {group.org.name}
                </span>
                <span className="block text-sm text-kos-muted">
                  {left > 0
                    ? `${plural(left, "point")} still to earn`
                    : "You’ve done them all"}
                </span>
              </span>
            </Link>
            <ul className="divide-y divide-kos-border border-t border-kos-border">
              {tasks.map((task) => (
                <EarnRow
                  key={task.id}
                  task={task}
                  busy={busy === task.id}
                  note={notes[task.id]}
                  onOpen={() => void open(task)}
                  onConfirm={() => void confirm(task)}
                />
              ))}
            </ul>
          </section>
        );
      })}
    </div>
  );
}

function EarnRow({
  task,
  busy,
  note,
  onOpen,
  onConfirm,
}: {
  task: MemberTask;
  busy: boolean;
  note?: string;
  onOpen: () => void;
  onConfirm: () => void;
}) {
  const done = task.status === "VERIFIED";
  const reviewing = task.status === "NEEDS_REVIEW";
  const mustOpen = Boolean(task.requiresClick && !task.clicked && !done);
  const says = done
    ? "Done"
    : reviewing
      ? "The team is checking this"
      : mustOpen
        ? "Open it, then confirm"
        : task.requiresClick
          ? "Confirm once you’ve done it"
          : (task.description ?? task.typeLabel);
  return (
    <li className="flex items-center gap-4 py-3">
      <span
        className={`flex w-14 shrink-0 justify-end text-2xl font-semibold leading-none tracking-[-0.04em] tabular-nums ${done ? "text-kos-muted" : "text-kos-primary"}`}
      >
        {done ? (
          <span className="kos-cut kos-pop flex h-8 w-8 items-center justify-center bg-kos-primary text-kos-on [--cut:7px]">
            <IconCheck width={18} height={18} strokeWidth={2.5} />
          </span>
        ) : task.points > 0 ? (
          `+${task.points}`
        ) : (
          "0"
        )}
      </span>
      <div className="min-w-0 flex-1">
        <p
          className={`break-words font-medium leading-snug ${done ? "text-kos-muted" : ""}`}
        >
          {task.title}
        </p>
        <p className="break-words text-sm text-kos-muted">
          {says}
          {done && task.points > 0 ? `, +${task.points}` : ""}
        </p>
        {note ? (
          <p role="status" className="text-sm text-kos-warn">
            {note}
          </p>
        ) : null}
        {!done && !reviewing && !mustOpen && task.actionUrl ? (
          <button
            type="button"
            className="kos-focus -mb-2.5 min-h-11 text-sm font-medium underline underline-offset-4"
            onClick={onOpen}
          >
            {task.requiresClick ? "Open again" : "Open"}
          </button>
        ) : null}
      </div>
      {done || reviewing ? null : mustOpen && task.actionUrl ? (
        <button type="button" className="kos-btn min-h-11" onClick={onOpen}>
          Open
        </button>
      ) : task.verifiable !== false ? (
        <WorkButton
          className="kos-btn-primary min-h-11 min-w-[112px] shrink-0"
          busy={busy}
          failed={Boolean(note)}
          busyLabel="Checking…"
          onClick={onConfirm}
        >
          Confirm
        </WorkButton>
      ) : null}
    </li>
  );
}
