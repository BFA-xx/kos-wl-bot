import { raffleStepUrl } from "@kos/db/raffle-steps";
import { legacyTaskDisplayLabel } from "@/lib/legacy-raffle-tasks";
import { notFound, redirect } from "next/navigation";
import Link from "next/link";
import type { ReactNode } from "react";
import { prisma } from "@/lib/db";
import { AccessError, requireOrgAccess } from "@/lib/access";
import { hasPermission, PERMISSIONS } from "@/lib/permissions";
import { IconBack } from "@/components/icons";
import { LocalTime } from "@/components/LocalTime";
import { LiveColour } from "@/components/live/LiveColour";
import { RaffleArt } from "@/components/member/RaffleArt";
import { RaffleCountdown } from "@/components/RaffleCountdown";
import { RaffleActions } from "@/components/RaffleActions";
import { RaffleEditButton } from "@/components/RaffleEditButton";
import { RaffleQuickActions } from "@/components/RaffleQuickActions";
import { ParticipantsLive } from "@/components/ParticipantsLive";
import { TelegramPublicationManager } from "@/components/TelegramPublicationManager";
import { TASK_TYPE_LABELS } from "@/lib/verify";
import { walletChainLabel } from "@/lib/wallet-validation";
import { winnerSheetState } from "@/lib/winner-sheet-sync";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export default async function RaffleDetailPage({
  params,
  searchParams,
}: {
  params: { org: string; id: string };
  searchParams?: { edit?: string; duplicated?: string };
}) {
  let access;
  try {
    access = await requireOrgAccess(params.org);
  } catch (err) {
    if (err instanceof AccessError) {
      if (err.status === 401) redirect("/login");
      redirect("/");
    }
    throw err;
  }
  const { guildIds, org, isOwner, permissions } = access;

  const id = Number(params.id);
  if (!Number.isFinite(id)) notFound();

  const raffle = await prisma.raffle.findFirst({
    where: { id, guildId: { in: guildIds } },
    include: {
      eligibleRoles: true,
      RaffleTask: {
        where: { task: { active: true } },
        orderBy: { id: "asc" },
        select: {
          taskId: true,
          required: true,
          task: {
            select: {
              title: true,
              type: true,
              description: true,
              points: true,
            },
          },
        },
      },
      winners: {
        where: { replaced: false },
        orderBy: { position: "asc" },
        include: { wallet: true },
      },
      proof: true,
      logs: {
        where: {
          action: {
            in: [
              "PUBLISH_FAILED",
              "RAFFLE_REROLL",
              "RAFFLE_MANUAL_REROLL",
              "RAFFLE_REROLL_REJECTED",
            ],
          },
        },
        orderBy: { id: "desc" },
        take: 1,
        select: { action: true, message: true },
      },
      _count: {
        select: {
          participants: true,
          teamWalletUsages: { where: { status: "RESERVED" } },
        },
      },
    },
  });
  if (!raffle) notFound();

  const canEdit = hasPermission(
    { isOwner, permissions },
    PERMISSIONS.RAFFLE_EDIT,
  );
  const canCreate = hasPermission(
    { isOwner, permissions },
    PERMISSIONS.RAFFLE_CREATE,
  );
  const canDelete = hasPermission(
    { isOwner, permissions },
    PERMISSIONS.RAFFLE_DELETE,
  );
  const canReroll = hasPermission(
    { isOwner, permissions },
    PERMISSIONS.RAFFLE_REROLL,
  );
  const winnerSheet = hasPermission(
    { isOwner, permissions },
    PERMISSIONS.WALLET_EXPORT,
  )
    ? await winnerSheetState(raffle.id, guildIds)
    : null;
  const verificationTasks = canEdit
    ? await prisma.taskDefinition.findMany({
        where: { organizationId: org.id, active: true },
        orderBy: { createdAt: "desc" },
        select: { id: true, title: true, type: true },
      })
    : [];

  const req = (raffle.requirements ?? {}) as Record<string, unknown>;
  const socialTasks = getSocialTasks(req);
  const minAccountAgeDays = positiveNumber(req.minAccountAgeDays);
  const minServerAgeDays = positiveNumber(req.minServerAgeDays);
  const requiredRoleIds = stringList(req.requiredRoleIds);
  const hasReactionRequirement = Boolean(req.requiredReaction);
  const extraRequirementKeys = Object.keys(req).filter(
    (key) =>
      ![
        "tasks",
        "minAccountAgeDays",
        "minServerAgeDays",
        "requiredRoleIds",
        "requiredReaction",
      ].includes(key),
  );

  const ended = raffle.status === "ENDED";
  const held = ended && raffle.holdResults && !raffle.resultsPublishedAt;
  const failed =
    raffle.status === "CANCELLED" && raffle.logs[0]?.action === "PUBLISH_FAILED"
      ? raffle.logs[0].message.replace(
          "Dashboard raffle could not be posted: ",
          "",
        )
      : null;
  const noWallet = raffle.collectWallets
    ? raffle.winners.filter((winner) => !winner.wallet).length
    : 0;
  const rules: Requirement[] = [
    {
      key: "roles",
      title: raffle.eligibleRoles.length
        ? raffle.eligibleRoles.map((role) => role.roleName).join(", ")
        : "Everyone in the server",
      body: raffle.eligibleRoles.length
        ? raffle.eligibleRoles.length === 1
          ? "Must hold this role"
          : raffle.roleMatchMode === "ALL"
            ? "Must hold every role"
            : "Any of these roles"
        : "No role needed",
    },
    ...(raffle.requireWallet
      ? [
          {
            key: "wallet",
            title: "A saved wallet",
            body:
              raffle.walletChains.map(walletChainLabel).join(", ") ||
              "Any chain",
          },
        ]
      : []),
    ...(minAccountAgeDays
      ? [
          {
            key: "account-age",
            title: `Discord account ${days(minAccountAgeDays)} old`,
          },
        ]
      : []),
    ...(minServerAgeDays
      ? [
          {
            key: "server-age",
            title: `In the server for ${days(minServerAgeDays)}`,
          },
        ]
      : []),
    ...(requiredRoleIds.length
      ? [
          {
            key: "extra-roles",
            title: `${requiredRoleIds.length} more required ${requiredRoleIds.length === 1 ? "role" : "roles"}`,
            body: "Set by ID on an older raffle",
          },
        ]
      : []),
    ...(hasReactionRequirement
      ? [
          {
            key: "reaction",
            title: "A reaction in Discord",
            body: "Members have to enter this one from Discord",
          },
        ]
      : []),
    ...raffle.RaffleTask.map((item) => ({
      key: item.taskId,
      title: item.task.title,
      body: [
        TASK_TYPE_LABELS[item.task.type],
        item.required ? null : "optional",
        item.task.points > 0 ? `+${item.task.points} points` : null,
      ]
        .filter(Boolean)
        .join(", "),
    })),
    ...socialTasks.map((task, index) => ({
      key: `${task.label}-${index}`,
      title: task.label,
      body: "Members confirm this themselves",
      href: task.url,
    })),
    ...(extraRequirementKeys.length
      ? [
          {
            key: "legacy",
            title: `${extraRequirementKeys.length} older ${extraRequirementKeys.length === 1 ? "setting" : "settings"}`,
            body: "Still checked, but no longer editable here",
          },
        ]
      : []),
  ];

  return (
    <>
      <Link
        href={`/${params.org}/raffles`}
        className="kos-focus -ml-1 inline-flex min-h-11 items-center gap-1 pr-2 text-[15px] font-medium text-kos-muted hover:text-kos-fg"
      >
        <IconBack width={20} height={20} strokeWidth={2.25} />
        All raffles
      </Link>

      <header className="mt-3 flex flex-wrap items-center gap-x-6 gap-y-5">
        <LiveColour src={raffle.bannerUrl} name={raffle.projectName} />
        <RaffleArt
          lively
          src={raffle.bannerUrl}
          name={raffle.projectName}
          className="kos-cut h-20 w-20 shrink-0 sm:h-28 sm:w-28 [--cut:14px] sm:[--cut:20px]"
        />
        <div className="min-w-0 flex-1 basis-56">
          <h1 className="break-words text-3xl font-semibold leading-none tracking-[-0.035em] sm:text-5xl">
            {raffle.projectName}
          </h1>
          <p className="mt-2.5 text-[15px] text-kos-muted">
            {raffle.title}, raffle #{raffle.id}, hosted by{" "}
            {raffle.createdByName ?? raffle.createdById}
          </p>
        </div>
        <div className="flex w-full flex-wrap items-center gap-2 sm:w-auto">
          <RaffleEditButton
            initialOpen={searchParams?.edit === "1"}
            copied={searchParams?.duplicated === "1"}
            raffle={{
              id: raffle.id,
              guildId: raffle.guildId,
              status: raffle.status,
              projectName: raffle.projectName,
              title: raffle.title,
              description: raffle.description,
              spots: raffle.spots,
              startAt: raffle.startAt.toISOString(),
              endAt: raffle.endAt.toISOString(),
              bannerUrl: raffle.bannerUrl,
              externalUrl: raffle.externalUrl,
              hideEntries: raffle.hideEntries,
              requireWallet: raffle.requireWallet,
              useRoleWeights: raffle.useRoleWeights,
              holdResults: raffle.holdResults,
              startPing: raffle.startPing,
              roleMatchMode: raffle.roleMatchMode,
              walletChains: raffle.walletChains,
              collectWallets: raffle.collectWallets,
              announceChannelId: raffle.announceChannelId,
              proofChannelId: raffle.proofChannelId,
              tasks:
                (
                  raffle.requirements as {
                    tasks?: { label: string; url?: string }[];
                  } | null
                )?.tasks ?? [],
              verificationTasks,
              verificationTaskIds: raffle.RaffleTask.map((rt) => rt.taskId),
              roles: raffle.eligibleRoles.map((r) => ({
                roleId: r.roleId,
                roleName: r.roleName,
              })),
            }}
          />
          <RaffleQuickActions
            raffleId={raffle.id}
            projectName={raffle.projectName}
            canDuplicate={canCreate}
            canDelete={canDelete}
            orgSlug={params.org}
            raffleStatus={raffle.status}
            deleteRedirectHref={`/${params.org}/raffles`}
            initialToast={
              // With edit rights the edit sheet opens and says so itself.
              searchParams?.duplicated === "1" && !canEdit
                ? "Copied and published."
                : undefined
            }
          />
        </div>
      </header>

      {failed ? (
        <Notice title="Discord didn’t take the post">
          {failed}. Fix that, then post it again. Entries and settings are kept.
        </Notice>
      ) : held ? (
        <Notice title="Results are hidden from members">
          Check the winners and swap anyone you need to, then publish.
        </Notice>
      ) : null}

      <dl className="mt-7 grid grid-cols-2 gap-x-6 gap-y-5 border-y border-kos-border py-5 lg:grid-cols-4">
        <Fact label="Status">
          <span className={raffle.status === "LIVE" ? "text-kos-ok" : ""}>
            {held
              ? "In review"
              : raffle.status[0] + raffle.status.slice(1).toLowerCase()}
          </span>
        </Fact>
        <Fact label="Entries">
          {raffle._count.participants.toLocaleString("en-US")}
        </Fact>
        <Fact label="Spots">{raffle.spots.toLocaleString("en-US")}</Fact>
        {ended ? (
          <Fact label="Winners with a wallet">
            {raffle.collectWallets
              ? `${raffle.winners.length - noWallet} of ${raffle.winners.length}`
              : "Not collected"}
          </Fact>
        ) : (
          <Fact
            label={
              raffle.status === "CANCELLED"
                ? "Draw"
                : raffle.status === "UPCOMING"
                  ? "Opens in"
                  : "Closes in"
            }
          >
            <span className="tabular-nums">
              {raffle.status === "CANCELLED" ? (
                "Not run"
              ) : (
                <RaffleCountdown
                  status={raffle.status}
                  startAt={raffle.startAt.toISOString()}
                  endAt={raffle.endAt.toISOString()}
                />
              )}
            </span>
          </Fact>
        )}
      </dl>

      <div className="mt-8 grid gap-10 xl:grid-cols-[minmax(0,1fr)_340px] xl:grid-rows-[auto_1fr] xl:gap-x-12">
        <div className="order-2 xl:order-none xl:col-start-2 xl:row-start-1">
          <RaffleActions
            raffleId={raffle.id}
            status={raffle.status}
            holdResults={raffle.holdResults}
            resultsPublishedAt={
              raffle.resultsPublishedAt?.toISOString() ?? null
            }
            resultsPublishRequestedAt={
              raffle.resultsPublishRequestedAt?.toISOString() ?? null
            }
            rerollRequestedAt={raffle.rerollRequestedAt?.toISOString() ?? null}
            rerollError={
              canReroll && raffle.logs[0]?.action === "RAFFLE_REROLL_REJECTED"
                ? raffle.logs[0].message
                : null
            }
            currentWinners={
              canReroll
                ? raffle.winners.map(({ userId, username, position }) => ({
                    userId,
                    username,
                    position,
                  }))
                : []
            }
            winnerSheet={winnerSheet}
            canReleaseTeamWallets={
              (access.isOwner || access.member?.role.name === "Admin") &&
              raffle._count.teamWalletUsages > 0
            }
          />
        </div>

        <div className="contents min-w-0 xl:col-start-1 xl:row-span-2 xl:row-start-1 xl:block xl:space-y-10">
          {ended ? (
            <section className="order-1">
              <h2 className="text-lg font-semibold tracking-[-0.02em]">
                {raffle.winners.length === 1
                  ? "1 winner"
                  : `${raffle.winners.length} winners`}
                {noWallet ? (
                  <span className="font-normal text-kos-warn">
                    , {noWallet} without a wallet
                  </span>
                ) : null}
              </h2>
              {raffle.winners.length ? (
                <ol className="mt-3 border-b border-kos-border">
                  {raffle.winners.map((winner) => (
                    <li
                      key={winner.id}
                      className="flex min-h-[52px] items-center gap-4 border-t border-kos-border py-2"
                    >
                      <span className="w-6 shrink-0 text-kos-muted tabular-nums">
                        {winner.position}
                      </span>
                      <span className="min-w-0 flex-1 break-words">
                        <span className="font-medium">{winner.username}</span>
                        {winner.fromReroll ? (
                          <span className="ml-2 text-sm text-kos-muted">
                            {winner.manuallySelected
                              ? "chosen by the team"
                              : "from a reroll"}
                          </span>
                        ) : null}
                      </span>
                      {raffle.collectWallets ? (
                        <span
                          className={`shrink-0 text-sm ${winner.wallet ? "text-kos-muted" : "text-kos-warn"}`}
                        >
                          {winner.wallet
                            ? walletChainLabel(winner.wallet.chain)
                            : "No wallet"}
                        </span>
                      ) : null}
                    </li>
                  ))}
                </ol>
              ) : (
                <p className="mt-2 text-[15px] text-kos-muted">
                  The draw hasn’t finished. Winners show up here when it has.
                </p>
              )}
            </section>
          ) : null}
          <div className="order-3 min-w-0">
            <ParticipantsLive raffleId={raffle.id} />
          </div>
          <div className="order-4 min-w-0">
            <TelegramPublicationManager
              orgSlug={params.org}
              raffleId={raffle.id}
              canPublish={canEdit}
            />
          </div>
        </div>

        <div className="order-5 space-y-10 xl:order-none xl:col-start-2 xl:row-start-2">
          <section>
            <h2 className="text-lg font-semibold tracking-[-0.02em]">
              Who can enter
            </h2>
            <ul className="mt-3 border-b border-kos-border">
              {rules.map((rule) => (
                <li
                  key={rule.key}
                  className="flex items-center gap-3 border-t border-kos-border py-3"
                >
                  <div className="min-w-0 flex-1">
                    <div className="break-words text-[15px] font-medium leading-snug">
                      {rule.title}
                    </div>
                    {rule.body ? (
                      <div className="mt-0.5 text-sm text-kos-muted">
                        {rule.body}
                      </div>
                    ) : null}
                  </div>
                  {rule.href ? (
                    <a
                      href={rule.href}
                      target="_blank"
                      rel="noreferrer"
                      className="kos-focus inline-flex min-h-11 shrink-0 items-center text-sm font-medium underline underline-offset-4"
                    >
                      Open
                    </a>
                  ) : null}
                </li>
              ))}
            </ul>
          </section>

          <section>
            <h2 className="text-lg font-semibold tracking-[-0.02em]">
              Details
            </h2>
            <dl className="mt-3 border-b border-kos-border text-[15px]">
              <Row label={raffle.status === "UPCOMING" ? "Opens" : "Opened"}>
                <LocalTime value={raffle.startAt.toISOString()} />
              </Row>
              <Row label={ended ? "Closed" : "Closes"}>
                <LocalTime value={raffle.endAt.toISOString()} />
              </Row>
              {raffle.drawnAt ? (
                <Row label="Drawn">
                  <LocalTime value={raffle.drawnAt.toISOString()} />
                </Row>
              ) : null}
              <Row label="Winner wallets">
                {raffle.collectWallets
                  ? raffle.walletChains.map(walletChainLabel).join(", ") ||
                    "Any chain"
                  : "Not collected"}
              </Row>
              <Row label="Role weights">
                {raffle.useRoleWeights ? "On, team only" : "Off"}
              </Row>
              <Row label="Entry count">
                {raffle.hideEntries
                  ? "Hidden from members"
                  : "Public until entries close"}
              </Row>
              {raffle.drawSeedHash ? (
                <Row label="Draw commitment">
                  <span title={raffle.drawSeedHash}>
                    {raffle.drawSeedHash.slice(0, 18)}…
                  </span>
                </Row>
              ) : null}
            </dl>
          </section>
        </div>
      </div>
    </>
  );
}

