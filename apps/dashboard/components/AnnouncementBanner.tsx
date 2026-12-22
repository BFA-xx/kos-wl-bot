"use client";

import { useEffect, useState } from "react";
import { IconClose } from "./icons";

export interface BannerItem {
  id: string;
  title: string;
  body: string;
  level: string;
}

const TITLE: Record<string, string> = {
  WARNING: "text-kos-warn",
  CRITICAL: "text-kos-bad",
};

const KEY = "kos-dismissed-announcements";

export function AnnouncementBanner({ items }: { items: BannerItem[] }) {
  const [dismissed, setDismissed] = useState<string[]>([]);

  useEffect(() => {
    try {
      setDismissed(JSON.parse(localStorage.getItem(KEY) ?? "[]"));
    } catch {
      /* ignore */
    }
  }, []);

  function dismiss(id: string) {
    const next = [...dismissed, id];
    setDismissed(next);
    try {
      localStorage.setItem(KEY, JSON.stringify(next));
    } catch {
      /* ignore */
    }
  }

  const visible = items.filter((i) => !dismissed.includes(i.id));
  if (visible.length === 0) return null;

  return (
    <div className="mb-7 space-y-2">
      {visible.map((a) => (
        <div
          key={a.id}
          className="flex items-start gap-3 rounded-2xl bg-kos-card py-2 pl-4 pr-2 text-[15px]"
        >
          <div className="min-w-0 flex-1 py-2">
            <p className={`font-semibold ${TITLE[a.level] ?? ""}`}>{a.title}</p>
            <p className="text-kos-muted">{a.body}</p>
          </div>
          <button
            type="button"
            onClick={() => dismiss(a.id)}
            className="kos-focus flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-kos-muted transition-colors hover:bg-white/10 hover:text-kos-fg"
            aria-label={`Hide “${a.title}”`}
          >
            <IconClose />
          </button>
        </div>
      ))}
    </div>
  );
}
