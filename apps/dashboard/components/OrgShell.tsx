"use client";

import Link from "next/link";
import { useEffect, useState, type ReactNode } from "react";
import { OrgProvider, type OrgClientContext } from "@/lib/org-context";
import { OrgSidebarContent } from "./OrgSidebar";
import { MazliLogo, MazliMark } from "./MazliLogo";
import { ThemePicker } from "./ThemePicker";
import { AnnouncementBanner, type BannerItem } from "./AnnouncementBanner";
import { IconMenu, IconClose, IconSearch, IconChevron } from "./icons";
import { CommandMenu } from "./team/CommandMenu";
import { NotificationsBell } from "./NotificationsBell";
import { LiveColour } from "./live/LiveColour";

export function OrgShell({
  ctx,
  announcements = [],
  children,
}: {
  ctx: OrgClientContext;
  announcements?: BannerItem[];
  children: ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(false);
  const [searching, setSearching] = useState(false);
  const [shortcut, setShortcut] = useState("");

  useEffect(() => {
    if (!open) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = previous;
    };
  }, [open]);

  // ⌘K or Ctrl+K anywhere, and "/" when nothing is being typed.
  useEffect(() => {
    setShortcut(/Mac|iPhone|iPad/u.test(navigator.platform) ? "⌘K" : "Ctrl K");
    const onKey = (event: KeyboardEvent) => {
      const typing =
        event.target instanceof HTMLElement &&
        event.target.closest("input, textarea, select, [contenteditable]");
      const command =
        (event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k";
      const slash =
        event.key === "/" &&
        !typing &&
        !event.metaKey &&
        !event.ctrlKey &&
        // The Collab Hub has a search of its own on this key.
        !document.querySelector("[data-page-search]");
      if (!command && !slash) return;
      event.preventDefault();
      setOpen(false);
      setSearching((value) => (command ? !value : true));
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, []);

  return (
    <OrgProvider value={ctx}>
      <div className="min-h-screen">
        <LiveColour src={ctx.logoUrl} name={ctx.name} level={0} />
        {/* Desktop sidebar */}
        <aside
          className={`fixed inset-y-0 left-0 z-30 hidden border-r border-kos-border px-4 py-5 transition-all duration-300 lg:block ${
            collapsed ? "w-24" : "w-72"
          }`}
        >
          <div
            className={`mb-5 flex items-center gap-3 ${collapsed ? "flex-col" : "justify-between pl-1"}`}
          >
            {collapsed ? <MazliMark lit className="h-7" /> : <MazliLogo />}
            <button
              onClick={() => setCollapsed((v) => !v)}
              className="kos-focus hidden h-9 w-9 items-center justify-center rounded-lg text-kos-muted transition-colors hover:bg-white/[0.06] hover:text-kos-fg lg:inline-flex"
              aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
            >
              <IconChevron
                className={`h-4 w-4 transition-transform ${collapsed ? "-rotate-90" : "rotate-90"}`}
              />
            </button>
          </div>
          <OrgSidebarContent collapsed={collapsed} />
        </aside>

        {/* Mobile drawer */}
        {open ? (
          <div className="fixed inset-0 z-50 lg:hidden">
            <div
              className="absolute inset-0 bg-black/60"
              onClick={() => setOpen(false)}
            />
            <div className="absolute inset-y-0 left-0 flex w-[min(20rem,calc(100vw-1rem))] flex-col border-r border-kos-border bg-kos-bg px-4 py-4">
              <div className="mb-4 flex items-center justify-between gap-3 border-b border-kos-border pb-4">
                <MazliLogo />
                <div className="flex items-center gap-1">
                  <ThemePicker />
                  <button
                    onClick={() => setOpen(false)}
                    className="kos-focus flex h-11 w-11 items-center justify-center rounded-xl text-kos-muted hover:bg-white/[0.05] hover:text-kos-fg"
                    aria-label="Close menu"
                  >
                    <IconClose />
                  </button>
                </div>
              </div>
              <div className="min-h-0 flex-1">
                <OrgSidebarContent onNavigate={() => setOpen(false)} />
              </div>
            </div>
          </div>
        ) : null}

        {/* Main column */}
        <div
          className={`transition-all duration-300 ${collapsed ? "lg:pl-24" : "lg:pl-72"}`}
        >
          <header className="kos-bar sticky top-0 z-20 border-b border-kos-border">
            <div className="mx-auto flex max-w-7xl items-center gap-2 px-3 py-2.5 sm:gap-3 sm:px-6 sm:py-3 lg:px-8">
              <button
                onClick={() => setOpen(true)}
                className="kos-focus flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-kos-muted hover:bg-white/[0.05] hover:text-kos-fg lg:hidden"
                aria-label="Open menu"
              >
                <IconMenu />
              </button>
              <button
                type="button"
                onClick={() => setSearching(true)}
                aria-haspopup="dialog"
                className="kos-focus flex h-11 min-w-0 max-w-md flex-1 items-center gap-2.5 rounded-xl border border-kos-border bg-kos-panel px-3 text-left text-sm text-kos-muted transition-colors hover:border-white/25"
              >
                <IconSearch className="shrink-0" />
                <span className="min-w-0 flex-1 truncate">Search</span>
                <kbd className="hidden font-sans text-xs sm:block">
                  {shortcut}
                </kbd>
              </button>
              <div className="ml-auto flex items-center gap-2">
                <NotificationsBell />
                <Link
                  href="/me"
                  className="kos-btn hidden h-10 px-3 text-xs sm:inline-flex"
                >
                  Member view
                </Link>
                <Link
                  href="/me/profile"
                  className="flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-kos-border bg-kos-card text-xs font-semibold text-kos-fg transition-colors hover:border-white/25"
                  aria-label="Open My Mazli profile"
                  title="My Mazli profile"
                >
                  {ctx.user.avatarUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={ctx.user.avatarUrl}
                      alt=""
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    ctx.user.name.slice(0, 2).toUpperCase()
                  )}
                </Link>
                <div className="hidden sm:block">
                  <ThemePicker />
                </div>
              </div>
            </div>
          </header>

          <main className="mx-auto min-w-0 max-w-7xl px-4 py-5 sm:px-6 sm:py-8 lg:px-8">
            <AnnouncementBanner items={announcements} />
            <div className="kos-fade">{children}</div>
          </main>
        </div>
        {searching ? <CommandMenu onClose={() => setSearching(false)} /> : null}
      </div>
    </OrgProvider>
  );
}
