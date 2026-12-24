import {
  hourColour,
  liveTokens,
  nameColour,
  readArtColour,
  type ArtColour,
  type LiveTokens,
} from "./live-colour";
import { LIVE_STORAGE_KEY } from "./themes";

/**
 * Puts the Live theme on the page. Screens say which artwork they show; the
 * most specific one wins, and with none the colours follow the time of day.
 */
interface Entry {
  level: number;
  colour: ArtColour | null;
}

const entries: Entry[] = [];
const known = new Map<string, Promise<ArtColour>>();
let waiting: number | undefined;
let last: Entry | null = null;
let turn = 0;

/** Moves the background's colours along when another artwork takes over. */
function turnTo(top: Entry | null) {
  if (!top?.colour || top === last) return;
  if (last && last.colour !== top.colour)
    document.documentElement.dataset.turn = String((turn = (turn + 1) % 4));
  last = top;
}

/** Uploaded banners live on this site, so ask for them from here. */
export function readableUrl(src: string): string {
  const own =
    /^https:\/\/((?:www\.)?mazli\.xyz|raffle\.koslabs\.app)(\/r\/\d+\/banner.*)$/u;
  const [, , path] = own.exec(src) ?? [];
  return path && own.test(`https://${location.hostname}/r/1/banner`)
    ? path
    : src;
}

function sample(src: string): Promise<ArtColour> {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.crossOrigin = "anonymous";
    image.decoding = "async";
    image.onerror = () => reject(new Error("image not readable"));
    image.onload = () => {
      const side = 40;
      const canvas = document.createElement("canvas");
      canvas.width = canvas.height = side;
      const context = canvas.getContext("2d", { willReadFrequently: true });
      if (!context) return reject(new Error("no canvas"));
      try {
        context.drawImage(image, 0, 0, side, side);
        resolve(readArtColour(context.getImageData(0, 0, side, side).data));
      } catch (error) {
        reject(error);
      }
    };
    image.src = readableUrl(src);
  });
}

/**
 * A picture's colours. Some image hosts don't let a page read their pictures;
 * those projects get the colours that go with their name.
 */
export function artColour(
  src: string | null | undefined,
  name: string,
): Promise<ArtColour> {
  if (!src) return Promise.resolve(nameColour(name));
  const found = known.get(src);
  if (found) return found;
  const read = sample(src).catch(() => nameColour(name));
  known.set(src, read);
  return read;
}

function apply(tokens: LiveTokens | null) {
  const style = document.documentElement.style;
  const names = Object.keys(liveTokens(hourColour(0))) as (keyof LiveTokens)[];
  for (const name of names)
    if (tokens) style.setProperty(name, tokens[name]);
    else style.removeProperty(name);
}

export function paintLive(now = false): void {
  window.clearTimeout(waiting);
  const top = entries.reduce<Entry | null>(
    (best, entry) => (!best || entry.level >= best.level ? entry : best),
    null,
  );
  turnTo(top);
  if (document.documentElement.getAttribute("data-theme") !== "live") {
    apply(null);
    return;
  }
  if (!top && !now) {
    // The next screen usually brings its own colours; don't flash in between.
    waiting = window.setTimeout(() => paintLive(true), 900);
    return;
  }
  // Still reading the picture: keep what is there.
  if (top && !top.colour) return;
  const tokens = liveTokens(top?.colour ?? hourColour(new Date().getHours()));
  apply(tokens);
  try {
    localStorage.setItem(LIVE_STORAGE_KEY, JSON.stringify(tokens));
  } catch {
    /* private mode: the next page starts from the default colours */
  }
}

/** Follow this artwork until the returned function is called. */
export function followArt(
  src: string | null | undefined,
  name: string,
  level: number,
): () => void {
  const entry: Entry = { level, colour: null };
  entries.push(entry);
  void artColour(src, name).then((colour) => {
    entry.colour = colour;
    if (entries.includes(entry)) paintLive();
  });
  return () => {
    entries.splice(entries.indexOf(entry), 1);
    paintLive();
  };
}
