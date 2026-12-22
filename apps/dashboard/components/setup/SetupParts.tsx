"use client";

import type { ReactNode } from "react";

/** The big question of a step, with where we are and an optional way back. */
export function StepHead({
  step,
  title,
  about,
}: {
  /** 1 to 4. Left out on the last screen. */
  step?: number;
  title: string;
  about?: ReactNode;
}) {
  return (
    <header>
      {step ? (
        <div className="mb-5 flex items-center gap-3">
          <span aria-hidden className="flex gap-1.5">
            {[1, 2, 3, 4].map((n) => (
              <span
                key={n}
                className={`kos-cut h-2.5 transition-[width,background-color] duration-300 [--cut:4px] ${
                  n === step
                    ? "w-8 bg-kos-primary"
                    : n < step
                      ? "w-2.5 bg-kos-primary"
                      : "w-2.5 bg-white/20"
                }`}
              />
            ))}
          </span>
          <span className="text-sm text-kos-muted">Step {step} of 4</span>
        </div>
      ) : null}
      <h1
        tabIndex={-1}
        data-step-title
        className="max-w-[14ch] text-[40px] font-semibold leading-[0.98] tracking-[-0.05em] outline-none sm:text-6xl"
      >
        {title}
      </h1>
      {about ? (
        <p className="mt-4 max-w-[46ch] text-lg leading-snug text-kos-muted">
          {about}
        </p>
      ) : null}
    </header>
  );
}

/** Shown when Discord takes a while or the browser blocked its window. */
export function DiscordHelp({
  url,
  children,
}: {
  url: string;
  children: ReactNode;
}) {
  return (
    <p role="status" className="text-[15px] leading-relaxed text-kos-muted">
      {children}{" "}
      <a
        href={url}
        target="_blank"
        rel="noreferrer"
        className="font-medium text-kos-fg underline underline-offset-4"
      >
        Open Discord again
      </a>
    </p>
  );
}

export async function send(
  url: string,
  method: "POST" | "PATCH",
  body: object = {},
) {
  try {
    const res = await fetch(url, {
      method,
      headers: { "content-type": "application/json" },
      body: JSON.stringify(body),
    });
    return { ok: res.ok, body: await res.json().catch(() => ({})) };
  } catch {
    return { ok: false, body: {} };
  }
}

export const NO_LUCK = "That didn’t work. Try again.";
