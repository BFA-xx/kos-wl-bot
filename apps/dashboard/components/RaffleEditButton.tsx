"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useOrg, useCan } from "@/lib/org-context";
import { PERMISSIONS } from "@/lib/permissions";
import {
  draftFrom,
  draftPayload,
  stepProblem,
  toLocalInput,
  type RaffleDraft,
} from "@/lib/raffle-draft";
import { Field } from "./team/BuilderFields";
import {
  AnnounceFields,
  EntryStep,
  PingChoice,
  ProjectStep,
} from "./team/BuilderSteps";
import { DialogPart, RaffleDialog } from "./team/RaffleDialog";
import { useBuilderData } from "./team/useBuilderData";

export interface EditableRaffle {
  id: number;
  guildId: string;
  status: string;
  projectName: string;
  title: string;
  description: string | null;
  spots: number;
  startAt: string;
  endAt: string;
  bannerUrl: string | null;
  externalUrl: string | null;
  hideEntries: boolean;
  requireWallet: boolean;
  useRoleWeights: boolean;
  holdResults: boolean;
  startPing: string;
  roleMatchMode: string;
  walletChains: string[];
  collectWallets: boolean;
  announceChannelId: string | null;
  proofChannelId: string | null;
  tasks: { label: string; url?: string }[];
  verificationTasks: { id: string; title: string; type: string }[];
  verificationTaskIds: string[];
  roles: { roleId: string; roleName: string }[];
}

export function RaffleEditButton({
  raffle,
  initialOpen = false,
  copied = false,
}: {
  raffle: EditableRaffle;
  initialOpen?: boolean;
  /** This raffle was just made from another one. */
  copied?: boolean;
}) {
  const canEdit = useCan(PERMISSIONS.RAFFLE_EDIT);
  // Opened after the page has loaded: the sheet isn't in what the server sent.
  const [open, setOpen] = useState(false);
  useEffect(() => {
    if (initialOpen) setOpen(true);
  }, [initialOpen]);
  if (!canEdit || raffle.status === "ENDED" || raffle.status === "CANCELLED")
    return null;
  return (
    <>
      <button
        type="button"
        className="kos-btn kos-focus min-h-11"
        onClick={() => setOpen(true)}
      >
        Edit raffle
      </button>
      {open ? (
        <EditDialog
          raffle={raffle}
          copied={copied}
          onClose={() => setOpen(false)}
        />
      ) : null}
    </>
  );
}

function EditDialog({
  raffle,
  copied,
  onClose,
}: {
  raffle: EditableRaffle;
  copied: boolean;
  onClose: () => void;
}) {
  const { slug } = useOrg();
  const router = useRouter();
  // The start can move only while the raffle hasn't opened. After that the
  // server ignores it, so the field is left out instead of doing nothing.
  const canMoveStart = raffle.status === "UPCOMING";
  const [first] = useState(() =>
    draftFrom({
      ...raffle,
      description: raffle.description ?? "",
      bannerUrl: raffle.bannerUrl ?? "",
      externalUrl: raffle.externalUrl ?? "",
      announceChannelId: raffle.announceChannelId ?? "",
      proofChannelId: raffle.proofChannelId ?? "",
      tasks: raffle.tasks.map((task) => ({
        label: task.label,
        url: task.url ?? "",
      })),
      startAt: toLocalInput(raffle.startAt),
      endAt: toLocalInput(raffle.endAt),
    }),
  );
  const [draft, setDraft] = useState<RaffleDraft>(first);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const data = {
    ...useBuilderData(slug, raffle.guildId),
    tasks: raffle.verificationTasks,
  };
  const set = (patch: Partial<RaffleDraft>) => {
    setMessage(null);
    setDraft((current) => ({ ...current, ...patch }));
  };

  async function save() {
    // A start that is only just due, and hasn't been touched, is no mistake.
    const timed = {
      ...draft,
      scheduled: canMoveStart && draft.startAt !== first.startAt,
    };
    const now = Date.now();
    const problem =
      stepProblem("project", draft, now) ??
      stepProblem("entry", draft, now) ??
      stepProblem("schedule", timed, now);
    if (problem) return setMessage(problem);
    setBusy(true);
    setMessage(null);
    const {
      guildId: _guild,
      channelId: _channel,
      startAt,
      ...body
    } = draftPayload({ ...draft, scheduled: true });
    try {
      const response = await fetch(`/api/${slug}/raffles/${raffle.id}`, {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(canMoveStart ? { ...body, startAt } : body),
      });
      const answer = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(answer.error);
      onClose();
      router.refresh();
    } catch (error) {
      setBusy(false);
      setMessage(
        (error instanceof Error && error.message) ||
          "Couldn’t save the raffle. Try again.",
      );
    }
  }

  const step = { draft, set, data, slug };
  const time = (label: string, key: "startAt" | "endAt", hint?: string) => (
    <Field label={label} hint={hint}>
      {(id) => (
        <input
          id={id}
          type="datetime-local"
          className="kos-input min-h-12"
          value={draft[key]}
          onChange={(event) => set({ [key]: event.target.value })}
        />
      )}
    </Field>
  );
  return (
    <RaffleDialog
      title={`Edit raffle #${raffle.id}`}
      subtitle={
        copied
          ? "Copied and published. Change anything here and the bot updates the post."
          : "If it’s already in Discord, the bot updates the post within a few seconds."
      }
      action="Save changes"
      busyLabel="Saving…"
      busy={busy}
      ready
      untouched={draft === first}
      message={message}
      onSubmit={() => void save()}
      onClose={onClose}
    >
      <DialogPart title="Project">
        <ProjectStep {...step} />
      </DialogPart>
      <DialogPart title="Who can enter">
        <EntryStep {...step} />
      </DialogPart>
      <DialogPart title="Schedule">
        <div className="grid gap-5 sm:grid-cols-2">
          {canMoveStart ? time("Opening time", "startAt") : null}
          {time(
            "Closing time",
            "endAt",
            `Your time zone: ${Intl.DateTimeFormat().resolvedOptions().timeZone}`,
          )}
        </div>
      </DialogPart>
      <DialogPart title="Post">
        <AnnounceFields {...step} />
        <PingChoice {...step} />
      </DialogPart>
    </RaffleDialog>
  );
}
