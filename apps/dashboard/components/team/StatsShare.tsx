"use client";

import { useMemo } from "react";
import { ShareSheet, type Shareable } from "@/components/live/ShareSheet";
import {
  drawStatsImage,
  statsText,
  type StatsPicture,
} from "@/lib/stats-image";

/** Raffle numbers as a picture or as words. */
export function StatsShare({
  open,
  stats,
  slug,
  onClose,
}: {
  open: boolean;
  stats: StatsPicture | null;
  slug: string;
  onClose: () => void;
}) {
  // The numbers refresh every few seconds; the picture keeps the ones it was
  // opened with.
  const share = useMemo<Shareable | null>(
    () =>
      open && stats
        ? {
            title: "Share your numbers",
            note: "Totals only. Nobody who entered is named.",
            alt: statsText(stats),
            file: `${slug}-raffle-numbers`,
            shape: 16 / 9,
            draw: () => drawStatsImage(stats),
            words: statsText(stats),
          }
        : null,
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [open],
  );
  return <ShareSheet open={open} share={share} onClose={onClose} />;
}
