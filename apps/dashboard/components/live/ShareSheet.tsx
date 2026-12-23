"use client";

import { useEffect, useId, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { IconClose } from "@/components/icons";
import { copyText } from "@/lib/copy-text";
import { usePop } from "./usePop";
import { useWindowKeys } from "./useWindowKeys";

export interface Shareable {
  /** "Share the calendar" */
  title: string;
  /** Who can see what, in a line. */
  note?: string;
  /** What the picture shows, for people who can't see it. */
  alt: string;
  /** The saved file, without its ending: "kos-raffles-2026-12-21". */
  file: string;
  /** Wide over tall, so nothing moves when the picture arrives. */
  shape: number;
  draw: () => Promise<Blob | null>;
  /** An address that opens the same thing. */
  link?: string;
  /** The same thing in words. */
  words?: string;
}

/**
 * A picture of what is on screen, ready to paste, send or save. It is made
 * here in the browser: nothing is uploaded.
 */
export function ShareSheet({
  open,
  share,
  onClose,
}: {
  open: boolean;
  share: Shareable | null;
  onClose: () => void;
}) {
  // What it showed stays while the window leaves.
  const [last, setLast] = useState(share);
  if (open && share && share !== last) setLast(share);
  const pop = usePop<HTMLDivElement>(open);
  if (!pop.mounted || !last) return null;
  return createPortal(
    <div
      className="kos-scrim fixed inset-0 z-[120] flex items-end justify-center p-3 sm:items-center sm:p-6"
      data-leaving={pop.leaving || undefined}
      onPointerDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div
        ref={pop.ref}
        data-leaving={pop.leaving || undefined}
        className="kos-menu w-full max-w-2xl"
      >
        <Sheet open={open} share={last} onClose={onClose} />
      </div>
    </div>,
    document.body,
  );
}

function Sheet({
  open,
  share,
  onClose,
}: {
  open: boolean;
  share: Shareable;
  onClose: () => void;
}) {
  const titleId = useId();
  const keys = useWindowKeys<HTMLDivElement>(open, onClose);
  const [picture, setPicture] = useState<{ blob: Blob; url: string } | null>(
    null,
  );
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [said, setSaid] = useState<string | null>(null);
  const draw = useRef(share.draw);
  draw.current = share.draw;

  useEffect(() => {
    let current = true;
    let url: string | null = null;
    setFailed(false);
    draw
      .current()
      .then((blob) => {
        if (!blob) throw new Error("no picture");
        if (!current) return;
        url = URL.createObjectURL(blob);
        setPicture({ blob, url });
      })
      .catch(() => {
        if (current) setFailed(true);
      });
    return () => {
      current = false;
      if (url) URL.revokeObjectURL(url);
    };
  }, [attempt]);

  const file = () =>
    new File([picture!.blob], `${share.file}.png`, { type: "image/png" });
  const canSend =
    picture !== null && Boolean(navigator.canShare?.({ files: [file()] }));
  const canCopy =
    typeof ClipboardItem !== "undefined" && Boolean(navigator.clipboard?.write);
  // A phone sends things on; a computer pastes them.
  const [touch] = useState(() => matchMedia("(pointer: coarse)").matches);

  async function send() {
    try {
      await navigator.share({ files: [file()] });
    } catch (error) {
      // Closing the phone's own share window is not a failure.
      if (!(error instanceof DOMException && error.name === "AbortError"))
        setSaid("Couldn’t open sharing. Save the picture instead.");
    }
  }
  async function copy() {
    try {
      await navigator.clipboard.write([
        new ClipboardItem({ "image/png": picture!.blob }),
      ]);
      setSaid("Picture copied. Paste it into Discord or X.");
    } catch {
      setSaid("Your browser blocked the copy. Save the picture instead.");
    }
  }
  function save() {
    const link = document.createElement("a");
    link.href = picture!.url;
    link.download = `${share.file}.png`;
    link.click();
    setSaid("Saved to your downloads.");
  }
  async function words(text: string, done: string) {
    setSaid(
      (await copyText(text)) ? done : `Your browser blocked the copy: ${text}`,
    );
  }

  const actions = [
    canSend && { label: "Share picture", run: send, first: touch },
    canCopy && { label: "Copy picture", run: copy, first: !touch },
    { label: "Save picture", run: save, first: false },
  ]
    .filter((action): action is Exclude<typeof action, false> =>
      Boolean(action),
    )
    .sort((a, b) => Number(b.first) - Number(a.first));

  return (
    <div
      ref={keys}
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
      tabIndex={-1}
      className="kos-cut flex max-h-[calc(100dvh-1.5rem)] flex-col overflow-y-auto overscroll-contain bg-kos-card p-5 text-kos-fg outline-none [--cut:26px] sm:max-h-[calc(100dvh-3rem)] sm:p-7"
    >
      <div className="flex items-start justify-between gap-4">
        <h2
          id={titleId}
          className="text-2xl font-semibold leading-tight tracking-[-0.03em]"
        >
          {share.title}
        </h2>
        <button
          type="button"
          aria-label="Close"
          onClick={onClose}
          className="kos-focus -mr-2 -mt-2 flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-kos-muted transition-colors hover:bg-white/10 hover:text-kos-fg"
        >
          <IconClose />
        </button>
      </div>

      <div
        className="mt-3 w-full shrink-0 self-center overflow-hidden bg-kos-bg"
        style={{
          aspectRatio: share.shape,
          maxWidth: `calc((100dvh - 21rem) * ${share.shape})`,
        }}
      >
        {picture ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={picture.url}
            alt={share.alt}
            className="kos-fade h-full w-full object-contain"
          />
        ) : failed ? (
          <div className="flex h-full flex-col items-center justify-center gap-3 p-4 text-center">
            <p role="alert" className="text-[15px] text-kos-muted">
              Couldn’t make the picture.
            </p>
            <button
              type="button"
              className="kos-btn kos-focus min-h-11"
              onClick={() => setAttempt((value) => value + 1)}
            >
              Try again
            </button>
          </div>
        ) : (
          <span className="kos-bone block h-full w-full" aria-hidden />
        )}
      </div>
      {share.note ? (
        <p className="mt-3 text-sm leading-relaxed text-kos-muted">
          {share.note}
        </p>
      ) : null}

      <div className="mt-4 flex flex-wrap gap-2">
        {actions.map((action, index) => (
          <button
            key={action.label}
            type="button"
            disabled={!picture}
            onClick={() => void action.run()}
            className={`${index === 0 ? "kos-btn-primary" : "kos-btn"} kos-focus min-h-12 flex-1 whitespace-nowrap px-4`}
          >
            {action.label}
          </button>
        ))}
      </div>
      {share.link || share.words ? (
        <div className="mt-1 flex flex-wrap gap-x-6">
          {share.link ? (
            <button
              type="button"
              onClick={() => void words(share.link!, "Link copied.")}
              className="kos-focus min-h-11 rounded-lg text-[15px] font-medium text-kos-muted hover:text-kos-fg"
            >
              Copy link
            </button>
          ) : null}
          {share.words ? (
            <button
              type="button"
              onClick={() => void words(share.words!, "Copied as text.")}
              className="kos-focus min-h-11 rounded-lg text-[15px] font-medium text-kos-muted hover:text-kos-fg"
            >
              Copy as text
            </button>
          ) : null}
        </div>
      ) : null}
      <p
        role="status"
        className={`break-words text-[15px] ${said ? "mt-2" : ""}`}
      >
        {said ?? (picture || failed ? "" : null)}
        {!picture && !failed ? (
          <span className="sr-only">Making the picture</span>
        ) : null}
      </p>
    </div>
  );
}
