"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import { IconCheck } from "@/components/icons";
import { WorkButton } from "@/components/live/WorkButton";
import type { MemberTask } from "@/lib/member-raffles";
import type { EntryGate } from "./useMemberRaffles";

/** Everything between a member and an entry, in one list. */
export function RaffleSteps({
  tasks,
  gates,
  xLinked,
  connectUrl,
  open,
  busy,
  notes,
  onOpen,
  onConfirm,
}: {
  tasks: MemberTask[];
  gates: EntryGate[];
  xLinked: boolean;
  /** Connects X, then comes back to this raffle. */
  connectUrl: string;
  /** False once entries close: the list becomes a record. */
  open: boolean;
  busy: string | null;
  notes: Record<string, string>;
  onOpen: (task: MemberTask) => void;
  onConfirm: (task: MemberTask) => void;
}) {
  // Entry checks repeat each task; the tasks below already say more.
  const checks = tasks.length
    ? gates.filter((gate) => !/^(legacy-)?task-/u.test(gate.key))
    : gates;
  // Rules already met are one line, so what is left to do stands out.
  const met = checks.filter((gate) => gate.ok);
  const unmet = checks.filter((gate) => !gate.ok);
  const needsX =
    open &&
    !xLinked &&
    tasks.some(
      (task) =>
        (task.checksX || task.type.startsWith("X_")) &&
        task.status !== "VERIFIED",
    );
  if (checks.length === 0 && tasks.length === 0) return null;

  return (
    <ul className="border-b border-kos-border">
      {needsX ? (
        <Step
          done={false}
          label="Connect your X account"
          meta="Mazli checks follows on X. You only do this once."
        >
          <a href={connectUrl} className="kos-btn">
            Connect
          </a>
        </Step>
      ) : null}
      {tasks.map((task) => (
        <TaskStep
          key={task.id}
          task={task}
          open={open}
          busy={busy === task.id}
          note={notes[task.id]}
          onOpen={onOpen}
          onConfirm={onConfirm}
        />
      ))}
      {unmet.map((gate) => (
        <Step key={gate.key} done={false} label={gate.label} meta={gate.reason}>
          {gate.url ? (
            <Link href={gate.url} className="kos-btn">
              {gate.key === "wallet" ? "Add wallet" : "Connect"}
            </Link>
          ) : null}
        </Step>
      ))}
      {met.length > 0 ? (
        <Step
          done
          label={met.length === 1 ? met[0]!.label : "You meet the entry rules"}
          meta={
            met.length === 1 ? "Done" : met.map((gate) => gate.label).join(". ")
          }
        />
      ) : null}
    </ul>
  );
}

function TaskStep({
  task,
  open,
  busy,
  note,
  onOpen,
  onConfirm,
}: {
  task: MemberTask;
  open: boolean;
  busy: boolean;
  note?: string;
  onOpen: (task: MemberTask) => void;
  onConfirm: (task: MemberTask) => void;
}) {
  const done = task.status === "VERIFIED";
  const reviewing = task.status === "NEEDS_REVIEW";
  const mustOpen = Boolean(task.requiresClick && !task.clicked && !done);
  const extras = [
    task.required ? null : "optional",
    task.points > 0 ? `+${task.points} points` : null,
  ].filter(Boolean);
  const state = done
    ? "Done"
    : !open
      ? "Not done"
      : reviewing
        ? "The team is checking this"
        : mustOpen
          ? "Open it, then confirm"
          : task.requiresClick
            ? task.checksX
              ? "Confirm once you follow, and Mazli checks it"
              : "Confirm once you’ve done it"
            : (task.description ?? task.typeLabel);
  return (
    <Step
      done={done}
      label={task.title}
      meta={[state, ...extras].join(", ")}
      note={note}
      extra={
        open && !done && !reviewing && !mustOpen && task.actionUrl ? (
          <button
            type="button"
            className="kos-focus -mb-2.5 min-h-11 text-sm font-medium underline underline-offset-4"
            onClick={() => onOpen(task)}
          >
            {task.requiresClick ? "Open again" : "Open"}
          </button>
        ) : null
      }
    >
      {!open || done || reviewing ? null : mustOpen ? (
        <button type="button" className="kos-btn" onClick={() => onOpen(task)}>
          Open
        </button>
      ) : task.verifiable !== false ? (
        <WorkButton
          className="kos-btn-primary min-w-[112px]"
          busy={busy}
          failed={Boolean(note)}
          busyLabel="Checking…"
          onClick={() => onConfirm(task)}
        >
          Confirm
        </WorkButton>
      ) : null}
    </Step>
  );
}

export function Step({
  done,
  label,
  meta,
  note,
  extra,
  children,
}: {
  /** Leave out where it isn't known, such as before someone signs in. */
  done?: boolean;
  label: string;
  meta?: string;
  note?: string;
  extra?: ReactNode;
  children?: ReactNode;
}) {
  return (
    <li className="flex min-h-[64px] items-center gap-3.5 border-t border-kos-border py-2.5">
      {done ? (
        <span className="kos-cut kos-pop flex h-7 w-7 shrink-0 items-center justify-center bg-kos-primary text-kos-on [--cut:6px]">
          <IconCheck width={17} height={17} strokeWidth={2.5} />
        </span>
      ) : done === false ? (
        <span className="h-7 w-7 shrink-0 border-2 border-kos-muted" />
      ) : null}
      <div className="min-w-0 flex-1">
        <div className="break-words font-medium leading-snug">{label}</div>
        {meta ? (
          <div className="break-words text-sm text-kos-muted">{meta}</div>
        ) : null}
        {note ? (
          <div role="status" className="mt-0.5 text-sm text-kos-warn">
            {note}
          </div>
        ) : null}
        {extra}
      </div>
      {children ? <div className="shrink-0">{children}</div> : null}
    </li>
  );
}
