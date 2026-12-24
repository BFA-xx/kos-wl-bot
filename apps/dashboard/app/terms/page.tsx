import type { Metadata } from "next";
import Link from "next/link";
import { MazliLogo } from "@/components/MazliLogo";

export const metadata: Metadata = { title: "Mazli Terms of Service" };

export default function TermsPage() {
  return (
    <main className="mx-auto max-w-[72ch] px-5 py-6 sm:py-10">
      <Link
        href="/about"
        aria-label="About Mazli"
        className="kos-focus inline-flex h-11 items-center"
      >
        <MazliLogo />
      </Link>
      <article className="mt-8 space-y-4 leading-relaxed [&_a]:underline [&_a]:underline-offset-4 [&_h2]:tracking-[-0.02em]">
        <h1 className="text-4xl font-semibold leading-[1.05] tracking-[-0.04em] sm:text-5xl">
          Mazli Terms of Service
        </h1>
        <p>Effective date: December 24, 2026</p>
        <p>
          Mazli, formerly KOS Raffles, is operated by KOS. Outis is the contact.
          These terms cover the Mazli website, the Mazli Discord bot and the
          Mazli Telegram bot. By using any of them you agree to these terms. If
          you don’t agree, please don’t use Mazli.
        </p>
        <h2 className="pt-4 text-xl font-semibold">What Mazli does</h2>
        <p>
          Mazli helps communities run whitelist raffles. It shows raffles,
          checks who can enter, records entries, picks or records winners, and
          collects wallet addresses for the community team. Mazli is free to use
          and does not take payments.
        </p>
        <h2 className="pt-4 text-xl font-semibold">Who can use it</h2>
        <p>
          You must be old enough to use Discord, or Telegram if you use Mazli
          there, in the country where you live. A community may set a higher age
          or other limits for its own raffles. You are responsible for what
          happens through your account.
        </p>
        <h2 className="pt-4 text-xl font-semibold">Raffles and winners</h2>
        <ul className="list-disc space-y-2 pl-5">
          <li>
            <strong>Communities run their own raffles.</strong> The community
            team sets the rules, the number of spots, who can enter and how
            winners are chosen. The team can change or cancel a raffle, and can
            remove or replace a winner.
          </li>
          <li>
            <strong>A win is a place on the community’s list.</strong> The
            community or its partner project delivers the spot or prize. Mazli
            does not hold prizes and cannot promise that a project will deliver,
            launch or have any value.
          </li>
          <li>
            <strong>Problems with a raffle</strong> should go to the community
            that ran it first. You can also tell us about a raffle that breaks
            these terms.
          </li>
          <li>
            <strong>Nothing on Mazli is financial advice.</strong> Check a
            project yourself before you use your wallet with it.
          </li>
        </ul>
        <h2 className="pt-4 text-xl font-semibold">Wallets</h2>
        <p>
          Mazli only asks for public wallet addresses. It never asks for a seed
          phrase or private key, and it never asks you to connect a wallet or
          sign anything. Make sure the address you save is correct and yours.
          Mazli cannot recover anything sent to a wrong address.
        </p>
        <h2 className="pt-4 text-xl font-semibold">What isn’t allowed</h2>
        <ul className="list-disc space-y-2 pl-5">
          <li>Entering with more than one account, or with bots or scripts.</li>
          <li>Sending fake proof, or pretending to be someone else.</li>
          <li>
            Running fake raffles, or using Mazli for scams, harassment or
            anything illegal.
          </li>
          <li>
            Trying to break into Mazli, overload it, or get other people’s
            information.
          </li>
          <li>Breaking the rules of Discord, Telegram, X or Google.</li>
        </ul>
        <h2 className="pt-4 text-xl font-semibold">
          If you run raffles for a community
        </h2>
        <p>
          You are responsible for your raffles. Describe them honestly, follow
          the laws on raffles and giveaways that apply to you, and hand over
          what you offered. Use winner lists and wallet addresses only to
          deliver rewards, and share them only with people who need them for
          that.
        </p>
        <h2 className="pt-4 text-xl font-semibold">Ending access</h2>
        <p>
          You can stop using Mazli at any time, and a community can remove the
          bots from its server or group. We may limit or remove an account,
          raffle or community that breaks these terms or puts other people at
          risk.
        </p>
        <h2 className="pt-4 text-xl font-semibold">
          Other services, and what we can’t promise
        </h2>
        <p>
          Mazli works with Discord, Telegram, X and Google, but is not owned or
          endorsed by them. Their own terms apply when you use them.
        </p>
        <p>
          Mazli is provided as it is. We work to keep it running and correct,
          but we can’t promise it will always be available or free of mistakes.
          As far as the law allows, KOS and Outis are not responsible for losses
          that come from using Mazli, from a community’s raffle, or from a
          project you joined through one. Nothing here removes rights that the
          law gives you.
        </p>
        <h2 className="pt-4 text-xl font-semibold">Privacy and changes</h2>
        <p>
          The <Link href="/privacy">Mazli Privacy Policy</Link> explains what
          information Mazli keeps and why. We may update these terms. The date
          at the top shows when they last changed, and using Mazli after a
          change means you accept the new terms.
        </p>
        <h2 className="pt-4 text-xl font-semibold">Contact</h2>
        <p>
          Contact Outis at{" "}
          <a href="mailto:Theonlyrealoutis@gmail.com">
            Theonlyrealoutis@gmail.com
          </a>{" "}
          with questions about these terms or to report a problem.
        </p>
      </article>
    </main>
  );
}
