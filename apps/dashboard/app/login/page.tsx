"use client";

import { useEffect, useState } from "react";
import { DiscordButton } from "@/components/DiscordButton";
import { MazliLogo } from "@/components/MazliLogo";
import { DrawnArt } from "@/components/live/DrawnArt";
import { LiveColour } from "@/components/live/LiveColour";

const ERRORS: Record<string, string> = {
  oauth_not_configured: "Discord login isn't configured yet.",
  invalid_state: "Login session expired. Please try again.",
  token_exchange_failed: "Discord rejected the login. Try again.",
  user_fetch_failed: "Couldn't read your Discord profile. Try again.",
  auth_not_configured: "Dashboard auth isn't configured.",
};

export default function LoginPage() {
  const [error, setError] = useState<string | null>(null);
  const [next, setNext] = useState<string>("/");

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const code = params.get("error");
    if (code) setError(ERRORS[code] ?? "Login failed. Please try again.");
    const n = params.get("next");
    if (n && n.startsWith("/")) setNext(n);
  }, []);

  const setup = next.startsWith("/onboarding");

  // New art, and new colours with it, every few seconds or on a tap.
  const [turn, setTurn] = useState(1);
  const art = artName(turn);
  useEffect(() => {
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const timer = window.setTimeout(() => setTurn((value) => value + 1), 4200);
    return () => window.clearTimeout(timer);
  }, [turn]);

  return (
    <main className="mx-auto grid min-h-dvh max-w-[1360px] gap-x-14 px-4 pb-10 sm:px-6 lg:grid-cols-[1fr_1.05fr] lg:px-8 lg:pb-8">
      <LiveColour name={art} />
      <div className="order-2 flex min-w-0 flex-col lg:order-1">
        <div className="hidden h-24 items-center lg:flex">
          <MazliLogo className="h-6" />
        </div>
        <div className="flex flex-1 flex-col pt-8 lg:justify-center lg:pb-24 lg:pt-0">
          <h1 className="max-w-[11ch] text-[52px] font-semibold leading-[0.96] tracking-[-0.055em] sm:text-7xl xl:text-[88px]">
            {setup ? "Bring your community." : "Enter raffles. Win your spot."}
          </h1>
          <p className="mt-5 max-w-[42ch] text-lg leading-snug text-kos-muted">
            {setup
              ? "Sign in with Discord, then pick your server. Setting up takes about two minutes."
              : "Whitelist raffles from your communities, with winners picked at random."}
          </p>

          {error ? (
            <p role="alert" className="mt-6 text-[15px] text-kos-bad">
              {error}
            </p>
          ) : null}

          <DiscordButton
            next={next}
            className="mt-8 min-h-14 self-start px-7 text-lg max-sm:w-full"
          />
          <p className="mt-4 max-w-[46ch] text-sm leading-relaxed text-kos-muted">
            New here? Signing in creates your account. By continuing you agree
            to Mazli’s{" "}
            <a href="/terms" className="underline underline-offset-4">
              terms
            </a>{" "}
            and{" "}
            <a href="/privacy" className="underline underline-offset-4">
              privacy policy
            </a>
            .
          </p>
        </div>
      </div>

      <div className="order-1 -mx-4 sm:-mx-6 lg:order-2 lg:mx-0 lg:py-8">
        <button
          type="button"
          onClick={() => setTurn((value) => value + 1)}
          aria-label="Draw new art"
          className="kos-focus relative block h-[38dvh] w-full transition-transform duration-200 active:scale-[0.985] lg:h-full"
        >
          {[turn - 1, turn].map((value) => (
            <span
              key={value}
              className={`absolute inset-0 ${value === turn ? "kos-wipe" : ""}`}
            >
              <LivelyArt name={artName(value)} />
            </span>
          ))}
        </button>
      </div>
      <div className="order-0 absolute left-4 top-5 lg:hidden">
        <MazliLogo className="h-6" />
      </div>
    </main>
  );
}

/** Any text gives a drawing; these only have to differ from one another. */
const artName = (turn: number) => `kos ${((turn % 40) + 40) % 40}`;

function LivelyArt({ name }: { name: string }) {
  return (
    <span
      data-lively
      onPointerMove={(event) => {
        if (event.pointerType !== "mouse") return;
        const element = event.currentTarget;
        const box = element.getBoundingClientRect();
        const x = ((event.clientX - box.left) / box.width) * 2 - 1;
        const y = ((event.clientY - box.top) / box.height) * 2 - 1;
        element.style.setProperty("--px", x.toFixed(3));
        element.style.setProperty("--py", y.toFixed(3));
      }}
      className="kos-art block h-full w-full lg:kos-cut lg:[--cut:64px]"
    >
      <DrawnArt name={name} initials={false} />
    </span>
  );
}
