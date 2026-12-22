"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Crest } from "./Face";
import { usePop } from "./live/usePop";
import { useOrg } from "@/lib/org-context";
import { isOrgNavActive, visibleOrgNav } from "@/lib/org-nav";
import {
  IconGrid,
  IconMegaphone,
  IconTicket,
  IconUsers,
  IconWallet,
  IconChart,
  IconDoc,
  IconGear,
  IconLife,
  IconShield,
  IconLogout,
  IconChevron,
  IconCheck,
  IconPlus,
  IconCard,
  IconTag,
  IconCalendar,
} from "./icons";

const GROUP_ICONS = {
  home: IconGrid,
  raffles: IconTicket,
  community: IconUsers,
  partners: IconTag,
  settings: IconGear,
};

/** Icons for the narrow sidebar, where every page is one icon. */
const PAGE_ICONS: Record<string, typeof IconGrid> = {
  dashboard: IconGrid,
  analytics: IconChart,
  reports: IconDoc,
  raffles: IconTicket,
  calendar: IconCalendar,
  tasks: IconCheck,
  wallets: IconWallet,
  "team-wallet-pool": IconWallet,
  participants: IconUsers,
  points: IconChart,
  rewards: IconCard,
  raids: IconUsers,
  campaigns: IconMegaphone,
  collabs: IconTag,
  settings: IconGear,
  team: IconUsers,
  support: IconLife,
};

export function OrgSidebarContent({
  onNavigate,
  collapsed = false,
}: {
  onNavigate?: () => void;
  collapsed?: boolean;
}) {
  const org = useOrg();
  const pathname = usePathname();
  const base = `/${org.slug}`;
  const isActive = (seg: string) => isOrgNavActive(pathname, org.slug, seg);
  const groups = visibleOrgNav(org);
  const row =
    "kos-focus flex min-h-11 items-center gap-3 rounded-xl px-3 text-[15px] font-medium transition-colors";
  const idle = "text-kos-muted hover:bg-white/[0.05] hover:text-kos-fg";

  return (
    <div className="flex h-full flex-col">
      <OrgSwitcher onNavigate={onNavigate} collapsed={collapsed} />

      {collapsed ? (
        <nav className="mt-6 flex flex-1 flex-col gap-1 overflow-y-auto">
          {groups
            .flatMap((group) => group.items)
            .map(({ seg, label }) => {
              const Icon = PAGE_ICONS[seg] ?? IconGrid;
              const active = isActive(seg);
              return (
                <Link
                  key={seg}
                  href={`${base}/${seg}`}
                  onClick={onNavigate}
                  aria-label={label}
                  aria-current={active ? "page" : undefined}
                  title={label}
                  className={`${row} justify-center ${
                    active ? "bg-kos-card text-kos-fg" : idle
                  }`}
                >
                  <Icon className="shrink-0" />
                </Link>
              );
            })}
        </nav>
      ) : (
        <nav className="mt-6 flex flex-1 flex-col gap-1 overflow-y-auto">
          {groups.map((group) => {
            const Icon = GROUP_ICONS[group.id];
            const open = group.items.some((item) => isActive(item.seg));
            const only = group.items.length === 1;
            return (
              <div key={group.id}>
                <Link
                  href={`${base}/${group.items[0]!.seg}`}
                  // A group with more pages stays in view when it opens.
                  onClick={only || open ? onNavigate : undefined}
                  aria-current={only && open ? "page" : undefined}
                  className={`${row} ${open ? "bg-kos-card text-kos-fg" : idle}`}
                >
                  <Icon className="shrink-0" />
                  <span className="truncate">{group.label}</span>
                </Link>
                {open && !only ? (
                  <div className="my-1 flex flex-col">
                    {group.items.map(({ seg, label }) => {
                      const active = isActive(seg);
                      return (
                        <Link
                          key={seg}
                          href={`${base}/${seg}`}
                          onClick={onNavigate}
                          aria-current={active ? "page" : undefined}
                          className={`kos-focus flex min-h-10 items-center rounded-lg pl-[2.6rem] pr-3 text-[15px] transition-colors ${
                            active
                              ? "font-semibold text-kos-fg"
                              : "text-kos-muted hover:text-kos-fg"
                          }`}
                        >
                          <span className="truncate">{label}</span>
                        </Link>
                      );
                    })}
                  </div>
                ) : null}
              </div>
            );
          })}
        </nav>
      )}

      <div className="mt-4 space-y-1 border-t border-kos-border pt-4">
        {org.isSuperAdmin ? (
          <Link
            href="/admin"
            onClick={onNavigate}
            className={`${row} ${idle} ${collapsed ? "justify-center" : ""}`}
            aria-label="Admin"
            title={collapsed ? "Admin" : undefined}
          >
            <IconShield className="shrink-0" />
            {collapsed ? null : "Admin"}
          </Link>
        ) : null}
        <form action="/api/auth/logout" method="post">
          <button
            className={`w-full ${row} ${idle} ${collapsed ? "justify-center" : ""}`}
            aria-label="Sign out"
            title={collapsed ? "Sign out" : undefined}
          >
            <IconLogout className="shrink-0" />
            {collapsed ? null : "Sign out"}
          </button>
        </form>
      </div>
    </div>
  );
}

