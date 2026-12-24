import type { Metadata } from "next";
import Link from "next/link";
import { MazliLogo } from "@/components/MazliLogo";

export const metadata: Metadata = { title: "About Mazli" };

export default function AboutPage() {
  return (
    <main className="mx-auto max-w-[68ch] space-y-5 px-5 py-6 text-lg leading-relaxed sm:py-10">
      <Link
        href="/login"
        aria-label="Mazli"
        className="kos-focus inline-flex h-11 items-center"
      >
        <MazliLogo />
      </Link>
      <h1 className="pt-8 text-5xl font-semibold leading-none tracking-[-0.045em] sm:text-6xl">
        Mazli
      </h1>
      <p>
        Mazli, formerly KOS Raffles, helps communities run Discord and web
        raffles. Community teams can set entry requirements, collect wallet
        addresses for reward distribution, draw winners, and publish results.
      </p>
      <p>
        Community admins can optionally connect Google Sheets to create and
        update winner lists in their Google Drive and share them with reward
        partners. Mazli uses the connected account to manage the spreadsheets it
        creates for this feature.
      </p>
      <p>
        The name comes from mazal, the Hebrew word for luck. The M in the logo
        is two raffle tickets, and the lit one won. Mazli is created by{" "}
        <a
          href="https://www.realoutis.com"
          target="_blank"
          rel="noreferrer"
          className="font-medium underline underline-offset-4"
        >
          Outis
        </a>
        .
      </p>
      <nav
        aria-label="Mazli"
        className="flex flex-wrap items-center gap-x-6 gap-y-3 pt-4 text-base"
      >
        <Link href="/login" className="kos-btn-primary min-h-12 px-6 text-base">
          Sign in to Mazli
        </Link>
        <Link
          href="/privacy"
          className="kos-focus inline-flex min-h-11 items-center font-medium underline underline-offset-4"
        >
          Privacy policy
        </Link>
        <Link
          href="/terms"
          className="kos-focus inline-flex min-h-11 items-center font-medium underline underline-offset-4"
        >
          Terms
        </Link>
      </nav>
    </main>
  );
}
