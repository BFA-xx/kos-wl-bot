"use client";

import { useEffect, useRef, useState, type PointerEvent } from "react";
import { DrawnArt } from "@/components/live/DrawnArt";

/** A raffle's banner, or art drawn from its name when it has none. */
export function RaffleArt({
  src,
  name,
  className = "",
  lively = false,
}: {
  src: string | null;
  name: string;
  className?: string;
  /** Large art moves with the pointer. */
  lively?: boolean;
}) {
  const [broken, setBroken] = useState(false);
  const picture = useRef<HTMLImageElement>(null);
  useEffect(() => {
    // It can fail before the page is ready to hear about it.
    const image = picture.current;
    setBroken(Boolean(image?.complete && image.naturalWidth === 0));
  }, [src]);

  function follow(event: PointerEvent<HTMLDivElement>) {
    if (event.pointerType !== "mouse") return;
    const element = event.currentTarget;
    const box = element.getBoundingClientRect();
    const at = (value: number, start: number, size: number) =>
      (((value - start) / size) * 2 - 1).toFixed(3);
    element.style.setProperty("--px", at(event.clientX, box.left, box.width));
    element.style.setProperty("--py", at(event.clientY, box.top, box.height));
  }
  function rest(event: PointerEvent<HTMLDivElement>) {
    event.currentTarget.style.removeProperty("--px");
    event.currentTarget.style.removeProperty("--py");
  }

  return (
    <div
      data-lively={lively || undefined}
      onPointerMove={lively ? follow : undefined}
      onPointerLeave={lively ? rest : undefined}
      className={`kos-art overflow-hidden bg-kos-card ${className}`}
    >
      {src && !broken ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          ref={picture}
          src={src}
          alt=""
          draggable={false}
          onError={() => setBroken(true)}
          className="h-full w-full object-cover"
        />
      ) : (
        <DrawnArt name={name} />
      )}
    </div>
  );
}
