import { legacyTaskDisplayLabel } from "@/lib/legacy-raffle-tasks";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound, permanentRedirect } from "next/navigation";
import type { ReactNode } from "react";
import { KosLogo } from "@/components/KosLogo";
import { PublicThemeBridge } from "@/components/PublicThemeBridge";
import { PublicColour } from "@/components/live/LiveColour";
import { Rolling } from "@/components/live/Rolling";
import { RaffleArt } from "@/components/member/RaffleArt";
import { RaffleTiming } from "@/components/member/RaffleTiming";
import { PublicEntry } from "@/components/public/PublicEntry";
import { spotsText } from "@/lib/member-raffles";
import { sanitizeHttpUrl } from "@/lib/raffle-input";
import { xProfileUrl } from "@/lib/organization-social";
import {
  canonicalRaffleBannerUrl,
  inferRaffleKind,
  parsePublicRaffleReference,
  publicRafflePath,
  publicRaffleUrl,
} from "@/lib/raffle-share";
import { getPublicRaffle } from "@/lib/public-raffle";
import { TASK_TYPE_LABELS } from "@/lib/verify";
import { walletChainLabel } from "@/lib/wallet-validation";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function generateMetadata({
  params,
}: {
  params: { id: string };
}): Promise<Metadata> {
  const id = parsePublicRaffleReference(params.id);
  const data = id ? await getPublicRaffle(id) : null;
  if (!data) return { title: "Raffle not found · KOS" };

  const { raffle, organization } = data;
  const title = `${raffle.projectName} · ${raffle.title}`;
  const description =
    raffle.description?.trim().slice(0, 200) ||
    `Join ${organization.name}'s ${raffle.projectName} raffle on KOS.`;
  const identity = {
    raffleId: raffle.id,
    organizationSlug: organization.slug,
    projectName: raffle.projectName,
  };
  const url = publicRaffleUrl(identity);
  const bannerUrl = canonicalRaffleBannerUrl(raffle.id, raffle.bannerUrl);

  return {
    title: `${title} · KOS Raffles`,
    description,
    alternates: { canonical: url },
    openGraph: {
      type: "website",
      url,
      siteName: "KOS Raffles",
      title,
      description,
      ...(bannerUrl
        ? {
            images: [
              { url: bannerUrl, alt: `${raffle.projectName} raffle banner` },
            ],
          }
        : {}),
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      ...(bannerUrl ? { images: [bannerUrl] } : {}),
    },
    robots: { index: true, follow: true },
  };
}

