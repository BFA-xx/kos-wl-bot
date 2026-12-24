"use client";

import useSWR from "swr";
import Link from "next/link";
import { useRef, useState } from "react";
import { usePop } from "./live/usePop";
import { useNow } from "./member/useMemberRaffles";
import { ago } from "@/lib/format";

const fetcher = (u: string) => fetch(u).then((r) => r.json());

interface Item {
  id: string;
  kind: "personal" | "announcement";
  type: string;
  title: string;
  body: string | null;
  link: string | null;
  unread: boolean;
  createdAt: string;
}

export function NotificationsBell() {
  const { data, mutate } = useSWR<{ items: Item[]; unread: number }>(
    "/api/me/notifications",
    fetcher,
    { refreshInterval: 30000 },
  );
  const [open, setOpen] = useState(false);
  const trigger = useRef<HTMLButtonElement>(null);
  const pop = usePop<HTMLDivElement>(open, trigger);
  const unread = data?.unread ?? 0;
  const now = useNow(60_000);

  async function openFeed() {
    setOpen((v) => !v);
    if (!open && unread > 0) {
      await fetch("/api/me/notifications", { method: "POST" });
      mutate();
    }
  }

  return (
    <div className="relative">
      <button
        ref={trigger}
        type="button"
        aria-expanded={open}
        onClick={openFeed}
        className="kos-focus relative flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-kos-muted transition-colors hover:bg-white/[0.05] hover:text-kos-fg"
        aria-label={unread ? `Notifications, ${unread} new` : "Notifications"}
      >
        <svg
          width="18"
          height="18"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.8"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9" />
          <path d="M10.3 21a1.94 1.94 0 0 0 3.4 0" />
        </svg>
        {unread > 0 ? (
          <span className="absolute -right-0.5 -top-0.5 flex h-5 min-w-5 items-center justify-center rounded-full bg-kos-hot px-1 text-xs font-semibold text-kos-bg">
            {unread > 9 ? "9+" : unread}
          </span>
        ) : null}
      </button>

      {pop.mounted ? (
        <>
          {open ? (
            <div
              className="fixed inset-0 z-40"
              onClick={() => setOpen(false)}
            />
          ) : null}
          <div
            ref={pop.ref}
            data-leaving={pop.leaving || undefined}
            onKeyDown={(event) => {
              if (event.key !== "Escape") return;
              setOpen(false);
              trigger.current?.focus();
            }}
            className="kos-menu fixed inset-x-3 top-16 z-50 max-h-[calc(100dvh-5rem)] w-auto overflow-y-auto overscroll-contain rounded-2xl border border-kos-border bg-kos-card p-1.5 text-kos-fg sm:absolute sm:inset-x-auto sm:right-0 sm:top-full sm:mt-2 sm:max-h-[70vh] sm:w-96"
          >
            <h2 className="px-3 pb-2 pt-2.5 text-lg font-semibold">
              Notifications
            </h2>
            {!data || data.items.length === 0 ? (
              <p className="px-3 pb-5 pt-1 text-[15px] text-kos-muted">
                {data
                  ? "Nothing yet. Wins and news from your communities land here."
                  : "Loading…"}
              </p>
            ) : (
              <ul>
                {data.items.map((n) => {
                  const look =
                    "block rounded-xl px-3 py-2.5 text-left transition-colors";
                  const inner = (
                    <>
                      <span className="flex items-baseline gap-2">
                        <span
                          className={`min-w-0 flex-1 text-[15px] ${n.unread ? "font-semibold" : "font-medium"}`}
                        >
                          {n.title}
                        </span>
                        {n.unread ? (
                          <span className="h-2 w-2 shrink-0 rounded-full bg-kos-hot">
                            <span className="sr-only">New</span>
                          </span>
                        ) : null}
                      </span>
                      {n.body ? (
                        <span className="mt-0.5 line-clamp-2 text-sm text-kos-muted">
                          {n.body}
                        </span>
                      ) : null}
                      <span className="mt-0.5 block text-sm text-kos-muted">
                        {n.kind === "announcement" ? "News from Mazli, " : ""}
                        {ago(n.createdAt, now ?? Date.now())}
                      </span>
                    </>
                  );
                  return (
                    <li key={n.id}>
                      {n.link ? (
                        <Link
                          href={n.link}
                          onClick={() => setOpen(false)}
                          className={`kos-focus hover:bg-white/10 ${look}`}
                        >
                          {inner}
                        </Link>
                      ) : (
                        <div className={look}>{inner}</div>
                      )}
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        </>
      ) : null}
    </div>
  );
}
