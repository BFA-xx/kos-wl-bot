"use client";

import { useEffect, useState } from "react";
import { DrawnArt } from "./live/DrawnArt";

export function PartnerMark({
  name,
  src,
  className = "h-10 w-10",
}: {
  name: string;
  src?: string | null;
  className?: string;
}) {
  const [failed, setFailed] = useState(false);
  useEffect(() => setFailed(false), [src]);

  return (
    <div
      className={`relative flex shrink-0 items-center justify-center overflow-hidden bg-kos-card ${className}`}
    >
      {src && !failed ? (
        <img
          src={src}
          alt={`${name} logo`}
          className="h-full w-full object-cover"
          onError={() => setFailed(true)}
        />
      ) : (
        <DrawnArt name={name || "Mazli"} />
      )}
    </div>
  );
}

export function RaffleBanner({
  name,
  src,
  fallbackSources = [],
  compact = false,
  className = "aspect-[16/6] w-full",
}: {
  name: string;
  src?: string | null;
  fallbackSources?: string[];
  compact?: boolean;
  className?: string;
}) {
  const sources = [src, ...fallbackSources].filter(
    (value, index, values): value is string =>
      Boolean(value) && values.indexOf(value) === index,
  );
  const sourceKey = sources.join("|");
  const [sourceIndex, setSourceIndex] = useState(0);
  useEffect(() => setSourceIndex(0), [sourceKey]);
  const currentSource = sources[sourceIndex];

  return (
    <div
      className={`relative flex items-center justify-center overflow-hidden bg-kos-card ${!currentSource && !compact ? "min-h-32" : ""} ${className}`}
    >
      {currentSource ? (
        <img
          src={currentSource}
          alt={`${name} raffle banner`}
          className="absolute inset-0 h-full w-full object-cover"
          onError={() => setSourceIndex((index) => index + 1)}
        />
      ) : (
        <span className="absolute inset-0">
          <DrawnArt name={name || "Mazli"} />
        </span>
      )}
    </div>
  );
}
