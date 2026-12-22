import type { Metadata } from "next";
import Link from "next/link";
import { KosLogo } from "@/components/KosLogo";

export const metadata: Metadata = { title: "About KOS Raffles" };

export default function AboutPage() {
  return (
    <main className="mx-auto max-w-[68ch] space-y-5 px-5 py-6 text-lg leading-relaxed sm:py-10">
      <Link
        href="/login"
        aria-label="KOS"
        className="kos-focus inline-flex h-11 items-center"
      >
        <KosLogo />
      </Link>
      <h1 className="pt-8 text-5xl font-semibold leading-none tracking-[-0.045em] sm:text-6xl">
        KOS Raffles
      </h1>
      <p>
        KOS Raffles helps communities run Discord and web raffles. Community
        teams can set entry requirements, collect wallet addresses for reward
        distribution, draw winners, and publish results.
      </p>
      <p>
        Community admins can optionally connect Google Sheets to create and
        update winner lists in their Google Drive and share them with reward
        partners. KOS uses the connected account to manage the spreadsheets it
        creates for this feature.
      </p>
      <nav
        aria-label="KOS Raffles"
        className="flex flex-wrap items-center gap-x-6 gap-y-3 pt-4 text-base"
      >
        <Link href="/login" className="kos-btn-primary min-h-12 px-6 text-base">
          Sign in to KOS Raffles
        </Link>
        <Link
          href="/privacy"
          className="kos-focus inline-flex min-h-11 items-center font-medium underline underline-offset-4"
        >
          Privacy policy
        </Link>
      </nav>
    </main>
  );
}