function OrgSwitcher({
  onNavigate,
  collapsed = false,
}: {
  onNavigate?: () => void;
  collapsed?: boolean;
}) {
  const org = useOrg();
  const [open, setOpen] = useState(false);
  const button = useRef<HTMLButtonElement>(null);
  const pop = usePop<HTMLDivElement>(open, button);
  const menu = pop.ref;

  useEffect(() => {
    if (!open) return;
    const close = () => setOpen(false);
    const inside = (target: EventTarget | null) =>
      Boolean(
        menu.current?.contains(target as Node) ||
        button.current?.contains(target as Node),
      );
    const away = (event: Event) => {
      if (!inside(event.target)) close();
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      close();
      button.current?.focus();
    };
    document.addEventListener("pointerdown", away);
    window.addEventListener("scroll", away, true);
    window.addEventListener("resize", close);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("pointerdown", away);
      window.removeEventListener("scroll", away, true);
      window.removeEventListener("resize", close);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open, menu]);

  const line =
    "kos-focus flex min-h-11 items-center gap-3 rounded-xl px-2 text-[15px] font-medium transition-colors hover:bg-white/10";
  return (
    <div className="relative">
      <button
        ref={button}
        type="button"
        onClick={() => setOpen((value) => !value)}
        aria-expanded={open}
        aria-label={`${org.name}, change community`}
        className={`kos-focus flex min-h-14 w-full items-center gap-3 rounded-xl px-2 text-left transition-colors hover:bg-white/[0.05] ${collapsed ? "justify-center" : ""}`}
        title={collapsed ? org.name : undefined}
      >
        <Crest
          name={org.name}
          src={org.logoUrl}
          className="h-10 w-10 [--cut:8px]"
        />
        {collapsed ? null : (
          <>
            <span className="min-w-0 flex-1 truncate font-semibold">
              {org.name}
            </span>
            <IconChevron
              className={`shrink-0 text-kos-muted transition-transform ${open ? "rotate-180" : ""}`}
            />
          </>
        )}
      </button>

      {pop.mounted ? (
        <div
          ref={menu}
          data-leaving={pop.leaving || undefined}
          className={`kos-menu absolute top-full z-40 mt-1.5 rounded-2xl border border-kos-border bg-kos-card p-1.5 ${collapsed ? "left-0 w-72" : "left-0 right-0"}`}
        >
          <ul className="max-h-60 overflow-y-auto overscroll-contain">
            {org.orgs.map((o) => (
              <li key={o.slug}>
                <Link
                  href={`/${o.slug}/dashboard`}
                  aria-current={o.slug === org.slug ? "true" : undefined}
                  onClick={() => {
                    setOpen(false);
                    onNavigate?.();
                  }}
                  className={line}
                >
                  <Crest
                    name={o.name}
                    src={o.logoUrl}
                    className="h-8 w-8 [--cut:6px]"
                  />
                  <span className="min-w-0 flex-1 truncate">{o.name}</span>
                  {o.slug === org.slug ? (
                    <IconCheck className="shrink-0 text-kos-primary" />
                  ) : null}
                </Link>
              </li>
            ))}
          </ul>
          <Link
            href="/onboarding"
            onClick={() => setOpen(false)}
            className={`${line} text-kos-muted hover:text-kos-fg`}
          >
            <span className="flex h-8 w-8 shrink-0 items-center justify-center">
              <IconPlus />
            </span>
            New community
          </Link>
        </div>
      ) : null}
    </div>
  );
}
