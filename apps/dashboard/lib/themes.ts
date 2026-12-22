/**
 * Dashboard themes. The colours live in app/globals.css under
 * `[data-theme="<id>"]`; this file only knows which themes exist and how the
 * saved choice is applied to <html>.
 */
export const THEMES = [
  { id: "live", label: "Live", swatch: ["#1f4fff", "#ff5c39"] },
  { id: "blackout", label: "Blackout", swatch: ["#000000", "#ffffff"] },
  { id: "daylight", label: "Daylight", swatch: ["#ffffff", "#0b0b0b"] },
  { id: "oxblood", label: "Oxblood", swatch: ["#24060e", "#ffc9bf"] },
  { id: "cobalt", label: "Cobalt", swatch: ["#1531cf", "#ffffff"] },
] as const;

export type ThemeId = (typeof THEMES)[number]["id"];

export const DEFAULT_THEME: ThemeId = "live";
export const THEME_STORAGE_KEY = "kos-theme";
/** The last colours the Live theme used, so the next page opens in them. */
export const LIVE_STORAGE_KEY = "kos-live";

/** Values saved by the old light/dark toggle. */
const LEGACY: Record<string, ThemeId> = { dark: "live", light: "daylight" };

export function resolveTheme(saved: string | null | undefined): ThemeId {
  const value = saved ?? "";
  const match = THEMES.find((theme) => theme.id === value);
  if (match) return match.id;
  return Object.hasOwn(LEGACY, value) ? LEGACY[value]! : DEFAULT_THEME;
}

type ThemeRoot = {
  setAttribute(name: string, value: string): void;
  classList: { toggle(token: string, force?: boolean): unknown };
};

export function applyTheme(root: ThemeRoot, theme: ThemeId): void {
  root.setAttribute("data-theme", theme);
  root.classList.toggle("dark", theme !== "daylight");
}

/** Inline script for <head>: applies the saved theme before first paint. */
export const themeInitScript = `(function(){var d=document.documentElement,t=null;try{t=localStorage.getItem(${JSON.stringify(
  THEME_STORAGE_KEY,
)})}catch(e){}if(t==='light')t='daylight';if(${JSON.stringify(
  THEMES.map((theme) => theme.id),
)}.indexOf(t)<0)t=${JSON.stringify(
  DEFAULT_THEME,
)};d.setAttribute('data-theme',t);d.classList.toggle('dark',t!=='daylight');if(t==='live')try{var s=JSON.parse(localStorage.getItem(${JSON.stringify(
  LIVE_STORAGE_KEY,
)}));for(var k in s)if(/^--kos-[a-z]+$/.test(k)&&/^\\d+ \\d+ \\d+$/.test(s[k]))d.style.setProperty(k,s[k])}catch(e){}})();`;
