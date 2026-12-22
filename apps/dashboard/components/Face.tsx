"use client";

import { useEffect, useRef, useState } from "react";
import { RaffleArt } from "@/components/member/RaffleArt";
import { posterFor } from "@/lib/live-colour";

/** A person's picture, or their initials in a colour that is always theirs. */
export function Face({
  name,
  src,
  className = "h-10 w-10",
}: {
  name: string;
  src?: string | null;
  className?: string;
}) {
  const [broken, setBroken] = useState(false);
  const picture = useRef<HTMLImageElement>(null);
  useEffect(() => {
    const image = picture.current;
    setBroken(Boolean(image?.complete && image.naturalWidth === 0));
  }, [src]);
  const poster = posterFor(name);
  return (
    <span
      aria-hidden
      className={`flex shrink-0 items-center justify-center overflow-hidden rounded-full [container-type:size] ${className}`}
      style={{ background: poster.field, color: poster.ink }}
    >
      {src && !broken ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          ref={picture}
          src={src}
          alt=""
          onError={() => setBroken(true)}
          className="h-full w-full object-cover"
        />
      ) : (
        <span className="text-[max(12px,38cqmin)] font-semibold leading-none tracking-[-0.03em]">
          {[...name.trim()].slice(0, 2).join("").toUpperCase()}
        </span>
      )}
    </span>
  );
}

/** A community's or project's picture, with the KOS corners. */
export function Crest({
  name,
  src,
  className = "h-11 w-11 [--cut:9px]",
}: {
  name: string;
  src?: string | null;
  className?: string;
}) {
  return (
    <RaffleArt
      name={name}
      src={src ?? null}
      className={`kos-cut shrink-0 ${className}`}
    />
  );
}
