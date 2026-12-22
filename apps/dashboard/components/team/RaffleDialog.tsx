"use client";

import { useEffect, useId, useRef, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { IconClose } from "@/components/icons";
import { WorkButton } from "@/components/live/WorkButton";
import { usePop } from "@/components/live/usePop";

/** The builder's steps on one sheet, over the page they were opened from. */
export function RaffleDialog({
  title,
  subtitle,
  action,
  busyLabel,
  busy,
  ready,
  untouched,
  message,
  onSubmit,
  onClose,
  children,
}: {
  title: string;
  subtitle: string;
  /** The words on the button: "Save changes". */
  action: string;
  busyLabel: string;
  busy: boolean;
  /** False while what the form needs is still loading. */
  ready: boolean;
  /** Escape closes the sheet only while nothing typed would be lost. */
  untouched: boolean;
  message: string | null;
  onSubmit: () => void;
  onClose: () => void;
  children: ReactNode;
}) {
  const titleId = useId();
  const pop = usePop<HTMLFormElement>(true);
  const back = useRef<HTMLElement | null>(null);
  const sheet = pop.ref;

  useEffect(() => {
    back.current = document.activeElement as HTMLElement | null;
    sheet.current?.focus({ preventScroll: true });
    // Only the sheet scrolls while it is open.
    const before = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = before;
      back.current?.focus?.({ preventScroll: true });
    };
  }, [sheet]);

  function onKey(event: React.KeyboardEvent) {
    if (event.key === "Escape" && untouched && !busy) return onClose();
    if (event.key !== "Tab") return;
    const stops = [
      ...(sheet.current?.querySelectorAll<HTMLElement>(
        "a[href], button:not(:disabled), input:not(:disabled):not([type=file]), select:not(:disabled), textarea:not(:disabled)",
      ) ?? []),
    ].filter((element) => element.offsetParent !== null);
    const first = stops[0];
    const last = stops[stops.length - 1];
    const now = document.activeElement;
    if (event.shiftKey && (now === first || now === sheet.current)) {
      event.preventDefault();
      last?.focus();
    } else if (!event.shiftKey && now === last) {
      event.preventDefault();
      first?.focus();
    }
  }

  return createPortal(
    <div className="kos-scrim fixed inset-0 z-[100] overflow-y-auto overscroll-contain">
      <div className="flex min-h-full items-start justify-center sm:p-6">
        <form
          ref={sheet}
          noValidate
          role="dialog"
          aria-modal="true"
          aria-labelledby={titleId}
          tabIndex={-1}
          onKeyDown={onKey}
          onSubmit={(event) => {
            event.preventDefault();
            onSubmit();
          }}
          className="kos-menu min-h-dvh w-full max-w-3xl bg-kos-bg px-4 text-kos-fg focus:outline-none sm:my-6 sm:min-h-0 sm:rounded-3xl sm:border sm:border-kos-border sm:px-8"
        >
          <header className="sticky top-0 z-20 -mx-4 flex items-start justify-between gap-4 bg-kos-bg px-4 pb-4 pt-5 sm:-mx-8 sm:rounded-t-3xl sm:px-8 sm:pt-7">
            <div className="min-w-0">
              <h2
                id={titleId}
                className="break-words text-2xl font-semibold leading-tight tracking-[-0.035em] sm:text-4xl"
              >
                {title}
              </h2>
              <p className="mt-1.5 text-[15px] text-kos-muted">{subtitle}</p>
            </div>
            <button
              type="button"
              aria-label="Close"
              onClick={onClose}
              className="kos-focus -mr-2 flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-kos-muted transition-colors hover:bg-white/10 hover:text-kos-fg"
            >
              <IconClose />
            </button>
          </header>

          {children}

          <footer className="sticky bottom-0 z-20 -mx-4 mt-8 border-t border-kos-border bg-kos-bg px-4 pb-[calc(12px+env(safe-area-inset-bottom))] pt-3 sm:-mx-8 sm:rounded-b-3xl sm:px-8 sm:pb-5 sm:pt-4">
            {message ? (
              <p role="alert" className="mb-2.5 text-[15px] text-kos-warn">
                {message}
              </p>
            ) : null}
            <div className="flex gap-3 sm:justify-end">
              <button
                type="button"
                onClick={onClose}
                className="kos-btn kos-focus min-h-12 px-5"
              >
                Cancel
              </button>
              <WorkButton
                type="submit"
                data-magnetic
                busy={busy}
                failed={Boolean(message)}
                busyLabel={busyLabel}
                disabled={!ready}
                className="kos-btn-primary kos-focus min-h-12 flex-1 text-[15px] sm:flex-none sm:px-6"
              >
                {action}
              </WorkButton>
            </div>
          </footer>
        </form>
      </div>
    </div>,
    document.body,
  );
}

/** One of the builder's steps, under its own name. */
export function DialogPart({
  title,
  children,
}: {
  title: string;
  children: ReactNode;
}) {
  return (
    <section className="border-t border-kos-border py-7">
      <h2 className="mb-5 text-lg font-semibold">{title}</h2>
      <div className="space-y-6">{children}</div>
    </section>
  );
}
