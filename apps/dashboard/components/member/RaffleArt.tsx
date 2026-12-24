"use client";

import { useEffect, useRef, useState, type PointerEvent } from "react";
import { DrawnArt } from "@/components/live/DrawnArt";
import { artFit, type ArtFit } from "@/lib/art-fit";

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
   * Shows all of the picture. One that is close to the shape of the space fills
   * it; a longer one fades into a blurred copy of itself, and a taller or small
   * one sits on that copy at a size it stays sharp at. "if-soft" crops to fill,
   * and does this only when that would make the picture look soft.
   */
  whole?: boolean | "if-soft";
}) {
  const [broken, setBroken] = useState(false);
  const [fit, setFit] = useState<ArtFit | null>(null);
  const picture = useRef<HTMLImageElement>(null);
  useEffect(() => {
    // It can load or fail before the page is ready to hear about it.
    const image = picture.current;
    setBroken(Boolean(image?.complete && image.naturalWidth === 0));
    if (!whole || !image) return;
    if (image.complete) measure(image);
    const box = image.closest(".kos-art");
    if (!box) return;
    // How far a picture is stretched changes with the window.
    const resized = new ResizeObserver(() => measure(image));
    resized.observe(box);
    return () => resized.disconnect();
  }, [src, whole]);

  function measure(image: HTMLImageElement) {
    const box = image.closest(".kos-art");
    if (!whole || !box || !image.naturalHeight || !box.clientHeight) return;
    // A drawing is sharp at any size, whatever size it says it is.
    const drawing = /\.svg(?:$|[?#])/iu.test(image.currentSrc);
    const scale = drawing ? 100 : 1;
    setFit(
      artFit(
        {
          width: image.naturalWidth * scale,
          height: image.naturalHeight * scale,
        },
        { width: box.clientWidth, height: box.clientHeight },
        window.devicePixelRatio,
        whole === "if-soft",
      ),
    );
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
          ? (fit?.kind ?? (whole === true ? "unknown" : "fills"))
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
            style={
              whole && fit?.kind === "framed" ? { width: fit.width } : undefined
            }
          />
        </>
      ) : (
        <DrawnArt name={name} />
      )}
    </div>
  );
}
