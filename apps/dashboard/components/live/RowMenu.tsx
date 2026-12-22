"use client";

import Link from "next/link";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { usePop } from "./usePop";

export interface MenuChoice {
  label: string;
  onSelect?: () => void;
  href?: string;
  /** The address is a file to save, not a page. */
  download?: boolean;
  danger?: boolean;
  disabled?: boolean;
}

/** The three dots at the end of a row. The menu grows out of them. */
export function RowMenu({
  label,
  items,
  className = "",
}: {
  /** What the dots are for: "Actions for Low Orbit". */
  label: string;
  items: (MenuChoice | false | null | undefined)[];
  className?: string;
}) {
  const [open, setOpen] = useState(false);
  const button = useRef<HTMLButtonElement>(null);
  const pop = usePop<HTMLDivElement>(open, button);
  const [place, setPlace] = useState({ left: 0, top: 0 });
  const menu = pop.ref;
  const choices = items.filter((item): item is MenuChoice => Boolean(item));

  useLayoutEffect(() => {
    if (!open || !button.current || !menu.current) return;
    const at = button.current.getBoundingClientRect();
    const { offsetWidth: width, offsetHeight: height } = menu.current;
    const below = at.bottom + 8 + height < window.innerHeight - 8;
    setPlace({
      left: Math.max(
        12,
        Math.min(at.right - width, window.innerWidth - width - 12),
      ),
      top: below ? at.bottom + 8 : Math.max(8, at.top - height - 8),
    });
  }, [open, menu]);

  useEffect(() => {
    if (!open) return;
    menu.current
      ?.querySelector<HTMLElement>("[role=menuitem]:not(:disabled)")
      ?.focus({ preventScroll: true });
    const away = (event: Event) => {
      const target = event.target as Node;
      if (!menu.current?.contains(target) && !button.current?.contains(target))
        setOpen(false);
    };
    const close = () => setOpen(false);
    document.addEventListener("pointerdown", away);
    window.addEventListener("resize", close);
    window.addEventListener("scroll", close, true);
    return () => {
      document.removeEventListener("pointerdown", away);
      window.removeEventListener("resize", close);
      window.removeEventListener("scroll", close, true);
    };
  }, [open, menu]);

  function onKey(event: React.KeyboardEvent) {
    if (event.key === "Escape" || event.key === "Tab") {
      if (event.key === "Escape") event.preventDefault();
      setOpen(false);
      button.current?.focus();
      return;
    }
    const step =
      event.key === "ArrowDown" ? 1 : event.key === "ArrowUp" ? -1 : 0;
    if (!step) return;
    event.preventDefault();
    const all = [
      ...(menu.current?.querySelectorAll<HTMLElement>(
        "[role=menuitem]:not(:disabled)",
      ) ?? []),
    ];
    const now = all.indexOf(document.activeElement as HTMLElement);
    all[(now + step + all.length) % all.length]?.focus();
  }

  if (choices.length === 0) return null;
  const look = (danger?: boolean) =>
    `flex min-h-11 w-full items-center rounded-xl px-3 text-left text-[15px] font-medium transition-colors focus:outline-none disabled:opacity-50 ${
      danger
        ? "text-kos-bad hover:bg-kos-bad/15 focus-visible:bg-kos-bad/15"
        : "hover:bg-white/10 focus-visible:bg-white/10"
    }`;
  return (
    <>
      <button
        ref={button}
        type="button"
        aria-label={label}
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => setOpen(!open)}
        className={`kos-focus inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-kos-muted transition-colors hover:bg-white/10 hover:text-kos-fg ${open ? "bg-white/10 text-kos-fg" : ""} ${className}`}
      >
        <svg width="20" height="20" viewBox="0 0 20 20" aria-hidden>
          <g fill="currentColor">
            <circle cx="4" cy="10" r="1.7" />
            <circle cx="10" cy="10" r="1.7" />
            <circle cx="16" cy="10" r="1.7" />
          </g>
        </svg>
      </button>
      {pop.mounted
        ? createPortal(
            <div
              ref={menu}
              role="menu"
              aria-label={label}
              data-leaving={pop.leaving || undefined}
              onKeyDown={onKey}
              style={place}
              className="kos-menu fixed z-[130] min-w-52 max-w-[calc(100vw-24px)] rounded-2xl border border-kos-border bg-kos-card p-1.5"
            >
              {choices.map((item) =>
                item.href && !item.disabled ? (
                  item.download ? (
                    <a
                      key={item.label}
                      role="menuitem"
                      href={item.href}
                      onClick={() => setOpen(false)}
                      className={look(item.danger)}
                    >
                      {item.label}
                    </a>
                  ) : (
                    <Link
                      key={item.label}
                      role="menuitem"
                      href={item.href}
                      onClick={() => setOpen(false)}
                      className={look(item.danger)}
                    >
                      {item.label}
                    </Link>
                  )
                ) : (
                  <button
                    key={item.label}
                    type="button"
                    role="menuitem"
                    disabled={item.disabled}
                    onClick={() => {
                      setOpen(false);
                      button.current?.focus({ preventScroll: true });
                      item.onSelect?.();
                    }}
                    className={look(item.danger)}
                  >
                    {item.label}
                  </button>
                ),
              )}
            </div>,
            document.body,
          )
        : null}
    </>
  );
}
