import { readFileSync } from "node:fs";
import { describe, expect, it, vi } from "vitest";
import { hourColour, liveTokens } from "./live-colour";
import {
  DEFAULT_THEME,
  THEMES,
  applyTheme,
  resolveTheme,
  themeInitScript,
} from "./themes";

const css = readFileSync(
  new URL("../app/globals.css", import.meta.url),
  "utf8",
);

function tokens(theme: string): Record<string, number[]> {
  const start = css.indexOf(`[data-theme="${theme}"]`);
  const block = css.slice(start, css.indexOf("}", start));
  return Object.fromEntries(
    [...block.matchAll(/--kos-([a-z]+): (\d+) (\d+) (\d+);/gu)].map((m) => [
      m[1]!,
      [Number(m[2]), Number(m[3]), Number(m[4])],
    ]),
  );
}

function luminance(rgb: number[]): number {
  const [r, g, b] = rgb.map((value) => {
    const c = value / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!;
}

function contrast(a: number[], b: number[]): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi! + 0.05) / (lo! + 0.05);
}

function runInitScript(saved: string | null) {
  const root = { setAttribute: vi.fn(), classList: { toggle: vi.fn() } };
  new Function("document", "localStorage", themeInitScript)(
    { documentElement: root },
    { getItem: () => saved },
  );
  return root;
}

describe("themes", () => {
  it("opens the Live theme in its last colours, and ignores anything else", () => {
    const setProperty = vi.fn();
    const saved: Record<string, string> = {
      "kos-theme": "live",
      "kos-live": JSON.stringify({
        "--kos-bg": "1 2 3",
        "--kos-fg": "red;}",
        background: "4 5 6",
      }),
    };
    new Function("document", "localStorage", themeInitScript)(
      {
        documentElement: {
          setAttribute: vi.fn(),
          classList: { toggle: vi.fn() },
          style: { setProperty },
        },
      },
      { getItem: (key: string) => saved[key] ?? null },
    );
    expect(setProperty.mock.calls).toEqual([["--kos-bg", "1 2 3"]]);
  });

  it("starts the Live theme from the same colours the page would work out", () => {
    const start = css.indexOf('[data-theme="live"] {');
    const block = css.slice(start, css.indexOf("}", start));
    for (const [name, value] of Object.entries(liveTokens(hourColour(23))))
      expect(block).toContain(`${name}: ${value};`);
  });

  it("keeps choices saved by the old light/dark toggle", () => {
    expect(resolveTheme("light")).toBe("daylight");
    expect(resolveTheme("dark")).toBe("live");
    expect(resolveTheme("cobalt")).toBe("cobalt");
    expect(resolveTheme(null)).toBe(DEFAULT_THEME);
    expect(resolveTheme("constructor")).toBe(DEFAULT_THEME);
  });

  it.each([null, "light", "dark", "nope", "constructor", "oxblood", "cobalt"])(
    "applies the same theme before paint as the picker does (%s)",
    (saved) => {
      const picked = { setAttribute: vi.fn(), classList: { toggle: vi.fn() } };
      applyTheme(picked, resolveTheme(saved));
      const early = runInitScript(saved);
      expect(early.setAttribute.mock.calls).toEqual(
        picked.setAttribute.mock.calls,
      );
      expect(early.classList.toggle.mock.calls).toEqual(
        picked.classList.toggle.mock.calls,
      );
    },
  );

  it.each(THEMES.map((theme) => theme.id))(
    "keeps text readable in %s",
    (theme) => {
      const t = tokens(theme);
      const failures: string[] = [];
      const check = (text: string, surface: string) => {
        const ratio = contrast(t[text]!, t[surface]!);
        if (ratio < 4.5)
          failures.push(`${text} on ${surface}: ${ratio.toFixed(2)}`);
      };
      for (const surface of ["bg", "panel", "card", "blend", "spark", "deep"]) {
        for (const text of [
          "fg",
          "muted",
          "silver",
          "primary",
          "hot",
          "ok",
          "warn",
          "bad",
          "info",
        ]) {
          check(text, surface);
        }
      }
      for (const fill of ["primary", "hot", "ok", "warn", "bad"]) {
        check("on", fill);
      }
      expect(failures).toEqual([]);
    },
  );
});
