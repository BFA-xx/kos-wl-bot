"use client";

import { useEffect, useId, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { HoldButton } from "./HoldButton";
import { usePop } from "./usePop";

export interface HoldQuestion {
  /** The question: "Remove this member?" */
  title: string;
  /** What happens if they do. */
  body?: string;
  /** What holding does, after "Hold to": "remove", "end the raid". */
  action: string;
  /** The way out. "Cancel" unless that could be read two ways. */
  keep?: string;
  /** False for things that can be undone. */
  danger?: boolean;
}

type Open = (question: HoldQuestion, answer: (yes: boolean) => void) => void;
let open: Open | null = null;

/**
 * Asks before something that can't be taken back, and is true once the button
 * has been held. Use it the way you would use `confirm`, with `await`.
 */
export function confirmHold(question: HoldQuestion): Promise<boolean> {
  return new Promise((resolve) => {
    if (open) open(question, resolve);
    else
      resolve(
        window.confirm(
          [question.title, question.body].filter(Boolean).join("\n"),
        ),
      );
  });
}

/** The one dialog `confirmHold` uses. Lives in the root layout. */
export function HoldDialog() {
  const [asked, setAsked] = useState<{
    question: HoldQuestion;
    answer: (yes: boolean) => void;
  } | null>(null);
  const [showing, setShowing] = useState(false);
  const back = useRef<HTMLElement | null>(null);
  const titleId = useId();
  const bodyId = useId();
  const pop = usePop<HTMLDivElement>(showing);

  useEffect(() => {
    open = (question, answer) => {
      back.current = document.activeElement as HTMLElement | null;
      setAsked((last) => {
        last?.answer(false);
        return { question, answer };
      });
      setShowing(true);
    };
    return () => {
      open = null;
    };
  }, []);

  function reply(yes: boolean) {
    asked?.answer(yes);
    setAsked((last) => (last ? { ...last, answer: () => {} } : last));
    setShowing(false);
    back.current?.focus?.();
  }

  if (!asked || !pop.mounted) return null;
  const {
    title,
    body,
    action,
    keep = "Cancel",
    danger = true,
  } = asked.question;
  return createPortal(
    <div
      className="kos-scrim fixed inset-0 z-[170] flex items-end justify-center p-3 sm:items-center"
      data-leaving={pop.leaving || undefined}
      onPointerDown={(event) => {
        if (event.target === event.currentTarget) reply(false);
      }}
    >
      <div
        ref={pop.ref}
        role="alertdialog"
        aria-modal="true"
        // Takes the focus from a click on its text, so Escape still reaches it.
        tabIndex={-1}
        aria-labelledby={titleId}
        aria-describedby={body ? bodyId : undefined}
        data-leaving={pop.leaving || undefined}
        onKeyDown={(event) => {
          event.stopPropagation();
          if (event.key === "Escape") reply(false);
          if (event.key !== "Tab") return;
          const stops =
            event.currentTarget.querySelectorAll<HTMLElement>("button");
          const edge = event.shiftKey ? stops[0] : stops[stops.length - 1];
          if (event.target !== edge) return;
          event.preventDefault();
          (event.shiftKey ? stops[stops.length - 1] : stops[0])?.focus();
        }}
        className="kos-menu kos-cut w-full max-w-md outline-none bg-kos-card p-6 text-kos-fg [--cut:26px] sm:p-7"
      >
        <h2
          id={titleId}
          className="break-words text-2xl font-semibold leading-tight tracking-[-0.03em]"
        >
          {title}
        </h2>
        {body ? (
          <p
            id={bodyId}
            className="mt-2.5 text-[15px] leading-relaxed text-kos-muted"
          >
            {body}
          </p>
        ) : null}
        <div className="mt-6 grid gap-2 sm:grid-cols-[auto_1fr]">
          <button
            type="button"
            autoFocus
            onClick={() => reply(false)}
            className="kos-btn kos-focus min-h-12 px-5 max-sm:order-2"
          >
            {keep}
          </button>
          <HoldButton
            danger={danger}
            onConfirm={() => reply(true)}
            className="min-h-12"
          >
            Hold to {action}
          </HoldButton>
        </div>
      </div>
    </div>,
    document.body,
  );
}
