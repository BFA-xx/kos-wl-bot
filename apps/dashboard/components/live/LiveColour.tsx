"use client";

import { useEffect, useRef, useState } from "react";
import {
  liveTokens,
  nameColour,
  type ArtColour,
  type LiveTokens,
} from "@/lib/live-colour";
import { artColour, followArt } from "@/lib/live-paint";

/** Turns the Live theme to this artwork while it is on screen. */
export function LiveColour({
  src,
  name,
  level = 1,
}: {
  src?: string | null;
  name: string;
  /** 0 for a whole workspace, 1 for the thing being looked at. */
  level?: number;
}) {
  useEffect(() => followArt(src, name, level), [src, name, level]);
  return null;
}

/** One picture's colours, for small labels. Null until it has been read. */
export function useArtColour(
  src: string | null | undefined,
  name: string,
): ArtColour | null {
  const [colour, setColour] = useState<ArtColour | null>(
    src ? null : nameColour(name),
  );
  useEffect(() => {
    let current = true;
    void artColour(src, name).then((read) => {
      if (current) setColour(read);
    });
    return () => {
      current = false;
    };
  }, [src, name]);
  return colour;
}

const PUBLIC_TOKENS: (keyof LiveTokens)[] = [
  "--kos-panel",
  "--kos-card",
  "--kos-border",
  "--kos-muted",
  "--kos-primary",
  "--kos-on",
  "--kos-blend",
  "--kos-spark",
];

/**
 * Gives a public raffle page its artwork's colours. The page itself stays
 * black in every theme, so the background is left alone.
 */
export function PublicColour({
  src,
  name,
}: {
  src: string | null;
  name: string;
}) {
  const anchor = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    const page = anchor.current?.closest<HTMLElement>(".kos-public-dark");
    let current = true;
    void artColour(src, name).then((colour) => {
      if (!current || !page) return;
      const tokens = liveTokens(colour);
      for (const token of PUBLIC_TOKENS)
        page.style.setProperty(token, tokens[token]);
    });
    return () => {
      current = false;
    };
  }, [src, name]);
  return <span ref={anchor} hidden />;
}