export default async function ShareableRafflePage({
  params,
}: {
  params: { id: string };
}) {
  const id = parsePublicRaffleReference(params.id);
  const data = id ? await getPublicRaffle(id) : null;
  if (!data) notFound();

  const { raffle, organization } = data;
  const identity = {
    raffleId: raffle.id,
    organizationSlug: organization.slug,
    projectName: raffle.projectName,
  };
  const canonicalPath = publicRafflePath(identity);
  if (params.id !== canonicalPath.slice("/r/".length)) {
    permanentRedirect(canonicalPath);
  }
  const requirements = (raffle.requirements ?? {}) as Record<string, unknown>;
  const legacyTasks = getLegacyTasks(requirements);
  const steps = [
    ...(raffle.eligibleRoles.length
      ? [
          {
            key: "roles",
            label: `Hold ${raffle.roleMatchMode === "ALL" ? "every role" : raffle.eligibleRoles.length > 1 ? "any of these roles" : "this role"}`,
            detail: raffle.eligibleRoles
              .map((role) => role.roleName)
              .join(", "),
          },
        ]
      : [
          {
            key: "member",
            label: `Be a member of ${raffle.guild.name || organization.name}`,
            detail: "Any role can enter",
          },
        ]),
    ...(raffle.requireWallet
      ? [
          {
            key: "wallet",
            label: "Save a wallet",
            detail: raffle.walletChains.map(walletChainLabel).join(", "),
          },
        ]
      : []),
    ...legacyTasks,
    ...raffle.RaffleTask.map((item) => ({
      key: item.task.id,
      label: item.task.title,
      detail: [
        item.task.description || TASK_TYPE_LABELS[item.task.type],
        item.required ? null : "optional",
      ]
        .filter(Boolean)
        .join(", "),
      url: taskConfigUrl(item.task.config),
    })),
  ];
  const rules = getRules(requirements, {
    requireWallet: raffle.requireWallet,
  });
  const kind = inferRaffleKind(raffle.title);
  const bannerUrl = canonicalRaffleBannerUrl(raffle.id, raffle.bannerUrl);
  const projectUrl = sanitizeHttpUrl(raffle.externalUrl);
  const underReview =
    raffle.status === "ENDED" &&
    raffle.holdResults &&
    !raffle.resultsPublishedAt;
  const winners = raffle.status === "ENDED" ? raffle.winners : [];
  const canJoin = raffle.status === "LIVE" || raffle.status === "UPCOMING";
  // A title of just "GTD" or "FCFS" is already said by the spots line.
  const title =
    raffle.title.trim().toUpperCase() === kind ? null : raffle.title;

  return (
    <main className="kos-public-dark dark min-h-dvh bg-kos-bg text-kos-fg [color-scheme:dark]">
      <div aria-hidden className="kos-blend" />
      <PublicThemeBridge />
      <PublicColour src={bannerUrl} name={raffle.projectName} />
      <div className="mx-auto max-w-[1280px] px-4 pb-32 sm:px-6 md:pb-12">
        <header className="flex h-16 items-center md:h-20">
          <Link
            href="/"
            aria-label="KOS home"
            className="kos-focus inline-flex h-11 items-center"
          >
            <KosLogo />
          </Link>
        </header>

        <article className="md:grid md:grid-cols-[minmax(0,1.35fr)_minmax(340px,1fr)] md:gap-10 lg:gap-14">
          <div className="-mx-4 sm:-mx-6 md:mx-0">
            <RaffleArt
              lively
              whole
              src={bannerUrl}
              name={raffle.projectName}
              className="h-[300px] w-full sm:h-[380px] md:kos-cut md:sticky md:top-6 md:h-[min(640px,calc(100dvh-3rem))] md:[--cut:56px]"
            />
          </div>

          <div className="min-w-0 pt-5 md:pt-0">
            <h1 className="break-words text-[40px] font-semibold leading-none tracking-[-0.04em] lg:text-6xl">
              {raffle.projectName}
            </h1>
            {title ? (
              <p className="mt-2.5 text-xl font-medium tracking-[-0.02em]">
                {title}
              </p>
            ) : null}
            <p className="mt-2.5 text-[15px] text-kos-muted lg:text-base">
              {spotsText(raffle)} from {organization.name}
              {raffle.hideEntries || raffle.status === "UPCOMING" ? null : (
                <>
                  , <Rolling value={raffle.entryCount} /> entered
                </>
              )}
            </p>

            <RaffleTiming
              status={raffle.status}
              startAt={raffle.startAt.toISOString()}
              endAt={raffle.endAt.toISOString()}
              over={
                underReview
                  ? "Results in review"
                  : winners.length
                    ? `${winners.length.toLocaleString("en-US")} ${winners.length === 1 ? "winner" : "winners"}`
                    : "Entries are closed"
              }
            />

            {underReview ? (
              <p className="mb-5 max-w-[60ch] text-[15px] leading-relaxed text-kos-muted">
                The team is checking this draw. Winners appear here once the
                results are published.
              </p>
            ) : null}

            {winners.length ? (
              <ol className="mb-6 border-b border-kos-border">
                {winners.map((winner) => (
                  <li
                    key={winner.id}
                    className="flex min-h-[52px] items-center gap-4 border-t border-kos-border py-2"
                  >
                    <span className="w-8 shrink-0 text-kos-muted tabular-nums">
                      {winner.position}
                    </span>
                    <span className="min-w-0 break-words font-medium">
                      {winner.username}
                    </span>
                  </li>
                ))}
              </ol>
            ) : null}

            {raffle.description ? (
              <p className="mb-5 max-w-[60ch] whitespace-pre-line break-words text-[15px] leading-relaxed text-kos-muted">
                {raffle.description}
              </p>
            ) : null}

            {canJoin ? (
              <PublicEntry
                raffleId={raffle.id}
                status={raffle.status}
                steps={steps}
                artUrl={bannerUrl}
                name={raffle.projectName}
                loginHref={`/api/auth/discord/login?next=${encodeURIComponent(canonicalPath)}`}
              />
            ) : null}

            <section className="mt-8">
              <h2 className="text-lg font-semibold tracking-[-0.02em]">
                Rules
              </h2>
              <ul className="mt-2 max-w-[60ch] space-y-2 text-[15px] leading-relaxed text-kos-muted">
                {rules.map((rule) => (
                  <li key={rule}>{rule}</li>
                ))}
              </ul>
            </section>

            <section className="mt-8">
              <h2 className="text-lg font-semibold tracking-[-0.02em]">Host</h2>
              <p className="mt-2 text-[15px] text-kos-muted">
                {raffle.createdByName
                  ? `${raffle.createdByName}, ${organization.name}`
                  : organization.name}
              </p>
              <div className="mt-1 flex flex-wrap gap-x-6">
                {projectUrl ? (
                  <PublicLink href={projectUrl}>Project website</PublicLink>
                ) : null}
                {organization.xHandle ? (
                  <PublicLink href={xProfileUrl(organization.xHandle)}>
                    @{organization.xHandle} on X
                  </PublicLink>
                ) : null}
              </div>
            </section>

            {winners.length && raffle.drawSeedHash ? (
              <p className="mt-6 break-all text-sm leading-relaxed text-kos-muted">
                Draw commitment: {raffle.drawSeedHash}
              </p>
            ) : null}
          </div>
        </article>

        <footer className="mt-14 flex flex-wrap gap-x-6 text-sm text-kos-muted">
          <span className="inline-flex min-h-11 items-center">
            Raffle #{raffle.id}
          </span>
          <Link
            href="/about"
            className="kos-focus inline-flex min-h-11 items-center hover:text-kos-fg"
          >
            About KOS
          </Link>
          <Link
            href="/privacy"
            className="kos-focus inline-flex min-h-11 items-center hover:text-kos-fg"
          >
            Privacy
          </Link>
        </footer>
      </div>
    </main>
  );
}