interface Requirement {
  key: string;
  title: string;
  body?: string;
  href?: string;
}

const days = (count: number) => `${count} ${count === 1 ? "day" : "days"}`;

function Notice({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="mt-6 border-l-4 border-kos-warn bg-kos-card px-4 py-3.5">
      <h2 className="font-semibold">{title}</h2>
      <p className="mt-0.5 max-w-[70ch] text-[15px] text-kos-muted">
        {children}
      </p>
    </div>
  );
}

function Fact({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="min-w-0">
      <dt className="text-sm text-kos-muted">{label}</dt>
      <dd className="mt-1 text-2xl font-semibold tracking-[-0.03em] tabular-nums">
        {children}
      </dd>
    </div>
  );
}

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex justify-between gap-4 border-t border-kos-border py-2.5">
      <dt className="shrink-0 text-kos-muted">{label}</dt>
      <dd className="min-w-0 break-words text-right">{children}</dd>
    </div>
  );
}

function getSocialTasks(
  req: Record<string, unknown>,
): { label: string; url?: string }[] {
  if (!Array.isArray(req.tasks)) return [];
  return req.tasks.flatMap((task) => {
    if (!task || typeof task !== "object") return [];
    const t = task as { label?: unknown; url?: unknown };
    if (typeof t.label !== "string" || !t.label.trim()) return [];
    const url = typeof t.url === "string" ? t.url.trim() || null : null;
    return [
      {
        label: legacyTaskDisplayLabel(t.label, url),
        url: raffleStepUrl(t.label, url) ?? undefined,
      },
    ];
  });
}

function positiveNumber(value: unknown): number | null {
  return typeof value === "number" && Number.isFinite(value) && value > 0
    ? value
    : null;
}

function stringList(value: unknown): string[] {
  return Array.isArray(value)
    ? value.filter((v): v is string => typeof v === "string" && v.length > 0)
    : [];
}
