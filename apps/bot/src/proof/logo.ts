/**
 * The Mazli wordmark on a 584 x 123 canvas: the two tickets that make the M,
 * then A, Z, L and I. The same shapes as the dashboard's MazliLogo.
 */
const LOGO_PATHS = [
  "M0 0H22L61 39V81L30 50V123H20L0 103Z",
  "M132 0V123H102V50L71 81V39L110 0Z",
  "M150 0H249L275 26V123H245V90H180V123H150ZM180 28V62H245V38L235 28Z",
  "M293 0H412V30L336 95H412V123H293V93L369 28H293Z",
  "M430 0H460V95H536V123H456L430 97Z",
  "M554 0H584V123H554Z",
] as const;

const LOGO_HEIGHT = 123;
const INK = "#8a8a8a";
const LIT = "#ffd84a";

/** Quiet grey letters, with only the winning ticket lit. */
export const MAZLI_LOGO = LOGO_PATHS.map((path, at) => ({
  path,
  color: at === 1 ? LIT : INK,
}));

/** How much to shrink the wordmark to make it this tall. */
export const logoScale = (height: number) => height / LOGO_HEIGHT;