function PublicLink({ href, children }: { href: string; children: ReactNode }) {
  return (
    <a
      href={href}
      target="_blank"
      rel="noreferrer"
      className="kos-focus inline-flex min-h-11 items-center text-[15px] font-medium underline underline-offset-4"
    >
      {children}
    </a>
  );
}

function getLegacyTasks(requirements: Record<string, unknown>) {
  if (!Array.isArray(requirements.tasks)) return [];
  return requirements.tasks.flatMap((item, index) => {
    if (!item || typeof item !== "object") return [];
    const task = item as { label?: unknown; url?: unknown };
    const label = typeof task.label === "string" ? task.label.trim() : "";
    if (!label) return [];
    const url = sanitizeHttpUrl(task.url);
    return [
      {
        key: `legacy-${index}-${label}`,
        label: legacyTaskDisplayLabel(label, url),
        detail: "Confirm it when you enter",
        url: url || undefined,
      },
    ];
  });
}

function taskConfigUrl(config: unknown): string | undefined {
  if (!config || typeof config !== "object") return undefined;
  const value = config as Record<string, unknown>;
  for (const key of ["url", "tweetUrl", "inviteUrl"]) {
    const url = sanitizeHttpUrl(value[key]);
    if (url) return url;
  }
  return undefined;
}

function getRules(
  requirements: Record<string, unknown>,
  options: { requireWallet: boolean },
): string[] {
  const configured = requirements.rules;
  const custom = Array.isArray(configured)
    ? configured.filter(
        (rule): rule is string =>
          typeof rule === "string" && Boolean(rule.trim()),
      )
    : typeof configured === "string" && configured.trim()
      ? configured
          .split("\n")
          .map((rule) => rule.trim())
          .filter(Boolean)
      : [];
  if (custom.length) return custom.slice(0, 12);

  return [
    "One entry per Discord account. Duplicate entries are blocked.",
    "You must remain eligible until the raffle closes.",
    ...(options.requireWallet
      ? ["Register a supported wallet before joining."]
      : []),
    "Winners are selected by KOS's verifiable draw engine.",
  ];
}
