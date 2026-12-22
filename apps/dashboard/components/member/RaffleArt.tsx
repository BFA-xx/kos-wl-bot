"use client";

import { useEffect, useRef, useState, type PointerEvent } from "react";
import { DrawnArt } from "@/components/live/DrawnArt";

/** A raffle's banner, or art drawn from its name when it has none. */
export function RaffleArt({
  src,
  name,
  className = "",
  lively = false,
  whole = false,
}: {
  src: string | null;
  name: string;
  className?: string;
  /** Large art moves with the pointer. */
  lively?: boolean;
  /**
   * Shows all of a wide banner. Most are three times as wide as they are tall,
   * so filling a tall space with one cuts its words off; it fades into a
   * blurred copy of itself instead. Squarer pictures still fill the space.
   */
  whole?: boolean;
}) {
  const [broken, setBroken] = useState(false);
  const [wide, setWide] = useState<boolean | null>(null);
  const picture = useRef<HTMLImageElement>(null);
  useEffect(() => {
    // It can load or fail before the page is ready to hear about it.
    const image = picture.current;
    setBroken(Boolean(image?.complete && image.naturalWidth === 0));
    if (image?.complete) measure(image);
  }, [src]);

  function measure(image: HTMLImageElement) {
    const box = image.closest(".kos-art");
    if (!box || !image.naturalHeight || !box.clientHeight) return;
    const shape = image.naturalWidth / image.naturalHeight;
    setWide(shape > 1.25 * (box.clientWidth / box.clientHeight));
  }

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
      data-whole={
        whole && src && !broken
          ? wide === null
            ? "unknown"
            : wide
              ? "wide"
              : "fills"
          : undefined
      }
      onPointerMove={lively ? follow : undefined}
      onPointerLeave={lively ? rest : undefined}
      className={`kos-art overflow-hidden bg-kos-card ${className}`}
    >
      {src && !broken ? (
        <>
          {whole ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={src} alt="" aria-hidden data-fill draggable={false} />
          ) : null}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            ref={picture}
            src={src}
            alt=""
            draggable={false}
            onLoad={(event) => measure(event.currentTarget)}
            onError={() => setBroken(true)}
            className={`h-full w-full ${whole ? "relative" : "object-cover"}`}
          />
        </>
      ) : (
        <DrawnArt name={name} />
      )}
    </div>
  );
}
