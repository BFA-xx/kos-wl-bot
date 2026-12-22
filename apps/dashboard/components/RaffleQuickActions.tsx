"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { IconClose } from "./icons";
import { confirmHold } from "./live/HoldDialog";
import { RowMenu } from "./live/RowMenu";
import { usePop } from "./live/usePop";
import { NewRaffleModal, type DuplicateRaffleRequest } from "./NewRaffleModal";
import { copyText } from "@/lib/copy-text";
import { publicRaffleUrl } from "@/lib/raffle-share";

export function RaffleQuickActions({
  raffleId,
  projectName,
  canDuplicate,
  canDelete = false,
  orgSlug,
  raffleStatus,
  editHref,
  deleteRedirectHref,
  onDeleted,
  initialToast,
}: {
  raffleId: number;
  projectName: string;
  canDuplicate: boolean;
  canDelete?: boolean;
  orgSlug: string;
  raffleStatus?: string;
  editHref?: string;
  deleteRedirectHref?: string;
  onDeleted?: () => void;
  initialToast?: string;
}) {
  const [duplicate, setDuplicate] = useState<DuplicateRaffleRequest | null>(
    null,
  );
  const [toast, setToast] = useState<{ text: string; link?: string } | null>(
    initialToast ? { text: initialToast } : null,
  );

  async function copyShareLink() {
    const link = publicRaffleUrl({
      raffleId,
      organizationSlug: orgSlug,
      projectName,
    });
    setToast(
      (await copyText(link))
        ? { text: "Link copied" }
        : { text: "Your browser blocked the copy. Here’s the link:", link },
    );
  }

  async function deleteRaffle() {
    const live = raffleStatus === "LIVE" || raffleStatus === "UPCOMING";
    const sure = await confirmHold({
      title: `Delete ${projectName}?`,
      body: `Raffle #${raffleId}${live ? " is still running. It" : ""} goes for good, with its entries, winners and draw proof. Its Discord post and saved proof files are removed too.`,
      action: "delete",
      keep: "Keep it",
    });
    if (!sure) return;
    setToast({ text: "Deleting…" });
    const response = await fetch(`/api/${orgSlug}/raffles/${raffleId}`, {
      method: "DELETE",
    }).catch(() => null);
    const body = await response?.json().catch(() => ({}));
    if (!response?.ok) {
      setToast({ text: body?.error ?? "Couldn’t delete the raffle." });
      return;
    }
    setToast({ text: "Deleted. The bot is removing its Discord post." });
    onDeleted?.();
    if (deleteRedirectHref) window.location.assign(deleteRedirectHref);
  }

  const copy = (label: string, variant: DuplicateRaffleRequest["variant"]) =>
    canDuplicate && {
      label,
      onSelect: () => {
        setToast(null);
        setDuplicate({ raffleId, variant });
      },
    };
  return (
    <>
      <RowMenu
        label={`Actions for raffle #${raffleId}`}
        items={[
          { label: "Copy share link", onSelect: () => void copyShareLink() },
          editHref ? { label: "Edit raffle", href: editHref } : null,
          copy("Duplicate", "SAME"),
          copy("Duplicate as GTD", "GTD"),
          copy("Duplicate as FCFS", "FCFS"),
          canDelete && {
            label: "Delete raffle",
            danger: true,
            onSelect: () => void deleteRaffle(),
          },
        ]}
      />
      {duplicate ? (
        <NewRaffleModal
          duplicate={duplicate}
          onClose={() => setDuplicate(null)}
        />
      ) : null}
      <Toast toast={toast} onClose={() => setToast(null)} />
    </>
  );
}

/** A short word at the foot of the screen, gone by itself. A link stays. */
function Toast({
  toast,
  onClose,
}: {
  toast: { text: string; link?: string } | null;
  onClose: () => void;
}) {
  // What it said is still readable while it fades.
  const [last, setLast] = useState(toast);
  if (toast && toast !== last) setLast(toast);
  const pop = usePop<HTMLDivElement>(Boolean(toast));
  const [here, setHere] = useState(false);
  useEffect(() => setHere(true), []);

  useEffect(() => {
    if (!toast || toast.link) return;
    const timer = window.setTimeout(onClose, 3500);
    return () => window.clearTimeout(timer);
    // A new message starts the clock again; a new `onClose` does not.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [toast]);

  if (!here || !pop.mounted || !last) return null;
  return createPortal(
    <div className="pointer-events-none fixed inset-x-0 bottom-5 z-[140] flex justify-center px-4">
      <div
        ref={pop.ref}
        role="status"
        data-leaving={pop.leaving || undefined}
        className="kos-menu pointer-events-auto max-w-md rounded-2xl border border-kos-border bg-kos-card py-1.5 pl-4 pr-1.5 text-[15px] text-kos-fg"
      >
        <div className="flex items-center gap-3">
          <span className="min-w-0 flex-1 py-1.5">{last.text}</span>
          <button
            type="button"
            aria-label="Close"
            onClick={onClose}
            className="kos-focus flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-kos-muted hover:bg-white/10 hover:text-kos-fg"
          >
            <IconClose width={18} height={18} />
          </button>
        </div>
        {last.link ? (
          <input
            readOnly
            value={last.link}
            onFocus={(event) => event.currentTarget.select()}
            className="kos-input mb-2 min-h-11 w-[calc(100%-10px)]"
            aria-label="Share link"
          />
        ) : null}
      </div>
    </div>,
    document.body,
  );
}
