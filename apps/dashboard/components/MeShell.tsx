"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode, SVGProps } from "react";
import {
  ME_NAV,
  activeMeTab,
  isMePageActive,
  isRaffleScreen,
  type MeTabId,
} from "@/lib/me-nav";
import { MazliLogo } from "./MazliLogo";
import { ThemePicker } from "./ThemePicker";
import { NotificationsBell } from "./NotificationsBell";
import { useSlidingMark } from "./live/useSlidingMark";
import { IconBolt, IconHome, IconLogout, IconTicket, IconUser } from "./icons";

const TAB_ICONS: Record<
  MeTabId,
  (props: SVGProps<SVGSVGElement>) => ReactNode
> = {
  home: IconHome,
  raffles: IconTicket,
  earn: IconBolt,
  profile: IconUser,
};

export function MeShell({
  user,
  children,
}: {
  user: { name: string; avatarUrl: string | null };
  children: ReactNode;
}) {
  const pathname = usePathname();
  const tab = activeMeTab(pathname);
  const raffleScreen = isRaffleScreen(pathname);
  const pages = tab && tab.pages.length > 1 && !raffleScreen ? tab.pages : [];

  const top = useSlidingMark<HTMLElement>(tab?.id ?? "");
  const sub = useSlidingMark<HTMLElement>(pathname);
  const thumb = useSlidingMark<HTMLElement>(tab?.id ?? "");

  return (
    <div className="min-h-screen">
      <header
        className={`kos-bar sticky top-0 z-20 border-b border-kos-border ${raffleScreen ? "hidden md:block" : ""}`}
      >
        <div className="mx-auto flex h-16 w-full max-w-[1360px] items-center gap-6 px-4 sm:px-6 lg:px-8">
          <Link
            href="/me"
            className="kos-focus flex h-11 shrink-0 items-center"
          >
            <MazliLogo />
          </Link>

          <nav
            ref={top.row}
            aria-label="Main"
            className="relative hidden h-full items-center gap-7 md:flex"
          >
            <Mark at={top.mark} className="-bottom-px" />
            {ME_NAV.map((item) => {
              const current = item.id === tab?.id;
              return (
                <Link
                  key={item.id}
                  href={item.pages[0]!.href}
                  aria-current={current ? "true" : undefined}
                  data-current={current || undefined}
                  className={`kos-focus flex h-11 items-center text-[15px] font-medium transition-colors ${
                    current ? "text-kos-fg" : "text-kos-muted hover:text-kos-fg"
                  }`}
                >
                  {item.label}
                </Link>
              );
            })}
          </nav>

          <div className="ml-auto flex items-center gap-2">
            <NotificationsBell />
            <ThemePicker />
            <Link
              href="/"
              className="kos-btn hidden md:inline-flex"
              title="Open your team dashboards"
            >
              Team dashboard
            </Link>
            <Link
              href="/me/profile"
              aria-label={`${user.name}, open your profile`}
              className="kos-focus hidden h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-kos-border bg-kos-card text-xs font-semibold md:flex"
            >
              {user.avatarUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={user.avatarUrl}
                  alt=""
                  className="h-full w-full object-cover"
                />
              ) : (
                user.name.slice(0, 2).toUpperCase()
              )}
            </Link>
            <form
              action="/api/auth/logout"
              method="post"
              className="hidden md:block"
            >
              <button
                className="kos-focus flex h-10 w-10 items-center justify-center rounded-xl text-kos-muted hover:text-kos-fg"
                aria-label="Sign out"
                title="Sign out"
              >
                <IconLogout />
              </button>
            </form>
          </div>
        </div>
      </header>

      <main
        className={`mx-auto w-full min-w-0 max-w-[1360px] px-4 sm:px-6 lg:px-8 ${
          raffleScreen
            ? "pb-36 md:pb-16 md:pt-8"
            : "pb-28 pt-5 sm:pt-8 md:pb-16"
        }`}
      >
        {pages.length > 0 ? (
          <nav
            ref={sub.row}
            aria-label={tab!.label}
            className="relative mb-6 flex gap-6 overflow-x-auto border-b border-kos-border"
          >
            <Mark at={sub.mark} className="bottom-0" />
            {pages.map((page) => {
              const current = isMePageActive(pathname, page.href);
              return (
                <Link
                  key={page.href}
                  href={page.href}
                  aria-current={current ? "page" : undefined}
                  data-current={current || undefined}
                  className={`flex min-h-11 shrink-0 items-center text-[15px] font-medium transition-colors ${
                    current ? "text-kos-fg" : "text-kos-muted hover:text-kos-fg"
                  }`}
                >
                  {page.label}
                </Link>
              );
            })}
          </nav>
        ) : null}
        {/* The fade would pin a raffle's action bar to the page, not the screen. */}
        <div className={raffleScreen ? undefined : "kos-fade"}>{children}</div>
      </main>

      {raffleScreen ? null : (
        <nav
          ref={thumb.row}
          aria-label="Main"
          className="kos-bar fixed inset-x-0 bottom-0 z-20 flex border-t border-kos-border px-2 pb-[env(safe-area-inset-bottom)] md:hidden"
        >
          {thumb.mark ? (
            <span
              aria-hidden
              className="kos-cut absolute left-0 top-1.5 h-8 w-16 bg-kos-primary transition-transform duration-[420ms] ease-[cubic-bezier(0.3,1.35,0.45,1)] [--cut:8px]"
              style={{
                transform: `translateX(${thumb.mark.left + thumb.mark.width / 2 - 32}px)`,
              }}
            />
          ) : null}
          {ME_NAV.map((item) => {
            const Icon = TAB_ICONS[item.id];
            const current = item.id === tab?.id;
            return (
              <Link
                key={item.id}
                href={item.pages[0]!.href}
                aria-current={current ? "true" : undefined}
                data-current={current || undefined}
                className={`relative flex min-h-[64px] flex-1 flex-col items-center gap-1.5 pt-2.5 text-[13px] ${
                  current
                    ? "font-semibold text-kos-fg"
                    : "font-medium text-kos-muted"
                }`}
              >
                <span
                  className={`transition-colors duration-200 ${current && thumb.mark ? "text-kos-on" : ""}`}
                >
                  <Icon width={24} height={24} />
                </span>
                {item.label}
              </Link>
            );
          })}
        </nav>
      )}
    </div>
  );
}

/** The line that slides to the page you are on. */
function Mark({
  at,
  className,
}: {
  at: { left: number; width: number } | null;
  className: string;
}) {
  if (!at) return null;
  return (
    <span
      aria-hidden
      className={`absolute left-0 h-[3px] bg-kos-primary transition-[transform,width] duration-300 ease-[cubic-bezier(0.2,0.9,0.3,1.1)] ${className}`}
      style={{ width: at.width, transform: `translateX(${at.left}px)` }}
    />
  );
}
