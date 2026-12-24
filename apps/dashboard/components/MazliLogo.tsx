/**
 * The mark, on a 120 x 120 canvas: two folded tickets that make an M. The
 * second one is the winner, so it reads as a 1 and may take another colour.
 */
export const MAZLI_MARK_PATHS = [
  "M0 0H20L55 35V75L28 48V120H18L0 102Z",
  "M120 0V120H92V48L65 75V35L100 0Z",
] as const;

/**
 * The wordmark, on a 584 x 123 canvas: the two tickets, then A, Z, L and I.
 * The shareable pictures paint the same shapes.
 */
export const MAZLI_LOGO_PATHS = [
  "M0 0H22L61 39V81L30 50V123H20L0 103Z",
  "M132 0V123H102V50L71 81V39L110 0Z",
  "M150 0H249L275 26V123H245V90H180V123H150ZM180 28V62H245V38L235 28Z",
  "M293 0H412V30L336 95H412V123H293V93L369 28H293Z",
  "M430 0H460V95H536V123H456L430 97Z",
  "M554 0H584V123H554Z",
] as const;

/**
 * The Mazli wordmark in the colour of the text around it. The winning ticket
 * takes the theme's main colour; use `plain` on a fill of that colour.
 */
export function MazliLogo({
  className = "h-[18px]",
  plain = false,
}: {
  className?: string;
  plain?: boolean;
}) {
  return (
    <svg
      role="img"
      aria-label="Mazli"
      viewBox="0 0 584 123"
      fill="currentColor"
      className={`mazli-logo w-auto shrink-0 overflow-visible ${className}`}
    >
      {MAZLI_LOGO_PATHS.map((d, at) => (
        <path
          key={d}
          fillRule="evenodd"
          d={d}
          className={at === 1 && !plain ? "fill-kos-primary" : undefined}
        />
      ))}
    </svg>
  );
}

/** Only the two tickets, for small square places. `lit` as on the wordmark. */
export function MazliMark({
  className = "h-5",
  lit = false,
}: {
  className?: string;
  lit?: boolean;
}) {
  return (
    <svg
      aria-hidden
      viewBox="0 0 120 120"
      fill="currentColor"
      className={`shrink-0 ${className}`}
    >
      {MAZLI_MARK_PATHS.map((d, at) => (
        <path
          key={d}
          d={d}
          className={at === 1 && lit ? "fill-kos-primary" : undefined}
        />
      ))}
    </svg>
  );
}
