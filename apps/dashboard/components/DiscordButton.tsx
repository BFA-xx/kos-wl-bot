"use client";

import { useEffect, useState } from "react";

/** Signs in with Discord, and shows it is on its way there. */
export function DiscordButton({
  next = "/",
  className = "",
}: {
  /** Where to go once signed in. */
  next?: string;
  className?: string;
}) {
  const [leaving, setLeaving] = useState(false);
  useEffect(() => {
    // Coming back with the browser's Back button shows the page as it was left.
    const back = () => setLeaving(false);
    window.addEventListener("pageshow", back);
    return () => window.removeEventListener("pageshow", back);
  }, []);
  const label = leaving ? (
    "Opening Discord…"
  ) : (
    <>
      <DiscordMark />
      Continue with Discord
    </>
  );
  return (
    <a
      href={`/api/auth/discord/login${next !== "/" ? `?next=${encodeURIComponent(next)}` : ""}`}
      data-magnetic
      data-work={leaving ? "busy" : undefined}
      onClick={(event) => {
        if (event.metaKey || event.ctrlKey || event.shiftKey) return;
        setLeaving(true);
      }}
      className={`kos-btn-primary kos-work kos-focus gap-3 ${className}`}
    >
      <span className="contents">{label}</span>
      {leaving ? (
        <span aria-hidden className="kos-work-fill">
          {label}
        </span>
      ) : null}
    </a>
  );
}

export function DiscordMark() {
  return (
    <svg
      width="20"
      height="20"
      viewBox="0 0 24 24"
      fill="currentColor"
      aria-hidden
    >
      <path d="M20.317 4.369A19.79 19.79 0 0 0 15.885 3c-.2.36-.43.842-.59 1.226a18.27 18.27 0 0 0-5.487 0A12.68 12.68 0 0 0 9.21 3a19.74 19.74 0 0 0-4.432 1.369C1.96 8.596 1.196 12.71 1.578 16.77a19.9 19.9 0 0 0 6.07 3.058c.492-.667.93-1.376 1.307-2.121a12.9 12.9 0 0 1-2.058-.986c.173-.127.342-.26.505-.397a14.2 14.2 0 0 0 12.195 0c.165.14.334.272.505.397-.657.387-1.352.72-2.06.987.377.744.814 1.453 1.306 2.12a19.87 19.87 0 0 0 6.073-3.058c.448-4.705-.766-8.783-3.204-12.401ZM8.02 14.331c-1.183 0-2.157-1.085-2.157-2.419 0-1.333.955-2.42 2.157-2.42 1.21 0 2.176 1.096 2.157 2.42 0 1.334-.955 2.42-2.157 2.42Zm7.975 0c-1.183 0-2.157-1.085-2.157-2.419 0-1.333.955-2.42 2.157-2.42 1.21 0 2.176 1.096 2.157 2.42 0 1.334-.946 2.42-2.157 2.42Z" />
    </svg>
  );
}
