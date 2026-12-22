import type { Config } from "tailwindcss";

const v = (name: string) => `rgb(var(${name}) / <alpha-value>)`;

const SHADES = [50, 100, 200, 300, 400, 500, 600, 700, 800, 900, 950];

/** Point every shade of a stock Tailwind colour at one theme variable. */
const family = (name: string) =>
  Object.fromEntries(SHADES.map((shade) => [shade, v(name)]));

type ColorFn = (options: { opacityValue?: string }) => string;
// Tailwind accepts colour functions here, but its types only allow strings.
const color = (fn: ColorFn) => fn as unknown as string;

/**
 * `white/<alpha>` is how the dashboard draws faint fills and hairlines. It
 * follows the theme's text colour, scaled per theme so a line that is right on
 * black is still visible on cobalt.
 */
const tint = (scale: string) =>
  color(({ opacityValue }) => {
    const alpha = Number(opacityValue);
    return alpha > 0 && alpha <= 0.3
      ? `rgb(var(--kos-fg) / calc(${alpha} * var(${scale})))`
      : `rgb(var(--kos-fg) / ${opacityValue ?? 1})`;
  });

/** Light `black/<alpha>` fills are input wells; heavier ones dim the page. */
const well = color(({ opacityValue }) => {
  const alpha = Number(opacityValue);
  return alpha > 0 && alpha < 0.5
    ? `rgb(0 0 0 / calc(${alpha} * var(--kos-well)))`
    : `rgb(0 0 0 / ${opacityValue ?? 1})`;
});

const config: Config = {
  darkMode: "class",
  content: [
    "./app/**/*.{ts,tsx}",
    "./components/**/*.{ts,tsx}",
    "./lib/**/*.{ts,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        // Theme-aware KOS palette driven by CSS variables (see globals.css).
        kos: {
          bg: v("--kos-bg"),
          panel: v("--kos-panel"),
          card: v("--kos-card"),
          line: v("--kos-border"),
          border: v("--kos-border"),
          white: v("--kos-fg"), // primary text/foreground
          fg: v("--kos-fg"),
          silver: v("--kos-silver"),
          grey: v("--kos-muted"),
          muted: v("--kos-muted"),
          black: v("--kos-bg"),
          accent: v("--kos-fg"),
          primary: v("--kos-primary"), // solid buttons and selected states
          on: v("--kos-on"), // text on a primary, ok, warn or bad fill
          hot: v("--kos-hot"), // live, closing soon
          ok: v("--kos-ok"),
          warn: v("--kos-warn"),
          bad: v("--kos-bad"),
          info: v("--kos-info"),
        },
        // Stock colours used across the dashboard follow the theme too. For a
        // colour that must never change, use an arbitrary value: text-[#fff].
        white: v("--kos-fg"),
        blue: family("--kos-primary"),
        violet: family("--kos-info"),
        purple: family("--kos-info"),
        indigo: family("--kos-info"),
        sky: family("--kos-info"),
        cyan: family("--kos-info"),
        emerald: family("--kos-ok"),
        green: family("--kos-ok"),
        amber: family("--kos-warn"),
        yellow: family("--kos-warn"),
        orange: family("--kos-warn"),
        red: family("--kos-bad"),
        rose: family("--kos-bad"),
        zinc: {
          ...family("--kos-muted"),
          200: v("--kos-silver"),
          300: v("--kos-silver"),
        },
      },
      textColor: {
        black: v("--kos-on"),
        // Secondary text is already as faint as it can be and still be read,
        // so text-kos-muted/70 and the like stay at full strength.
        kos: { muted: color(() => "rgb(var(--kos-muted))") },
      },
      backgroundColor: { white: tint("--kos-tint"), black: well },
      borderColor: { white: tint("--kos-hairline") },
      borderRadius: {
        sm: "2px",
        DEFAULT: "3px",
        md: "4px",
        lg: "5px",
        xl: "6px",
        "2xl": "8px",
        "3xl": "10px",
      },
      fontFamily: {
        sans: ["var(--font-sans)", "ui-sans-serif", "system-ui", "sans-serif"],
      },
    },
  },
  plugins: [],
};

export default config;
