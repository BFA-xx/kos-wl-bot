"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import { ThemePicker } from "./ThemePicker";
import {
  IconGrid,
  IconUsers,
  IconCard,
  IconChart,
  IconServer,
  IconDoc,
  IconShield,
  IconMegaphone,
  IconMenu,
  IconClose,
  IconLogout,
} from "./icons";

const NAV = [
  { href: "/admin", label: "Communities", Icon: IconGrid, exact: true },
  { href: "/admin/users", label: "Users", Icon: IconUsers },
  { href: "/admin/subscriptions", label: "Subscriptions", Icon: IconCard },
  { href: "/admin/revenue", label: "Revenue", Icon: IconChart },
  { href: "/admin/health", label: "Server health", Icon: IconServer },
  { href: "/admin/x-costs", label: "X costs", Icon: IconChart },
  { href: "/admin/x-links", label: "X links", Icon: IconUsers },
  { href: "/admin/logs", label: "Logs", Icon: IconDoc },
  { href: "/admin/flags", label: "Feature flags", Icon: IconShield },
  { href: "/admin/announcements", label: "Announcements", Icon: IconMegaphone },
];

export function AdminShell({
  user,
  children,
}: {
  user: { name: string; avatarUrl: string | null };
  children: ReactNode;
}) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const active = (href: string, exact?: boolean) =>
    exact ? pathname === href : pathname.startsWith(href);

  useEffect(() => {
    if (!open) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = previous;
    };
  }, [open]);

  const Sidebar = ({ onNavigate }: { onNavigate?: () => void }) => (
    <div className="flex h-full flex-col">
      <div className="mb-8 flex items-center gap-3 px-2">
        <div className="kos-cut flex h-11 w-11 items-center justify-center bg-kos-hot text-kos-bg [--cut:9px]">
          <IconShield />
        </div>
        <div className="leading-tight">
          <div className="font-semibold">Mazli admin</div>
          <div className="text-sm text-kos-muted">Every community</div>
        </div>
      </div>
      <nav className="flex min-h-0 flex-1 flex-col gap-0.5 overflow-y-auto">
        {NAV.map(({ href, label, Icon, exact }) => {
          const a = active(href, exact);
          return (
            <Link
              key={href}
              href={href}
              onClick={onNavigate}
              aria-current={a ? "page" : undefined}
              className={`kos-focus group flex min-h-11 items-center gap-3 rounded-xl px-3 text-[15px] font-medium transition-colors ${
                a
                  ? "bg-kos-card text-kos-fg"
                  : "text-kos-muted hover:bg-white/[0.05] hover:text-kos-fg"
              }`}
            >
              <Icon
                className={
                  a ? "text-kos-fg" : "text-kos-muted group-hover:text-kos-fg"
                }
              />
              {label}
            </Link>
          );
        })}
      </nav>
      <div className="mt-4 space-y-2 border-t border-kos-border pt-4">
        <Link
          href="/"
          onClick={onNavigate}
          className="kos-focus flex min-h-11 items-center gap-3 rounded-xl px-3 text-[15px] font-medium text-kos-muted hover:bg-white/[0.05] hover:text-kos-fg"
        >
          <IconGrid className="text-kos-muted" /> Back to app
        </Link>
        <form action="/api/auth/logout" method="post">
          <button className="kos-focus flex min-h-11 w-full items-center gap-3 rounded-xl px-3 text-[15px] font-medium text-kos-muted hover:bg-white/[0.05] hover:text-kos-fg">
            <IconLogout className="text-kos-muted" /> Sign out
          </button>
        </form>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen">
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 border-r border-kos-border px-4 py-6 lg:block">
        <Sidebar />
      </aside>

      {open ? (
        <div className="fixed inset-0 z-50 lg:hidden">
          <div
            className="absolute inset-0 bg-black/60"
            onClick={() => setOpen(false)}
          />
          <div className="absolute inset-y-0 left-0 w-[min(18rem,calc(100vw-1rem))] border-r border-kos-border bg-kos-bg px-4 py-6">
            <button
              onClick={() => setOpen(false)}
              className="absolute right-3 top-3 flex h-11 w-11 items-center justify-center rounded-xl text-kos-muted hover:bg-kos-fg/5"
              aria-label="Close"
            >
              <IconClose />
            </button>
            <Sidebar onNavigate={() => setOpen(false)} />
          </div>
        </div>
      ) : null}

      <div className="lg:pl-64">
        <header className="kos-bar sticky top-0 z-20 border-b border-kos-border">
          <div className="mx-auto flex max-w-7xl items-center gap-3 px-4 py-3 sm:px-6 lg:px-8">
            <button
              onClick={() => setOpen(true)}
              className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-kos-muted hover:bg-kos-fg/5 lg:hidden"
              aria-label="Menu"
            >
              <IconMenu />
            </button>
            <span className="text-[15px] font-semibold text-kos-hot">
              You’re in the Mazli admin
            </span>
            <div className="ml-auto flex items-center gap-2">
              <ThemePicker />
              <span className="hidden text-[15px] text-kos-muted sm:block">
                {user.name}
              </span>
            </div>
          </div>
        </header>
        <main className="mx-auto min-w-0 max-w-7xl px-4 py-5 sm:px-6 sm:py-6 lg:px-8">
          <div className="kos-fade">{children}</div>
        </main>
      </div>
    </div>
  );
}
