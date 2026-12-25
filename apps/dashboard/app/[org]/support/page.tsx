import Link from "next/link";
import { SupportContact } from "@/components/SupportContact";
import { PageTitle, SectionTitle } from "@/components/ui";
import { TEAM_ROLES } from "@/lib/team-roles";

export const metadata = { title: "Guide and help — Mazli" };

const STEPS: { title: string; body: string; path: string; link: string }[] = [
  {
    title: "Set up your server",
    body: "Pick your Discord server, add Mazli, and choose where raffles go and who can run them. You need to own the server or have Manage Server.",
    path: "setup",
    link: "Open the setup",
  },
  {
    title: "Make it yours",
    body: "Add a logo and a banner. Members see them in the community list and on every raffle.",
    path: "settings#look",
    link: "Name and pictures",
  },
  {
    title: "Run a raffle",
    body: "Pick the channel, the spots, who can enter and when it ends. The bot posts it within a few seconds. In Discord, /raffle does the same.",
    path: "raffles/new",
    link: "New raffle",
  },
  {
    title: "Watch the entries",
    body: "Open a raffle to see people come in, search them and copy their names. Analytics shows how it goes over time.",
    path: "raffles",
    link: "All raffles",
  },
  {
    title: "Pick the winners",
    body: "A raffle ends by itself, or press End now. The random draw is locked in beforehand, so anyone can check it. Want to look first? Turn on Hold results for review, reroll in private, then publish.",
    path: "reports",
    link: "Finished raffles",
  },
  {
    title: "Collect the wallets",
    body: "Winners are asked for a wallet on the right chain. Download them as a CSV or Excel file.",
    path: "wallets",
    link: "Wallets",
  },
];

const TIPS = [
  "A winner without a wallet isn’t in the address file yet.",
  "Keep known alts and farmers out with /blacklist in Discord.",
  "Every finished raffle has its proof under Reports.",
  "A scheduled raffle pings @everyone when it opens.",
];

export default function SupportPage({ params }: { params: { org: string } }) {
  return (
    <>
      <PageTitle title="Guide and help" />
      <ol className="mb-14 divide-y divide-kos-border border-t border-kos-border">
        {STEPS.map((step, index) => (
          <li
            key={step.title}
            className="grid grid-cols-[3rem_1fr] gap-x-4 gap-y-3 py-6 sm:grid-cols-[5rem_1fr_auto] sm:items-center"
          >
            <span
              aria-hidden
              className="text-5xl font-semibold leading-none tracking-[-0.06em] text-kos-primary sm:text-6xl"
            >
              {index + 1}
            </span>
            <div className="min-w-0">
              <h2 className="text-xl font-semibold tracking-[-0.025em]">
                {step.title}
              </h2>
              <p className="mt-1 max-w-xl text-[15px] leading-relaxed text-kos-muted">
                {step.body}
              </p>
            </div>
            <Link
              href={`/${params.org}/${step.path}`}
              className="kos-btn col-start-2 min-h-11 justify-self-start sm:col-start-3"
            >
              {step.link}
            </Link>
          </li>
        ))}
      </ol>

      <div className="grid gap-x-14 gap-y-12 xl:grid-cols-[1.35fr_1fr]">
        <section>
          <SectionTitle
            action={
              <Link href={`/${params.org}/team`} className="kos-btn min-h-11">
                Open the team
              </Link>
            }
          >
            Who can do what
          </SectionTitle>
          <dl className="divide-y divide-kos-border border-t border-kos-border">
            {Object.entries(TEAM_ROLES).map(([name, body]) => (
              <div
                key={name}
                className="gap-6 py-3 text-[15px] sm:grid sm:grid-cols-[9rem_1fr]"
              >
                <dt className="font-semibold">{name}</dt>
                <dd className="text-kos-muted">{body}</dd>
              </div>
            ))}
          </dl>
        </section>
        <section>
          <SectionTitle>Good to know</SectionTitle>
          <ul className="divide-y divide-kos-border border-t border-kos-border text-[15px]">
            {TIPS.map((tip) => (
              <li key={tip} className="py-3">
                {tip}
              </li>
            ))}
          </ul>
        </section>
      </div>

      <section className="mt-14 border-t border-kos-border pt-8">
        <h2 className="text-2xl font-semibold tracking-[-0.03em]">
          Still stuck?
        </h2>
        <p className="mt-1.5 text-[15px] text-kos-muted">
          <Link
            href="/docs"
            className="kos-focus font-medium text-kos-fg underline underline-offset-4"
          >
            The docs
          </Link>{" "}
          explain every page and command. Or write to the Mazli team. We usually
          answer within a day.
        </p>
        <SupportContact />
      </section>
    </>
  );
}
