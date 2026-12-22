"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { DiscordButton } from "@/components/DiscordButton";
import { KosLogo } from "@/components/KosLogo";
import { CardStack } from "@/components/live/CardStack";
import { LiveColour, useArtColour } from "@/components/live/LiveColour";
import { DrawnArt } from "@/components/live/DrawnArt";
import { ThemePicker } from "@/components/ThemePicker";
import { artChip } from "@/lib/live-colour";
import { TryRaffle } from "./TryRaffle";

/** `art` is any text; it only decides which drawing the card gets. */
const CARDS = [
  {
    art: "kos 2",
    title: "Enter in Discord",
    text: "Press the button under the raffle post.",
  },
  {
    art: "kos 9",
    title: "Or in Telegram",
    text: "Raffles reach your groups there too.",
  },
  {
    art: "kos 5",
    title: "Or right here",
    text: "Every raffle has its own page to share.",
  },
  {
    art: "kos 14",
    title: "See what’s left",
    text: "Each step shows if you’ve done it.",
  },
  {
    art: "kos 7",
    title: "One set of wallets",
    text: "Save them once, use them for every win.",
  },
  {
    art: "kos 11",
    title: "Then you’re in",
    text: "Winners get a card worth posting.",
  },
];

const FACTS = [
  {
    heading: "If you enter raffles",
    rows: [
      ["One account", "Discord, Telegram and the web all know it’s you."],
      ["No guessing", "You see every step, and which ones are done."],
      ["Wallets on file", "When you win, the team already has the right one."],
      [
        "You hear about it",
        "KOS tells you when a raffle you entered is drawn.",
      ],
    ],
  },
  {
    heading: "If you run them",
    rows: [
      ["Your rules", "Ask for roles, tasks or a wallet before anyone enters."],
      [
        "It ends itself",
        "Entries close on time and winners are drawn at random.",
      ],
      ["Sheets, ready", "Send winners and their wallets to a Google Sheet."],
      ["Every collab", "Partners, spots and deadlines sit in one place."],
    ],
  },
];

