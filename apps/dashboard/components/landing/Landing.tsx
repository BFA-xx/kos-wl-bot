"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { DiscordButton } from "@/components/DiscordButton";
import { MazliLogo, MazliMark } from "@/components/MazliLogo";
import { CardStack } from "@/components/live/CardStack";
import { LiveColour, useArtColour } from "@/components/live/LiveColour";
import { DrawnArt } from "@/components/live/DrawnArt";
import { ThemePicker } from "@/components/ThemePicker";
import { artChip } from "@/lib/live-colour";
import portrait from "./outis.png";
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

/** What a raffle takes by hand, and what Mazli does instead. */
const REASONS = [
  {
    job: "Who gets in",
    byHand: "Open profiles one by one to check roles.",
    mazli: "Roles, account age and wallets are checked before anyone enters.",
  },
  {
    job: "Counting entries",
    byHand: "Add up reactions and replies from every app.",
    mazli: "Discord, Telegram and the web fill one list, one entry each.",
  },
  {
    job: "Closing time",
    byHand: "Someone has to be awake for it.",
    mazli: "Entries close on time and winners are drawn at random.",
  },
  {
    job: "Collecting wallets",
    byHand: "Message every winner, then wait.",
    mazli: "Ask for a wallet up front and every winner comes with one.",
  },
  {
    job: "Handing over",
    byHand: "Copy the names into a sheet.",
    mazli: "The winner list goes to Google Sheets, CSV or PDF.",
  },
];

const PLACES = [
  ["#why", "Why Mazli"],
  ["#try", "Try it"],
  ["#made", "Creator"],
] as const;

