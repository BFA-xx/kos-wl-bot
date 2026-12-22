"use client";

import { useEffect, useRef, useState } from "react";
import {
  DEFAULT_THEME,
  THEMES,
  THEME_STORAGE_KEY,
  applyTheme,
  resolveTheme,
  type ThemeId,
} from "@/lib/themes";
import { paintLive } from "@/lib/live-paint";
import { IconCheck } from "./icons";
import { usePop } from "./live/usePop";

function savedTheme(): ThemeId {
  try {
    return resolveTheme(localStorage.getItem(THEME_STORAGE_KEY));
  } catch {
    return DEFAULT_THEME;
  }
}

/** The Live one shows four colours, since it is never just one. */
function Swatch({ theme }: { theme: (typeof THEMES)[number] }) {
  const [back, front] = theme.swatch;
  return (
    <span
      aria-hidden
      className="block h-5 w-5 shrink-0 border border-kos-muted [border-radius:3px]"
      style={{
        background:
          theme.id === "live"
            ? "conic-gradient(#1f4fff 0 25%, #ff5c39 0 50%, #ffcb3d 0 75%, #14875f 0)"
            : `linear-gradient(135deg, ${back} 50%, ${front} 50%)`,
      }}
    />
  );
}

function show(theme: ThemeId) {
  applyTheme(document.documentElement, theme);
  paintLive();
}

export function ThemePicker() {
  const [open, setOpen] = useState(false);
  const [theme, setTheme] = useState<ThemeId>(DEFAULT_THEME);
  const root = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const pop = usePop<HTMLDivElement>(open, trigger);
  // Kept here too, for browsers that don't let the page save it.
  const chosen = useRef<ThemeId>(DEFAULT_THEME);

  useEffect(() => {
    // Also puts the saved theme back after a visit to an always-dark page.
    const sync = () => {
      const next = savedTheme();
      show(next);
      setTheme(next);
      chosen.current = next;
    };
    sync();
    window.addEventListener("storage", sync);
    return () => window.removeEventListener("storage", sync);
  }, []);

  // Pointing at a theme tries it on; this puts the chosen one back.
  useEffect(() => {
    if (open) return () => show(chosen.current);
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (event: PointerEvent) => {
      if (!root.current?.contains(event.target as Node)) setOpen(false);
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      setOpen(false);
      trigger.current?.focus();
    };
    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  function toggle() {
    // Another picker on the page may have changed it since this one mounted.
    const now = resolveTheme(
      document.documentElement.getAttribute("data-theme"),
    );
    setTheme(now);
    chosen.current = now;
    setOpen((value) => !value);
  }

  function choose(next: ThemeId) {
    try {
      localStorage.setItem(THEME_STORAGE_KEY, next);
    } catch {
      /* private mode: the theme lasts until the page is closed */
    }
    chosen.current = next;
    show(next);
    setTheme(next);
    setOpen(false);
    trigger.current?.focus();
  }

  const current = THEMES.find((item) => item.id === theme) ?? THEMES[0];

  return (
    <div ref={root} className="relative">
      <button
        ref={trigger}
        type="button"
        onClick={toggle}
        aria-label={`Theme: ${current.label}`}
        aria-expanded={open}
        title="Change theme"
        className="kos-focus flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-kos-border bg-kos-card transition-colors hover:border-white/25"
      >
        <Swatch theme={current} />
      </button>
      {pop.mounted ? (
        <div
          ref={pop.ref}
          data-leaving={pop.leaving || undefined}
          role="group"
          aria-label="Theme"
          onPointerLeave={() => show(chosen.current)}
          className="kos-menu absolute right-0 top-full z-50 mt-1.5 w-60 rounded-2xl border border-kos-border bg-kos-card p-1"
        >
          {THEMES.map((item) => (
            <button
              key={item.id}
              type="button"
              aria-pressed={item.id === theme}
              onClick={() => choose(item.id)}
              onPointerEnter={(event) => {
                if (event.pointerType === "mouse") show(item.id);
              }}
              className="kos-focus flex min-h-11 w-full items-center gap-3 rounded-lg px-2.5 text-left text-sm font-medium text-kos-fg hover:bg-white/[0.08]"
            >
              <Swatch theme={item} />
              <span className="flex-1 py-1.5">
                {item.label}
                {item.id === "live" ? (
                  <span className="block text-[13px] font-normal leading-snug text-kos-muted">
                    Follows the artwork
                  </span>
                ) : null}
              </span>
              {item.id === theme ? <IconCheck /> : null}
            </button>
          ))}
        </div>
      ) : null}
    </div>
  );
}