/** What visitors see before they sign in. */
export function Landing() {
  const [index, setIndex] = useState(0);
  const [name, setName] = useState("My first raffle");
  const [playing, setPlaying] = useState(false);
  const hero = useRef<HTMLElement>(null);
  const example = useRef<HTMLElement>(null);

  // The page takes its colours from whatever fills the screen.
  useEffect(() => {
    if (!example.current) return;
    const observer = new IntersectionObserver(
      ([entry]) => setPlaying(entry!.isIntersecting),
      { rootMargin: "-45% 0px -45% 0px" },
    );
    observer.observe(example.current);
    return () => observer.disconnect();
  }, []);

  // The bar only needs its backing once something scrolls under it.
  const [scrolled, setScrolled] = useState(false);
  useEffect(() => {
    const look = () => setScrolled(window.scrollY > 8);
    look();
    window.addEventListener("scroll", look, { passive: true });
    return () => window.removeEventListener("scroll", look);
  }, []);

  // The stack turns by itself until someone takes over, and waits while a
  // mouse rests on it.
  const [taken, setTaken] = useState(false);
  const [resting, setResting] = useState(false);
  useEffect(() => {
    if (taken || playing || resting) return;
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const timer = window.setTimeout(() => {
      const box = hero.current?.getBoundingClientRect();
      if (box && box.bottom > 200 && !document.hidden)
        setIndex((value) => (value + 1) % CARDS.length);
    }, 4200);
    return () => window.clearTimeout(timer);
  }, [index, taken, playing, resting]);
  function turn(to: number) {
    setTaken(true);
    setIndex(to);
  }

  return (
    <div className="overflow-x-clip">
      <LiveColour name={playing ? name : CARDS[index]!.art} />
      <header data-clear={!scrolled} className="kos-bar sticky top-0 z-30">
        <div className="mx-auto flex h-16 max-w-[1360px] items-center justify-between gap-4 px-4 sm:px-6 md:h-20 lg:px-8">
          <Link
            href="/"
            aria-label="KOS home"
            className="kos-focus inline-flex h-11 items-center"
          >
            <KosLogo className="h-6" />
          </Link>
          <div className="flex items-center gap-2">
            <ThemePicker />
            <Link href="/login" className="kos-btn kos-focus min-h-11 px-5">
              Sign in
            </Link>
          </div>
        </div>
      </header>

      <main>
        <section
          ref={hero}
          className="mx-auto max-w-[1360px] px-4 pb-16 pt-6 sm:px-6 md:min-h-[calc(100dvh-5rem)] md:pt-4 lg:px-8"
        >
          <h1 className="-ml-[0.06em] text-[clamp(46px,13.6vw,96px)] font-semibold leading-[0.93] tracking-[-0.06em] lg:text-[clamp(96px,11.4vw,172px)]">
            <span className="kos-line">
              <span>Enter raffles.</span>
            </span>
            <span className="kos-line">
              <span className="[animation-delay:90ms]">Win your spot.</span>
            </span>
          </h1>
          <div className="mt-6 grid gap-x-14 gap-y-9 md:mt-10 md:grid-cols-[minmax(0,1fr)_minmax(0,1.35fr)]">
            <div className="md:pt-3">
              <p className="max-w-[34ch] text-lg leading-snug text-kos-muted sm:text-xl sm:leading-snug">
                KOS runs whitelist raffles for communities on Discord, Telegram
                and the web. See what’s open in yours.
              </p>
              <DiscordButton className="mt-7 min-h-14 px-7 text-lg max-sm:w-full" />
              <p className="mt-4 text-[15px] text-kos-muted">
                New here? Signing in makes your account.
              </p>
            </div>
            <div
              onPointerEnter={() => setResting(true)}
              onPointerLeave={() => setResting(false)}
              onPointerDown={() => setTaken(true)}
              onFocus={() => setTaken(true)}
            >
              <CardStack
                items={CARDS}
                keyOf={(card) => card.art}
                index={index}
                onIndex={turn}
                className="mr-9 h-[300px] [--peek:26px] sm:mr-16 sm:h-[380px] sm:[--peek:44px] lg:h-[430px]"
              >
                {(card, top) => (
                  <HeroCard
                    card={card}
                    top={top}
                    onNext={() => turn((index + 1) % CARDS.length)}
                  />
                )}
              </CardStack>
            </div>
          </div>
        </section>

        <section
          ref={example}
          aria-labelledby="try"
          className="mx-auto max-w-[1360px] scroll-mt-24 px-4 py-16 sm:px-6 md:py-28 lg:px-8"
        >
          <h2
            id="try"
            className="max-w-[12ch] text-[clamp(40px,7vw,96px)] font-semibold leading-[0.95] tracking-[-0.055em]"
          >
            Run one right now.
          </h2>
          <p className="mt-4 max-w-[46ch] text-lg leading-snug text-kos-muted">
            Set up an example raffle, enter it and draw the winners. Nothing
            here is saved or sent.
          </p>
          <TryRaffle name={name} onName={setName} />
          <div className="mt-12 flex flex-wrap items-center gap-x-6 gap-y-4">
            <Link
              href="/login?next=/onboarding"
              data-magnetic
              className="kos-btn min-h-14 px-7 text-lg max-sm:w-full"
            >
              Set up your community
            </Link>
            <p className="max-w-[40ch] text-[15px] leading-snug text-kos-muted">
              Pick your Discord server, add KOS and choose a channel. It takes
              about two minutes.
            </p>
          </div>
        </section>

        <section
          aria-label="What KOS does"
          className="mx-auto grid max-w-[1360px] gap-x-16 gap-y-16 px-4 py-16 sm:px-6 md:grid-cols-2 md:py-24 lg:px-8"
        >
          {FACTS.map((group) => (
            <div key={group.heading} className="min-w-0">
              <h2 className="text-3xl font-semibold tracking-[-0.04em] sm:text-[40px]">
                {group.heading}
              </h2>
              <dl className="mt-6 border-b border-kos-border">
                {group.rows.map(([title, text]) => (
                  <div
                    key={title}
                    className="grid gap-x-6 gap-y-1 border-t border-kos-border py-5 sm:grid-cols-[minmax(0,11rem)_1fr] sm:items-baseline"
                  >
                    <dt className="text-lg font-semibold tracking-[-0.02em]">
                      {title}
                    </dt>
                    <dd className="text-[17px] leading-snug text-kos-muted">
                      {text}
                    </dd>
                  </div>
                ))}
              </dl>
            </div>
          ))}
        </section>

        <section className="mx-auto max-w-[1360px] px-4 pb-24 pt-10 sm:px-6 md:pb-36 md:pt-20 lg:px-8">
          <h2 className="max-w-[13ch] text-[clamp(46px,10vw,148px)] font-semibold leading-[0.93] tracking-[-0.06em]">
            See what’s open.
          </h2>
          <DiscordButton className="mt-9 min-h-16 px-9 text-xl max-sm:w-full" />
        </section>
      </main>

      <footer className="border-t border-kos-border">
        <div className="mx-auto flex max-w-[1360px] flex-wrap items-center justify-between gap-x-8 gap-y-2 px-4 py-6 sm:px-6 lg:px-8">
          <KosLogo className="h-5" />
          <nav aria-label="More" className="flex gap-6 text-[15px]">
            {[
              ["/about", "About"],
              ["/privacy", "Privacy"],
            ].map(([href, label]) => (
              <Link
                key={href}
                href={href!}
                className="kos-focus inline-flex min-h-11 items-center font-medium text-kos-muted hover:text-kos-fg"
              >
                {label}
              </Link>
            ))}
          </nav>
        </div>
      </footer>
    </div>
  );
}

function HeroCard({
  card,
  top,
  onNext,
}: {
  card: (typeof CARDS)[number];
  top: boolean;
  onNext: () => void;
}) {
  const colour = useArtColour(null, card.art);
  const chip = colour ? artChip(colour) : null;
  return (
    <button
      type="button"
      tabIndex={top ? undefined : -1}
      aria-label={`${card.title}. ${card.text} Show the next card`}
      onClick={onNext}
      onPointerMove={(event) => {
        if (event.pointerType !== "mouse") return;
        const element = event.currentTarget;
        const box = element.getBoundingClientRect();
        const at = (value: number, start: number, size: number) =>
          (((value - start) / size) * 2 - 1).toFixed(3);
        element.style.setProperty(
          "--px",
          at(event.clientX, box.left, box.width),
        );
        element.style.setProperty(
          "--py",
          at(event.clientY, box.top, box.height),
        );
      }}
      data-lively
      className="kos-art kos-focus relative block h-full w-full cursor-[inherit] text-left"
    >
      <span className="kos-cut block h-full w-full [--cut:34px] sm:[--cut:48px]">
        <DrawnArt name={card.art} initials={false} />
      </span>
      <span
        className="absolute bottom-0 right-0 max-w-[88%] py-4 pl-5 pr-6 sm:max-w-[70%] sm:py-5 sm:pl-6 sm:pr-8"
        style={{ background: chip?.fill, color: chip?.ink }}
      >
        <span className="block text-[26px] font-semibold leading-none tracking-[-0.04em] sm:text-[34px]">
          {card.title}
        </span>
        <span className="mt-2 block text-[15px] leading-snug sm:text-base sm:leading-snug">
          {card.text}
        </span>
      </span>
    </button>
  );
}
