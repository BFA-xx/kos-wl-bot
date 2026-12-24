/** How a picture sits in a space it was not made for. */
export type ArtFit =
  | { kind: "fills" }
  /** Wider than the space: shown whole, edge to edge. */
  | { kind: "wide" }
  /**
   * Taller than the space, or with too few pixels for it: shown whole inside
   * it, this many CSS pixels wide.
   */
  | { kind: "framed"; width: number };

/** Past this many times its own size, a picture looks soft. */
const SOFT = 2;
/** How far a small picture is enlarged instead. */
const ENLARGE = 1.5;
/** The most of the space a framed picture takes, so it still looks framed. */
const FRAME = 0.84;
/** How much of a picture may be lost to fill the space. */
const TRIM = 1.12;

export function artFit(
  picture: { width: number; height: number },
  box: { width: number; height: number },
  /** Screen pixels to a CSS pixel. */
  density: number,
  /** Fill the space whatever the shape, unless that would look soft. */
  crop = false,
): ArtFit {
  const shape = picture.width / picture.height;
  const off = shape / (box.width / box.height);
  // Phones have three, but past two the eye can't tell.
  const pixels = Math.min(Math.max(density, 1), 2);
  const soft = (width: number) => (width * pixels) / picture.width > SOFT;

  const fits = off <= TRIM && off >= 1 / TRIM;
  if ((crop || fits) && !soft(Math.max(box.width, box.height * shape)))
    return { kind: "fills" };
  if (off > 1 && !soft(box.width)) return { kind: "wide" };
  return {
    kind: "framed",
    width: Math.round(
      Math.min(
        (picture.width * ENLARGE) / pixels,
        box.width * FRAME,
        box.height * FRAME * shape,
      ),
    ),
  };
}
