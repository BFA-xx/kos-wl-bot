import { raffleStepUrl } from "@kos/db/raffle-steps";
import { legacyTaskDisplayLabel } from "@/lib/legacy-raffle-tasks";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound, permanentRedirect } from "next/navigation";
import { MazliLogo } from "@/components/MazliLogo";
import { PublicThemeBridge } from "@/components/PublicThemeBridge";
import { PublicColour } from "@/components/live/LiveColour";
import {
  AboutProject,
  RaffleHead,
  RafflePage,
} from "@/components/member/RafflePage";
import { RaffleTiming } from "@/components/member/RaffleTiming";
import { PublicEntry } from "@/components/public/PublicEntry";
import { raffleFacts, raffleProject } from "@/lib/raffle-project";
import { sanitizeHttpUrl } from "@/lib/raffle-input";
import { xProfileUrl } from "@/lib/organization-social";
import {
  PUBLIC_RAFFLE_ORIGIN,
  canonicalRaffleBannerUrl,
  parsePublicRaffleReference,
  publicRafflePath,
  publicRaffleUrl,
} from "@/lib/raffle-share";
import { getPublicRaffle } from "@/lib/public-raffle";
import { bannerSource, rafflePreviewPath } from "@/lib/raffle-preview";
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
  if (!data) return { title: "Raffle not found · Mazli" };

  const { raffle, organization } = data;
  const title = `${raffle.projectName} · ${raffle.title}`;
  const description =
    raffle.description?.trim().slice(0, 200) ||
    `Join ${organization.name}'s ${raffle.projectName} raffle on Mazli.`;
  const identity = {
    raffleId: raffle.id,
    organizationSlug: organization.slug,
    projectName: raffle.projectName,
  };
  const url = publicRaffleUrl(identity);
  const bannerUrl = canonicalRaffleBannerUrl(raffle.id, raffle.bannerUrl);
  // A banner from anywhere else is shown as it is.
  const picture =
    bannerUrl && !bannerSource(bannerUrl)
      ? { url: bannerUrl, alt: `${raffle.projectName} raffle banner` }
      : {
          url: `${PUBLIC_RAFFLE_ORIGIN}${rafflePreviewPath({
            raffleId: raffle.id,
            projectName: raffle.projectName,
            title: raffle.title,
            community: organization.name,
            bannerUrl,
          })}`,
          width: 1200,
          height: 630,
          alt: `${raffle.projectName} raffle on Mazli`,
        };

  return {
    title: `${title} · Mazli`,
    description,
    alternates: { canonical: url },
    openGraph: {
      type: "website",
      url,
      siteName: "Mazli",
      title,
      description,
      images: [picture],
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images: [picture],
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
  const bannerUrl = canonicalRaffleBannerUrl(raffle.id, raffle.bannerUrl);
  const project = raffleProject({
    projectName: raffle.projectName,
    hostHandle: organization.xHandle,
    externalUrl: raffle.externalUrl,
    followUrls: steps.map((step) => ("url" in step ? step.url : null)),
    partner: raffle.collaborationLink?.collaboration.partner,
  });
  const underReview =
    raffle.status === "ENDED" &&
    raffle.holdResults &&
    !raffle.resultsPublishedAt;
  const winners = raffle.status === "ENDED" ? raffle.winners : [];
  const canJoin = raffle.status === "LIVE" || raffle.status === "UPCOMING";

  return (
    <main className="kos-public-dark dark min-h-dvh bg-kos-bg text-kos-fg [color-scheme:dark]">
      <div aria-hidden className="kos-blend" />
      <PublicThemeBridge />
      <PublicColour src={bannerUrl} name={raffle.projectName} />
      <div className="mx-auto max-w-[1280px] px-4 pb-32 sm:px-6 md:pb-12">
        <header className="flex h-16 items-center md:h-20">
          <Link
            href="/"
            aria-label="Mazli home"
            className="kos-focus inline-flex h-11 items-center"
          >
            <MazliLogo />
          </Link>
        </header>

        <RafflePage
          art={bannerUrl}
          name={raffle.projectName}
          stickAt="lg:top-6"
          head={
            <RaffleHead
              name={raffle.projectName}
              logoUrl={project.logoUrl}
              host={
                <>
                  Hosted by{" "}
                  {organization.xHandle ? (
                    <a
                      href={xProfileUrl(organization.xHandle)}
                      target="_blank"
                      rel="noreferrer"
                      className="kos-focus font-medium text-kos-fg underline-offset-4 hover:underline"
                    >
                      {organization.name}
                    </a>
                  ) : (
                    <span className="font-medium text-kos-fg">
                      {organization.name}
                    </span>
                  )}
                </>
              }
              facts={raffleFacts({
                title: raffle.title,
                spots: raffle.spots,
                entryCount:
                  raffle.hideEntries || raffle.status === "UPCOMING"
                    ? null
                    : raffle.entryCount,
                chains:
                  raffle.collectWallets || raffle.requireWallet
                    ? raffle.walletChains
                    : [],
              })}
            />
          }
          panel={
            <>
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

              {winners.length && raffle.drawSeedHash ? (
                <p className="mt-6 break-all text-sm leading-relaxed text-kos-muted">
                  Draw commitment: {raffle.drawSeedHash}
                </p>
              ) : null}
            </>
          }
          notes={
            <section>
              <h2 className="text-lg font-semibold tracking-[-0.02em]">
                Rules
              </h2>
              <ul className="mt-2 max-w-[60ch] space-y-2 text-[15px] leading-relaxed text-kos-muted">
                {rules.map((rule) => (
                  <li key={rule}>{rule}</li>
                ))}
              </ul>
            </section>
          }
        >
          <AboutProject
            name={raffle.projectName}
            project={project}
            description={raffle.description}
          />
        </RafflePage>

        <footer className="mt-14 flex flex-wrap gap-x-6 text-sm text-kos-muted">
          <span className="inline-flex min-h-11 items-center">
            Raffle #{raffle.id}
            {raffle.createdByName ? `, made by ${raffle.createdByName}` : ""}
          </span>
          <Link
            href="/about"
            className="kos-focus inline-flex min-h-11 items-center hover:text-kos-fg"
          >
            About Mazli
          </Link>
          <Link
            href="/privacy"
            className="kos-focus inline-flex min-h-11 items-center hover:text-kos-fg"
          >
            Privacy
          </Link>
          <Link
            href="/terms"
            className="kos-focus inline-flex min-h-11 items-center hover:text-kos-fg"
          >
            Terms
          </Link>
        </footer>
      </div>
    </main>
  );
}

function getLegacyTasks(requirements: Record<string, unknown>) {
  if (!Array.isArray(requirements.tasks)) return [];
  return requirements.tasks.flatMap((item, index) => {
    if (!item || typeof item !== "object") return [];
    const task = item as { label?: unknown; url?: unknown };
    const label = typeof task.label === "string" ? task.label.trim() : "";
    if (!label) return [];
    const url = raffleStepUrl(label, sanitizeHttpUrl(task.url));
    return [
      {
        key: `legacy-${index}-${label}`,
        label: legacyTaskDisplayLabel(label, null),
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
    "Winners are selected by Mazli's verifiable draw engine.",
  ];
}