const FACTS = [
  {
    heading: "If you enter raffles",
    rows: [
      ["One account", "Discord, Telegram and the web all know it’s you."],
      ["No guessing", "You see every step, and which ones are done."],
      ["Wallets on file", "When you win, the team already has the right one."],
      [
        "You hear about it",
        "Mazli tells you when a raffle you entered is drawn.",
      ],
    ],
  },
  {
    heading: "If you run them",
    rows: [
      ["Your rules", "Ask for roles, tasks or a wallet before anyone enters."],
      ["Look first", "Check the winners, then publish when you’re ready."],
      ["Easy to post", "Turn your calendar or your numbers into a picture."],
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
            aria-label="Mazli home"
            className="kos-focus inline-flex h-11 items-center"
          >
            <MazliLogo className="h-6" />
          </Link>
          <nav
            aria-label="On this page"
            className="ml-6 mr-auto hidden items-center gap-7 md:flex"
          >
            {PLACES.map(([href, label]) => (
              <a
                key={href}
                href={href}
                className="kos-focus inline-flex min-h-11 items-center text-[15px] font-medium text-kos-muted transition-colors hover:text-kos-fg"
              >
                {label}
              </a>
            ))}
            <Link
              href="/docs"
              className="kos-focus inline-flex min-h-11 items-center text-[15px] font-medium text-kos-muted transition-colors hover:text-kos-fg"
            >
              Docs
            </Link>
          </nav>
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
                Mazli runs whitelist raffles for communities on Discord,
                Telegram and the web. See what’s open in yours.
              </p>
              <div className="mt-7 flex flex-wrap gap-3">
                <DiscordButton className="min-h-14 px-7 text-lg max-sm:w-full" />
                <a
                  href="#why"
                  className="kos-btn kos-focus min-h-14 px-7 text-lg max-sm:w-full"
                >
                  Why Mazli
                </a>
              </div>
              <p className="mt-4 text-[15px] text-kos-muted">
                Free to use. Signing in makes your account.
              </p>
              <Link
                href="/docs"
                className="kos-focus mt-1 inline-flex min-h-11 items-center rounded-sm text-[17px] font-medium underline underline-offset-4"
              >
                How it works: read the docs
              </Link>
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
          id="why"
          aria-labelledby="why-title"
          className="mx-auto max-w-[1360px] scroll-mt-20 px-4 py-16 sm:px-6 md:py-24 lg:px-8"
        >
          <div className="grid items-end gap-x-16 gap-y-5 md:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)]">
            <h2
              id="why-title"
              className="max-w-[12ch] text-[clamp(40px,7vw,96px)] font-semibold leading-[0.95] tracking-[-0.055em]"
            >
              Skip the busywork.
            </h2>
            <p className="max-w-[44ch] text-lg leading-snug text-kos-muted md:pb-2">
              Running a raffle by hand means checking roles, counting entries
              and chasing wallets. Mazli does that part for your team.
            </p>
          </div>

          <div className="relative mt-10 md:mt-14">
            <div
              aria-hidden
              className="kos-cut absolute inset-y-0 right-0 hidden w-[46%] bg-kos-primary [--cut:40px] md:block"
            />
            <div
              aria-hidden
              className="relative hidden h-20 grid-cols-[20%_34%_46%] items-center text-[15px] font-medium md:grid"
            >
              <span className="col-start-2 text-kos-muted">By hand</span>
              <span className="pl-10 text-kos-on">
                <MazliLogo plain className="h-5" />
              </span>
            </div>
            <dl className="relative border-b border-kos-border md:border-b-0 md:pb-5">
              {REASONS.map((row) => (
                <div
                  key={row.job}
                  className="border-t border-kos-border py-5 md:grid md:grid-cols-[20%_34%_46%] md:items-center md:py-0"
                >
                  <dt className="text-xl font-semibold tracking-[-0.025em] md:pr-6">
                    {row.job}
                  </dt>
                  <dd className="mt-1 text-[17px] leading-snug text-kos-muted md:mt-0 md:py-6 md:pr-10">
                    <span className="sr-only">By hand: </span>
                    {row.byHand}
                  </dd>
                  <dd className="mt-3 flex gap-3 text-lg font-medium leading-snug tracking-[-0.01em] md:mt-0 md:items-center md:py-6 md:pl-10 md:pr-10 md:text-xl md:leading-snug md:text-kos-on">
                    <MazliMark lit className="mt-1 h-4 md:hidden" />
                    <span className="[text-wrap:balance]">
                      <span className="sr-only">With Mazli: </span>
                      {row.mazli}
                    </span>
                  </dd>
                </div>
              ))}
            </dl>
          </div>

          <div className="mt-10 grid gap-x-16 gap-y-10 md:mt-16 md:grid-cols-2">
            {[
              [
                "It’s free.",
                "Run as many raffles as you like on your Discord server. There’s no card to add.",
              ],
              [
                "Nothing to sign.",
                "Members paste a wallet address, and it’s stored encrypted. Mazli never asks anyone to connect a wallet or sign.",
              ],
            ].map(([title, text]) => (
              <div key={title}>
                <h3 className="text-[clamp(34px,4.6vw,60px)] font-semibold leading-none tracking-[-0.05em]">
                  {title}
                </h3>
                <p className="mt-3 max-w-[44ch] text-lg leading-snug text-kos-muted">
                  {text}
                </p>
              </div>
            ))}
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
              Pick your Discord server, add Mazli and choose a channel. It takes
              about two minutes.
            </p>
          </div>
        </section>

        <section
          aria-label="What Mazli does"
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

        <section
          aria-labelledby="made"
          className="mx-auto max-w-[1360px] px-4 py-12 sm:px-6 md:py-16 lg:px-8"
        >
          <div className="grid gap-x-16 gap-y-7 border-t border-kos-border pt-10 md:grid-cols-2 md:pt-12">
            <div className="flex items-center gap-5 self-start">
              <img
                src={portrait.src}
                width={128}
                height={128}
                loading="lazy"
                alt=""
                className="kos-cut h-20 w-20 shrink-0 object-cover [--cut:12px]"
              />
              <div className="min-w-0">
                <h2
                  id="made"
                  className="scroll-mt-32 text-3xl font-semibold leading-none tracking-[-0.04em] sm:text-[40px]"
                >
                  Created by Outis
                </h2>
                <p className="mt-2 text-[17px] leading-snug text-kos-muted">
                  Web3 developer
                </p>
              </div>
            </div>
            <div className="min-w-0">
              <blockquote className="max-w-[36ch] [text-wrap:balance] text-xl font-medium leading-snug tracking-[-0.02em] sm:text-2xl sm:leading-snug">
                “The best system is the one you stop thinking about. It just
                runs.”
              </blockquote>
              <p className="mt-4 max-w-[54ch] text-[17px] leading-snug text-kos-muted">
                Outis builds the software crypto projects launch on, from launch
                sites and dashboards to Telegram and Discord bots. Mintooor,
                artcheck and KOSpay are Outis builds too.
              </p>
              <div className="mt-6 flex flex-wrap gap-3">
                {[
                  ["https://www.realoutis.com", "realoutis.com"],
                  ["https://x.com/heyoutis", "@heyoutis on X"],
                ].map(([href, label]) => (
                  <a
                    key={href}
                    href={href}
                    target="_blank"
                    rel="noreferrer"
                    className="kos-btn kos-focus min-h-11 px-5"
                  >
                    {label}
                  </a>
                ))}
              </div>
            </div>
          </div>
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
          <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
            <MazliLogo className="h-5" />
            <p className="text-[15px] text-kos-muted">Formerly KOS Raffles</p>
          </div>
          <nav aria-label="More" className="flex flex-wrap gap-x-6 text-[15px]">
            <a
              href="https://x.com/heyoutis"
              target="_blank"
              rel="noreferrer"
              className="kos-focus inline-flex min-h-11 items-center font-medium text-kos-muted hover:text-kos-fg"
            >
              Made by Outis
            </a>
            {[
              ["/docs", "Docs"],
              ["/about", "About"],
              ["/privacy", "Privacy"],
              ["/terms", "Terms"],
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
