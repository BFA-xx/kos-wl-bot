"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { Segmented } from "@/components/ui";

export interface SettingsPart {
  key: string;
  label: string;
  title: string;
  about: string;
  body: ReactNode;
}

/**
 * The settings, one part at a time. Each part has its own address (#servers).
 * A part stays in place once it was opened, so half-typed changes survive a
 * look at another one.
 */
export function SettingsParts({ parts }: { parts: SettingsPart[] }) {
  const [open, setOpen] = useState(parts[0]!.key);
  const [seen, setSeen] = useState<string[]>([parts[0]!.key]);
  const bar = useRef<HTMLDivElement>(null);

  function show(key: string) {
    setOpen(key);
    setSeen((keys) => (keys.includes(key) ? keys : [...keys, key]));
  }

  useEffect(() => {
    const read = () => {
      const query = new URLSearchParams(window.location.search);
      // Where Google and the first setup send people back to.
      const asked = query.has("google")
        ? "google"
        : window.location.hash.slice(1) ||
          (query.has("connect") ? "servers" : "");
      if (parts.some((part) => part.key === asked)) show(asked);
    };
    read();
    window.addEventListener("hashchange", read);
    return () => window.removeEventListener("hashchange", read);
    // The parts themselves never change while the page is open.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    // On a phone the row is wider than the screen.
    const row = bar.current?.querySelector<HTMLElement>(".kos-segs");
    const chosen = row?.querySelector<HTMLElement>("[data-current]");
    if (row && chosen)
      row.scrollTo({
        left: chosen.offsetLeft - (row.clientWidth - chosen.offsetWidth) / 2,
        behavior: "smooth",
      });
  }, [open]);

  return (
    <>
      <div ref={bar} className="mb-8">
        <Segmented
          value={open}
          onChange={(key) => {
            show(key);
            window.history.replaceState(null, "", `#${key}`);
          }}
          options={parts.map(({ key, label }) => ({ key, label }))}
        />
      </div>
      {parts
        .filter((part) => seen.includes(part.key))
        .map((part) => (
          <section
            key={part.key}
            hidden={part.key !== open}
            aria-label={part.title}
            className="kos-fade"
          >
            <h2 className="text-2xl font-semibold tracking-[-0.03em]">
              {part.title}
            </h2>
            <p className="mb-6 mt-1.5 max-w-2xl text-[15px] leading-relaxed text-kos-muted">
              {part.about}
            </p>
            {part.body}
          </section>
        ))}
    </>
  );
}
