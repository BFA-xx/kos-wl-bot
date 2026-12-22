"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import { upload as uploadBlob } from "@vercel/blob/client";
import useSWR from "swr";
import { NewRaffleModal } from "./NewRaffleModal";
import { RaffleBanner } from "./CollabMedia";
import { LiveColour } from "./live/LiveColour";
import { IconBack, IconCheck, IconClose } from "./icons";
import { useCan } from "@/lib/org-context";
import { PERMISSIONS } from "@/lib/permissions";
import { publicRafflePath } from "@/lib/raffle-share";
import {
  collaborationChainText,
  collaborationDescriptor,
} from "@/lib/collab-presentation";
import {
  COLLAB_PRIORITIES,
  COLLAB_PRIORITY_LABELS,
  COLLAB_STATUSES,
  COLLAB_STATUS_LABELS,
  displayCollabStatus,
  type CollabStatus,
} from "@/lib/collab-shared";
import { WALLET_CHAINS, walletChainLabel } from "@/lib/wallet-validation";
import { WorkButton } from "@/components/live/WorkButton";
import { Loading } from "@/components/live/Handoff";

const fetcher = (url: string) => fetch(url).then((response) => response.json());

type Tab =
  | "overview"
  | "timeline"
  | "requirements"
  | "wallets"
  | "raffles"
  | "contacts"
  | "notes"
  | "files"
  | "activity"
  | "comments";

interface Person {
  id: string;
  name: string;
  avatarUrl: string | null;
  role?: string;
}

interface DetailData {
  collaboration: {
    id: string;
    projectName: string;
    status: CollabStatus;
    priority: string;
    submissionStatus: string;
    whitelistAllocation: number;
    requirements: string | null;
    primaryContactName: string | null;
    discordUsername: string | null;
    telegram: string | null;
    email: string | null;
    ownerId: string | null;
    assignedToId: string | null;
    reviewerId: string | null;
    hostAt: string | null;
    hostingDeadline: string | null;
    walletSubmissionDeadline: string | null;
    collaborationDeadline: string | null;
    followUpAt: string | null;
    noResponseDays: number;
    createdAt: string;
    updatedAt: string;
    exportedAt: string | null;
    partner: {
      id: string;
      name: string;
      logoUrl: string | null;
      bannerUrl: string | null;
      websiteUrl: string | null;
      discordUrl: string | null;
      xUrl: string | null;
      bio: string | null;
      xVerified: boolean;
      chain: string | null;
      category: string | null;
      privateNotes: string | null;
      trustRating: number | null;
    };
    tags: { tag: { id: string; name: string; color: string } }[];
    wallets: {
      id: string;
      userId: string;
      chain: string | null;
      status: string;
      rejectionReason: string | null;
      submittedAt: string | null;
      user: {
        username: string;
        globalName: string | null;
        avatarUrl: string | null;
      };
    }[];
    raffles: {
      id: string;
      raffle: {
        id: number;
        projectName: string;
        title: string;
        status: string;
        spots: number;
        entryCount: number;
        endAt: string;
        bannerUrl: string | null;
        externalUrl: string | null;
        walletChains: string[];
        proof: {
          messageLink: string | null;
          generatedAt: string;
          artifactsStoredAt: string | null;
        } | null;
        _count: { winners: number };
      };
    }[];
    contacts: {
      id: string;
      name: string;
      role: string | null;
      discord: string | null;
      telegram: string | null;
      xUrl: string | null;
      email: string | null;
      notes: string | null;
      conversation: string | null;
      isPrimary: boolean;
    }[];
    notes: {
      id: string;
      authorId: string;
      body: string;
      pinned: boolean;
      createdAt: string;
      updatedAt: string;
    }[];
    comments: {
      id: string;
      authorId: string;
      body: string;
      mentionedUserIds: string[];
      createdAt: string;
      updatedAt: string;
    }[];
    attachments: {
      id: string;
      name: string;
      mimeType: string | null;
      size: number | null;
      kind: string | null;
      uploadedById: string;
      createdAt: string;
    }[];
    activities: {
      id: string;
      actorId: string | null;
      action: string;
      title: string;
      body: string | null;
      createdAt: string;
    }[];
    reminders: {
      id: string;
      type: string;
      title: string;
      dueAt: string;
      completedAt: string | null;
      automatic: boolean;
    }[];
  };
  team: Person[];
  people: Person[];
  availableRaffles: {
    id: number;
    projectName: string;
    title: string;
    status: string;
    spots: number;
    endAt: string;
  }[];
  walletProgress: {
    total: number;
    collected: number;
    submitted: number;
    rejected: number;
    remaining: number;
    percent: number;
  };
}

const TABS: { id: Tab; label: string }[] = [
  { id: "overview", label: "Overview" },
  { id: "timeline", label: "Timeline" },
  { id: "requirements", label: "Requirements" },
  { id: "wallets", label: "Wallets" },
  { id: "raffles", label: "Raffles" },
  { id: "contacts", label: "Contacts" },
  { id: "notes", label: "Notes" },
  { id: "files", label: "Files" },
  { id: "activity", label: "Activity" },
  { id: "comments", label: "Comments" },
];

export function CollabDetail() {
  const { org, id } = useParams<{ org: string; id: string }>();
  const router = useRouter();
  const searchParams = useSearchParams();
  const initialTab = searchParams.get("tab") as Tab | null;
  const [tab, setTab] = useState<Tab>(
    TABS.some((item) => item.id === initialTab) ? initialTab! : "overview",
  );
  const [message, setMessage] = useState<string | null>(null);
  const [showRaffle, setShowRaffle] = useState(false);
  const canEdit = useCan(PERMISSIONS.COLLAB_EDIT);
  const canAssign = useCan(PERMISSIONS.COLLAB_ASSIGN);
  const canExport = useCan(PERMISSIONS.COLLAB_EXPORT);
  const canArchive = useCan(PERMISSIONS.COLLAB_ARCHIVE);
  const canCreateRaffle = useCan(PERMISSIONS.RAFFLE_CREATE);
  const { data, mutate, error } = useSWR<DetailData>(
    `/api/${org}/collaborations/${id}`,
    fetcher,
    {
      refreshInterval: 30_000,
    },
  );
  const people = useMemo(
    () =>
      new Map(
        [...(data?.team ?? []), ...(data?.people ?? [])].map((person) => [
          person.id,
          person,
        ]),
      ),
    [data],
  );

  async function patch(body: Record<string, unknown>, success: string) {
    const res = await fetch(`/api/${org}/collaborations/${id}`, {
      method: "PATCH",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(body),
    });
    const response = await res.json().catch(() => ({}));
    if (!res.ok) {
      setMessage(response.error ?? "Couldn’t save that.");
      return false;
    }
    setMessage(success);
    await mutate();
    return true;
  }

  async function archive() {
    if (!canArchive) return;
    const res = await fetch(`/api/${org}/collaborations/${id}`, {
      method: "DELETE",
    });
    if (res.ok) router.push(`/${org}/collabs`);
    else setMessage("Couldn’t archive this collab.");
  }

  if (error || (data && !data.collaboration))
    return <Nothing>Couldn’t load this collab.</Nothing>;
  if (!data) return <Loading label="Loading the collab" rows={6} art />;
  const collaboration = data.collaboration;
  const { partner } = collaboration;
  const counts: Partial<Record<Tab, number>> = {
    wallets: collaboration.wallets.length,
    raffles: collaboration.raffles.length,
    contacts: collaboration.contacts.length,
    notes: collaboration.notes.length,
    files: collaboration.attachments.length,
    comments: collaboration.comments.length,
  };
  const nextDate =
    collaboration.walletSubmissionDeadline ??
    collaboration.collaborationDeadline ??
    collaboration.hostAt;

  return (
    <>
      {showRaffle ? (
        <NewRaffleModal
          collaborationId={collaboration.id}
          prefill={{
            projectName: collaboration.projectName,
            description: collaboration.requirements ?? undefined,
            bannerUrl: partner.bannerUrl ?? partner.logoUrl ?? undefined,
            externalUrl: partner.websiteUrl ?? undefined,
            spots: Math.max(1, collaboration.whitelistAllocation),
          }}
          onClose={() => setShowRaffle(false)}
        />
      ) : null}

      <Link
        href={`/${org}/collabs`}
        className="kos-focus -ml-1 inline-flex min-h-11 items-center gap-1.5 rounded-lg pr-2 text-[15px] text-kos-muted hover:text-kos-fg"
      >
        <IconBack width={20} height={20} /> Collab Hub
      </Link>

      <header className="mt-2 flex flex-col gap-5 md:flex-row md:gap-7">
        <LiveColour
          src={
            partner.bannerUrl ??
            partner.logoUrl ??
            collaboration.raffles.find(({ raffle }) => raffle.bannerUrl)?.raffle
              .bannerUrl
          }
          name={collaboration.projectName}
        />
        <RaffleBanner
          name={collaboration.projectName}
          src={partner.bannerUrl ?? partner.logoUrl}
          fallbackSources={collaboration.raffles
            .map(({ raffle }) => raffle.bannerUrl)
            .filter((value): value is string => Boolean(value))}
          className="kos-cut h-44 w-full shrink-0 md:h-48 md:w-72"
        />
        <div className="flex min-w-0 flex-1 flex-col">
          <h1 className="break-words text-3xl font-semibold leading-[1.05] tracking-[-0.04em] sm:text-5xl">
            {collaboration.projectName}
            {partner.xVerified ? (
              <span
                role="img"
                aria-label="Verified on X"
                title="Verified on X"
                className="ml-2.5 inline-flex h-6 w-6 items-center justify-center rounded-full bg-kos-primary align-middle text-kos-on"
              >
                <IconCheck className="h-3.5 w-3.5" strokeWidth={3} />
              </span>
            ) : null}
          </h1>
          <p className="mt-2 text-[15px] text-kos-muted">
            {[
              collaborationDescriptor(collaboration.raffles, partner).replace(
                " · ",
                ", ",
              ),
              ["HIGH", "URGENT"].includes(collaboration.priority)
                ? `${
                    COLLAB_PRIORITY_LABELS[
                      collaboration.priority as keyof typeof COLLAB_PRIORITY_LABELS
                    ]
                  } priority`
                : null,
              ...collaboration.tags.map(({ tag }) => tag.name),
            ]
              .filter(Boolean)
              .join(", ") || "Community collab"}
          </p>
          {partner.bio ? (
            <p className="mt-2 max-w-2xl text-[15px] leading-relaxed">
              {partner.bio}
            </p>
          ) : null}
          <div className="mt-4 flex flex-wrap items-center gap-2 md:mt-auto md:pt-4">
            {canEdit ? (
              <select
                aria-label="Status"
                className="kos-input min-h-11 w-full sm:w-auto sm:min-w-52"
                value={collaboration.status}
                onChange={(event) =>
                  void patch(
                    { status: event.target.value },
                    `Moved to ${displayCollabStatus(event.target.value)}.`,
                  )
                }
              >
                {COLLAB_STATUSES.map((status) => (
                  <option key={status} value={status}>
                    {COLLAB_STATUS_LABELS[status]}
                  </option>
                ))}
              </select>
            ) : (
              <span className="mr-2 text-[15px] font-semibold">
                {displayCollabStatus(collaboration.status)}
              </span>
            )}
            {canCreateRaffle ? (
              <button
                className="kos-btn-primary kos-focus min-h-11 flex-1 whitespace-nowrap sm:flex-none"
                onClick={() => setShowRaffle(true)}
              >
                Create raffle
              </button>
            ) : null}
            {canArchive ? (
              <button className="kos-btn kos-focus min-h-11" onClick={archive}>
                Archive
              </button>
            ) : null}
          </div>
        </div>
      </header>

      <Numbers
        items={[
          ["Spots", collaboration.whitelistAllocation.toLocaleString("en-US")],
          [
            "Wallets in",
            data.walletProgress.total
              ? `${data.walletProgress.collected} of ${data.walletProgress.total}`
              : "None yet",
          ],
          ["Wallets sent", data.walletProgress.submitted],
          [
            "Hosted by",
            data.team.find((person) => person.id === collaboration.ownerId)
              ?.name ?? "No one yet",
          ],
          ["Next date", shortDate(nextDate)],
        ]}
      />

      {message ? (
        <div
          role="status"
          className="mt-5 flex items-center justify-between gap-4 border-l-4 border-kos-primary bg-kos-card py-1 pl-4 pr-1 text-[15px]"
        >
          <span className="py-2">{message}</span>
          <button
            onClick={() => setMessage(null)}
            aria-label="Dismiss message"
            className="kos-focus flex h-11 w-11 shrink-0 items-center justify-center text-kos-muted hover:text-kos-fg"
          >
            <IconClose className="h-4 w-4" />
          </button>
        </div>
      ) : null}

      <div className="mt-7 overflow-x-auto overscroll-x-contain border-b border-kos-border">
        <div className="flex min-w-max gap-6">
          {TABS.map((item) => (
            <button
              key={item.id}
              aria-pressed={tab === item.id}
              onClick={() => {
                setTab(item.id);
                setMessage(null);
              }}
              className={`kos-focus min-h-11 border-b-2 text-[15px] font-medium focus-visible:ring-inset ${
                tab === item.id
                  ? "border-kos-primary text-kos-fg"
                  : "border-transparent text-kos-muted hover:text-kos-fg"
              }`}
            >
              {item.label}
              {counts[item.id] ? (
                <span className="ml-1.5 font-normal text-kos-muted tabular-nums">
                  {counts[item.id]}
                </span>
              ) : null}
            </button>
          ))}
        </div>
      </div>

      <div className="mt-6">
        {tab === "overview" ? (
          <OverviewTab
            data={data}
            canEdit={canEdit}
            canAssign={canAssign}
            onSave={patch}
          />
        ) : null}
        {tab === "timeline" ? (
          <ActivityTimeline
            items={collaboration.activities.filter(
              (item) =>
                item.action.includes("STATUS") ||
                item.action.includes("RAFFLE") ||
                item.action.includes("WALLET") ||
                item.action.includes("CREATED"),
            )}
            people={people}
          />
        ) : null}
        {tab === "requirements" ? (
          <RequirementsTab
            value={collaboration.requirements ?? ""}
            canEdit={canEdit}
            onSave={(requirements) =>
              patch({ requirements }, "Requirements saved.")
            }
          />
        ) : null}
        {tab === "wallets" ? (
          <WalletsTab
            data={data}
            org={org}
            canEdit={canEdit}
            canExport={canExport}
            mutate={mutate}
            setMessage={setMessage}
          />
        ) : null}
        {tab === "raffles" ? (
          <RafflesTab
            data={data}
            org={org}
            canEdit={canEdit}
            canExport={canExport}
            canCreate={canCreateRaffle}
            onCreate={() => setShowRaffle(true)}
            mutate={mutate}
            setMessage={setMessage}
          />
        ) : null}
        {tab === "contacts" ? (
          <ContactsTab
            data={data}
            org={org}
            canEdit={canEdit}
            mutate={mutate}
            setMessage={setMessage}
          />
        ) : null}
        {tab === "notes" ? (
          <NotesTab
            data={data}
            org={org}
            canEdit={canEdit}
            people={people}
            mutate={mutate}
            setMessage={setMessage}
          />
        ) : null}
        {tab === "files" ? (
          <FilesTab
            data={data}
            org={org}
            canEdit={canEdit}
            people={people}
            mutate={mutate}
            setMessage={setMessage}
          />
        ) : null}
        {tab === "activity" ? (
          <ActivityTimeline items={collaboration.activities} people={people} />
        ) : null}
        {tab === "comments" ? (
          <CommentsTab
            data={data}
            org={org}
            canEdit={canEdit}
            people={people}
            mutate={mutate}
            setMessage={setMessage}
          />
        ) : null}
      </div>
    </>
  );
}

function OverviewTab({
  data,
  canEdit,
  canAssign,
  onSave,
}: {
  data: DetailData;
  canEdit: boolean;
  canAssign: boolean;
  onSave: (body: Record<string, unknown>, message: string) => Promise<boolean>;
}) {
  const c = data.collaboration;
  const [editing, setEditing] = useState(false);
  const [form, setForm] = useState(() => overviewForm(c));
  useEffect(() => setForm(overviewForm(c)), [c]);
  const set = (key: keyof typeof form, value: string) =>
    setForm((current) => ({ ...current, [key]: value }));
  async function save() {
    const ok = await onSave(
      {
        ...form,
        whitelistAllocation: Number(form.whitelistAllocation || 0),
        trustRating: form.trustRating ? Number(form.trustRating) : null,
        tags: form.tags
          .split(",")
          .map((tag) => tag.trim())
          .filter(Boolean),
        ...Object.fromEntries(
          [
            "hostAt",
            "hostingDeadline",
            "walletSubmissionDeadline",
            "collaborationDeadline",
            "followUpAt",
          ].map((key) => [
            key,
            form[key as keyof typeof form]
              ? new Date(form[key as keyof typeof form]).toISOString()
              : null,
          ]),
        ),
      },
      "Details saved.",
    );
    if (ok) setEditing(false);
  }
  if (editing && canEdit) {
    return (
      <div className="max-w-4xl">
        <Heading>Edit details</Heading>
        <div className="grid gap-4 md:grid-cols-2">
          <Input
            label="Project name"
            value={form.projectName}
            onChange={(value) => set("projectName", value)}
          />
          <Input
            label="Logo link"
            value={form.logoUrl}
            onChange={(value) => set("logoUrl", value)}
          />
          <Input
            label="Banner link"
            value={form.bannerUrl}
            onChange={(value) => set("bannerUrl", value)}
          />
          <Input
            label="Website"
            value={form.websiteUrl}
            onChange={(value) => set("websiteUrl", value)}
          />
          <Input
            label="Discord invite"
            value={form.discordUrl}
            onChange={(value) => set("discordUrl", value)}
          />
          <Input
            label="X profile"
            value={form.xUrl}
            onChange={(value) => set("xUrl", value)}
          />
          <Input
            label="Chain"
            value={form.chain}
            onChange={(value) => set("chain", value)}
          />
          <Input
            label="Category"
            value={form.category}
            onChange={(value) => set("category", value)}
          />
          <Input
            label="Spots"
            type="number"
            value={form.whitelistAllocation}
            onChange={(value) => set("whitelistAllocation", value)}
          />
          <label className="block">
            <span className="kos-label">Priority</span>
            <select
              className="kos-input"
              value={form.priority}
              onChange={(event) => set("priority", event.target.value)}
            >
              {COLLAB_PRIORITIES.map((priority) => (
                <option key={priority} value={priority}>
                  {COLLAB_PRIORITY_LABELS[priority]}
                </option>
              ))}
            </select>
          </label>
          <Input
            label="Tags"
            value={form.tags}
            onChange={(value) => set("tags", value)}
            placeholder="VIP, Gaming, Partner"
          />
          <Input
            label="Hosting date"
            type="datetime-local"
            value={form.hostAt}
            onChange={(value) => set("hostAt", value)}
          />
          <Input
            label="Host before"
            type="datetime-local"
            value={form.hostingDeadline}
            onChange={(value) => set("hostingDeadline", value)}
          />
          <Input
            label="Wallets due"
            type="datetime-local"
            value={form.walletSubmissionDeadline}
            onChange={(value) => set("walletSubmissionDeadline", value)}
          />
          <Input
            label="Collab ends"
            type="datetime-local"
            value={form.collaborationDeadline}
            onChange={(value) => set("collaborationDeadline", value)}
          />
          <Input
            label="Follow up on"
            type="datetime-local"
            value={form.followUpAt}
            onChange={(value) => set("followUpAt", value)}
          />
          <Input
            label="Remind us after this many quiet days"
            type="number"
            value={form.noResponseDays}
            onChange={(value) => set("noResponseDays", value)}
          />
          {canAssign ? (
            <>
              <TeamSelect
                label="Hosted by"
                value={form.ownerId}
                team={data.team}
                onChange={(value) => set("ownerId", value)}
              />
              <TeamSelect
                label="Teammate"
                value={form.assignedToId}
                team={data.team}
                allowEmpty
                onChange={(value) => set("assignedToId", value)}
              />
              <TeamSelect
                label="Reviewer"
                value={form.reviewerId}
                team={data.team}
                allowEmpty
                onChange={(value) => set("reviewerId", value)}
              />
            </>
          ) : null}
          <label className="block">
            <span className="kos-label">
              How much we trust them{" "}
              <span className="font-normal text-kos-muted">
                {form.trustRating
                  ? `${form.trustRating} out of 5`
                  : "Not rated yet"}
              </span>
            </span>
            <input
              className="kos-range"
              style={
                {
                  "--share": `${((Number(form.trustRating || "3") - 1) / 4) * 100}%`,
                } as React.CSSProperties
              }
              type="range"
              min="1"
              max="5"
              value={form.trustRating || "3"}
              onChange={(event) => set("trustRating", event.target.value)}
            />
          </label>
          <label className="block md:col-span-2">
            <span className="kos-label">Private notes about the partner</span>
            <textarea
              className="kos-input min-h-28"
              value={form.privateNotes}
              onChange={(event) => set("privateNotes", event.target.value)}
            />
          </label>
        </div>
        <div className="mt-6 flex gap-2">
          <button className="kos-btn-primary" onClick={save}>
            Save details
          </button>
          <button className="kos-btn" onClick={() => setEditing(false)}>
            Cancel
          </button>
        </div>
      </div>
    );
  }
  const personName = (personId: string | null) =>
    data.team.find((person) => person.id === personId)?.name ?? "No one yet";
  const links = [
    ["Website", c.partner.websiteUrl],
    ["Discord", c.partner.discordUrl],
    ["X profile", c.partner.xUrl],
  ].filter((link): link is [string, string] => Boolean(link[1]));
  const reminders = c.reminders.filter((item) => !item.completedAt);
  return (
    <div className="grid gap-x-12 gap-y-10 lg:grid-cols-[1.6fr_1fr]">
      <section>
        <Heading
          action={
            canEdit ? (
              <button className="kos-btn" onClick={() => setEditing(true)}>
                Edit details
              </button>
            ) : undefined
          }
        >
          Details
        </Heading>
        <dl className="border-b border-kos-border">
          {(
            [
              ["Teammate", personName(c.assignedToId)],
              ["Reviewer", personName(c.reviewerId)],
              [
                "Wallet list",
                SUBMISSION_LABELS[c.submissionStatus] ?? "Not started",
              ],
              ["Hosting date", fullDate(c.hostAt)],
              ["Wallets due", fullDate(c.walletSubmissionDeadline)],
              ["Collab ends", fullDate(c.collaborationDeadline)],
              ["Follow up on", fullDate(c.followUpAt)],
            ] as const
          ).map(([label, value]) => (
            <div
              key={label}
              className="flex items-baseline justify-between gap-6 border-t border-kos-border py-3 text-[15px]"
            >
              <dt className="text-kos-muted">{label}</dt>
              <dd
                className={`text-right font-medium ${value === "Not set" || value === "No one yet" ? "text-kos-muted" : ""}`}
              >
                {value}
              </dd>
            </div>
          ))}
        </dl>
      </section>
      <div className="space-y-10">
        <section>
          <Heading>Links</Heading>
          {links.length ? (
            <ul className="border-b border-kos-border">
              {links.map(([label, url]) => (
                <li key={label} className="border-t border-kos-border">
                  <a
                    className="kos-focus flex min-h-12 items-center justify-between gap-4 text-[15px] font-medium underline-offset-4 hover:underline"
                    href={url}
                    target="_blank"
                    rel="noreferrer"
                  >
                    {label}
                    <span className="truncate font-normal text-kos-muted">
                      {url.replace(/^https?:\/\/(www\.)?/u, "")}
                    </span>
                  </a>
                </li>
              ))}
            </ul>
          ) : (
            <Nothing>No links yet.</Nothing>
          )}
        </section>
        <section>
          <Heading>Reminders</Heading>
          {reminders.length ? (
            <ul className="border-b border-kos-border">
              {reminders.slice(0, 5).map((item) => (
                <li
                  key={item.id}
                  className="border-t border-kos-border py-3 text-[15px]"
                >
                  <span className="block font-medium">{item.title}</span>
                  <span className="text-sm text-kos-muted">
                    {fullDate(item.dueAt)}
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <Nothing>Nothing to chase.</Nothing>
          )}
        </section>
      </div>
    </div>
  );
}

function RequirementsTab({
  value,
  canEdit,
  onSave,
}: {
  value: string;
  canEdit: boolean;
  onSave: (value: string) => Promise<boolean>;
}) {
  const [text, setText] = useState(value);
  useEffect(() => setText(value), [value]);
  return (
    <section className="max-w-3xl">
      <Heading>Requirements</Heading>
      {canEdit ? (
        <>
          <textarea
            aria-label="Requirements"
            className="kos-input min-h-72 resize-y text-[15px] leading-7"
            value={text}
            onChange={(event) => setText(event.target.value)}
            placeholder="Roles, social tasks, wallet rules and anything else the partner asked for"
          />
          <button className="kos-btn-primary mt-4" onClick={() => onSave(text)}>
            Save requirements
          </button>
        </>
      ) : (
        <p className="whitespace-pre-wrap text-[15px] leading-7">
          {text || "Nothing written down yet."}
        </p>
      )}
    </section>
  );
}

function WalletsTab({
  data,
  org,
  canEdit,
  canExport,
  mutate,
  setMessage,
}: {
  data: DetailData;
  org: string;
  canEdit: boolean;
  canExport: boolean;
  mutate: () => Promise<unknown>;
  setMessage: (message: string) => void;
}) {
  const c = data.collaboration;
  const [importOpen, setImportOpen] = useState(false);
  const [importText, setImportText] = useState("");
  const [importChain, setImportChain] = useState("ETHEREUM");
  const [importBusy, setImportBusy] = useState(false);
  const [importErrors, setImportErrors] = useState<
    { row: number; error: string }[]
  >([]);
  async function exportWallets(format: string) {
    const res = await fetch(
      `/api/${org}/collaborations/${c.id}/wallets/export?format=${format}`,
    );
    if (!res.ok) {
      const body = await res.json().catch(() => ({}));
      return setMessage(body.error ?? "Couldn’t download the wallets.");
    }
    const blob = await res.blob();
    const disposition = res.headers.get("content-disposition") ?? "";
    const filename =
      disposition.match(/filename="([^"]+)"/)?.[1] ?? `wallets.${format}`;
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = filename;
    link.click();
    URL.revokeObjectURL(url);
    setMessage("Wallets downloaded and marked as sent.");
    await mutate();
  }
  async function setStatus(walletId: string, status: string) {
    await fetch(`/api/${org}/collaborations/${c.id}/wallets/${walletId}`, {
      method: "PATCH",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ status }),
    });
    mutate();
  }
  async function importWallets() {
    if (!importText.trim()) return;
    setImportBusy(true);
    setImportErrors([]);
    const res = await fetch(
      `/api/${org}/collaborations/${c.id}/wallets/import`,
      {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          content: importText,
          defaultChain: importChain,
        }),
      },
    );
    const body = await res.json().catch(() => ({}));
    setImportBusy(false);
    setImportErrors(Array.isArray(body.errors) ? body.errors : []);
    if (!res.ok) {
      setMessage(body.error ?? "Couldn’t import those wallets.");
      return;
    }
    setMessage(
      `${body.imported} registered wallet${body.imported === 1 ? "" : "s"} imported${body.errors?.length ? `; ${body.errors.length} row${body.errors.length === 1 ? "" : "s"} skipped` : ""}.`,
    );
    setImportText("");
    await mutate();
  }
  return (
    <div>
      <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
        <p className="mr-auto text-[15px]">
          <span className="text-2xl font-semibold tracking-[-0.03em] tabular-nums">
            {data.walletProgress.percent}%
          </span>{" "}
          <span className="text-kos-muted">
            of wallets in. {data.walletProgress.remaining} still to come
            {data.walletProgress.rejected
              ? `, ${data.walletProgress.rejected} rejected`
              : ""}
            .
          </span>
        </p>
        <div className="flex flex-wrap gap-2">
          {canEdit ? (
            <button
              className="kos-btn"
              aria-expanded={importOpen}
              onClick={() => setImportOpen((value) => !value)}
            >
              Import a list
            </button>
          ) : null}
          {canExport ? (
            <>
              <button className="kos-btn" onClick={() => exportWallets("csv")}>
                CSV
              </button>
              <button className="kos-btn" onClick={() => exportWallets("xlsx")}>
                Excel
              </button>
              <button
                className="kos-btn-primary"
                onClick={() => exportWallets("txt")}
              >
                Addresses only
              </button>
            </>
          ) : null}
        </div>
      </div>
      <div className="mt-4 h-1.5 bg-kos-border">
        <div
          className="h-full bg-kos-primary"
          style={{ width: `${data.walletProgress.percent}%` }}
        />
      </div>
      {canExport ? (
        <p className="mt-2 text-sm text-kos-muted">
          Downloading the wallets marks them as sent.
        </p>
      ) : null}
      {canEdit && importOpen ? (
        <section className="mt-6 rounded-xl border border-kos-border p-4 sm:p-5">
          <Heading>Import a wallet list</Heading>
          <p className="mb-5 max-w-3xl text-[15px] leading-relaxed text-kos-muted">
            One person per line: Discord ID, then wallet address. Add a chain
            column if the list mixes chains. Each address has to match the
            wallet that person already saved, and nobody’s saved wallet is
            changed.
          </p>
          <div className="grid gap-4 lg:grid-cols-[220px_1fr]">
            <label>
              <span className="kos-label">Chain</span>
              <select
                className="kos-input"
                value={importChain}
                onChange={(event) => setImportChain(event.target.value)}
              >
                {WALLET_CHAINS.map((chain) => (
                  <option key={chain} value={chain}>
                    {walletChainLabel(chain)}
                  </option>
                ))}
              </select>
            </label>
            <label>
              <span className="kos-label">List</span>
              <textarea
                className="kos-input min-h-36 resize-y font-mono leading-6"
                value={importText}
                onChange={(event) => setImportText(event.target.value)}
                placeholder={
                  "discord_id,chain,wallet_address\n123456789,ETHEREUM,0x…"
                }
              />
            </label>
          </div>
          <div className="mt-4 flex flex-wrap gap-2">
            <WorkButton
              type="submit"
              busy={Boolean(importBusy)}
              busyLabel="Checking…"
              className="kos-btn-primary"
              disabled={importBusy || !importText.trim()}
              onClick={importWallets}
            >
              Check and import
            </WorkButton>
            <label className="kos-btn cursor-pointer focus-within:ring-2 focus-within:ring-kos-primary">
              Choose a file
              <input
                type="file"
                accept=".csv,.txt,text/csv,text/plain"
                className="sr-only"
                onChange={async (event) => {
                  const file = event.target.files?.[0];
                  if (file) setImportText(await file.text());
                }}
              />
            </label>
          </div>
          {importErrors.length ? (
            <div
              role="alert"
              className="mt-5 max-h-52 overflow-auto border-l-4 border-kos-warn pl-4 text-sm"
            >
              {importErrors.slice(0, 25).map((item, index) => (
                <div key={`${item.row}-${index}`} className="py-1">
                  Row {item.row}: {item.error}
                </div>
              ))}
              {importErrors.length > 25 ? (
                <div className="py-1 text-kos-muted">
                  And {importErrors.length - 25} more.
                </div>
              ) : null}
            </div>
          ) : null}
        </section>
      ) : null}
      {c.wallets.length ? (
        <ul className="mt-6 border-b border-kos-border">
          {c.wallets.map((wallet) => {
            const name = wallet.user.globalName ?? wallet.user.username;
            return (
              <li
                key={wallet.id}
                className="flex items-center gap-3.5 border-t border-kos-border py-2.5"
              >
                <Avatar
                  person={{
                    id: wallet.userId,
                    name,
                    avatarUrl: wallet.user.avatarUrl,
                  }}
                />
                <div className="min-w-0 flex-1">
                  <div className="truncate text-[15px] font-medium">{name}</div>
                  <div className="truncate text-sm text-kos-muted">
                    {collaborationChainText([], wallet.chain) ||
                      "No wallet yet"}
                  </div>
                </div>
                {canEdit ? (
                  <select
                    aria-label={`Wallet status for ${name}`}
                    className={`kos-input w-auto ${WALLET_TONES[wallet.status] ?? ""}`}
                    value={wallet.status}
                    onChange={(event) =>
                      setStatus(wallet.id, event.target.value)
                    }
                  >
                    {Object.entries(WALLET_LABELS).map(([value, label]) => (
                      <option key={value} value={value}>
                        {label}
                      </option>
                    ))}
                  </select>
                ) : (
                  <span
                    className={`text-sm font-medium ${WALLET_TONES[wallet.status] ?? ""}`}
                  >
                    {WALLET_LABELS[wallet.status] ?? wallet.status}
                  </span>
                )}
              </li>
            );
          })}
        </ul>
      ) : (
        <Nothing className="mt-6">
          Winners show up here on their own once a linked raffle ends.
        </Nothing>
      )}
    </div>
  );
}

function RafflesTab({
  data,
  org,
  canEdit,
  canExport,
  canCreate,
  onCreate,
  mutate,
  setMessage,
}: {
  data: DetailData;
  org: string;
  canEdit: boolean;
  canExport: boolean;
  canCreate: boolean;
  onCreate: () => void;
  mutate: () => Promise<unknown>;
  setMessage: (message: string) => void;
}) {
  const [raffleId, setRaffleId] = useState("");
  async function attach() {
    if (!raffleId) return;
    const res = await fetch(
      `/api/${org}/collaborations/${data.collaboration.id}/raffles`,
      {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ raffleId: Number(raffleId) }),
      },
    );
    const body = await res.json().catch(() => ({}));
    if (!res.ok) return setMessage(body.error ?? "Couldn’t link that raffle.");
    setRaffleId("");
    setMessage("Raffle linked.");
    await mutate();
  }
  async function detach(id: number) {
    await fetch(`/api/${org}/collaborations/${data.collaboration.id}/raffles`, {
      method: "DELETE",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ raffleId: id }),
    });
    mutate();
  }
  const link =
    "font-medium underline decoration-kos-muted underline-offset-4 hover:decoration-kos-fg";
  return (
    <div>
      {data.collaboration.raffles.length ? (
        <ul className="border-b border-kos-border">
          {data.collaboration.raffles.map(({ raffle }) => {
            const files = `/api/${org}/collaborations/${data.collaboration.id}/artifacts/${raffle.id}`;
            return (
              <li
                key={raffle.id}
                className="flex flex-col gap-4 border-t border-kos-border py-5 first:border-t-0 first:pt-0 sm:flex-row"
              >
                <RaffleBanner
                  name={raffle.projectName}
                  src={raffle.bannerUrl}
                  compact
                  className="kos-cut h-36 w-full shrink-0 sm:h-28 sm:w-44"
                />
                <div className="min-w-0 flex-1">
                  <h3 className="text-lg font-semibold tracking-[-0.02em]">
                    <Link
                      className="kos-focus underline-offset-4 hover:underline"
                      href={`/${org}/raffles/${raffle.id}`}
                    >
                      {raffle.projectName}
                    </Link>
                  </h3>
                  <p className="mt-0.5 text-[15px] text-kos-muted">
                    {raffle.title}.{" "}
                    {raffle.status.charAt(0) +
                      raffle.status.slice(1).toLowerCase()}
                    , {raffle.entryCount.toLocaleString("en-US")}{" "}
                    {raffle.entryCount === 1 ? "entry" : "entries"},{" "}
                    {raffle._count.winners}{" "}
                    {raffle._count.winners === 1 ? "winner" : "winners"}.{" "}
                    {collaborationChainText([{ raffle }]) || "No chain set"}.
                  </p>
                  <div className="mt-3 flex flex-wrap gap-x-5 gap-y-2 text-[15px]">
                    <Link
                      className={link}
                      href={publicRafflePath({
                        raffleId: raffle.id,
                        organizationSlug: org,
                        projectName: raffle.projectName,
                      })}
                    >
                      Public page
                    </Link>
                    {raffle.proof?.messageLink ? (
                      <a
                        className={link}
                        href={raffle.proof.messageLink}
                        target="_blank"
                        rel="noreferrer"
                      >
                        Proof post
                      </a>
                    ) : null}
                    {raffle.proof?.artifactsStoredAt ? (
                      <>
                        <a className={link} href={`${files}/pdf`}>
                          Proof PDF
                        </a>
                        <a className={link} href={`${files}/card`}>
                          Winner card
                        </a>
                        {canExport ? (
                          <a className={link} href={`${files}/csv`}>
                            Winners CSV
                          </a>
                        ) : null}
                      </>
                    ) : null}
                    {canEdit ? (
                      <button
                        className="text-kos-muted hover:text-kos-bad"
                        onClick={() => detach(raffle.id)}
                      >
                        Unlink
                      </button>
                    ) : null}
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      ) : (
        <Nothing>
          No raffles yet. Link one and its winners’ wallets are tracked here.
        </Nothing>
      )}
      {canEdit || canCreate ? (
        <section className="mt-8">
          <Heading>Link another raffle</Heading>
          <div className="flex flex-col gap-2 sm:flex-row">
            {canEdit ? (
              <>
                <select
                  aria-label="Raffle to link"
                  className="kos-input sm:max-w-md"
                  value={raffleId}
                  onChange={(event) => setRaffleId(event.target.value)}
                >
                  <option value="">Choose a raffle</option>
                  {data.availableRaffles.map((raffle) => (
                    <option key={raffle.id} value={raffle.id}>
                      {raffle.projectName}, #{raffle.id},{" "}
                      {raffle.status.toLowerCase()}
                    </option>
                  ))}
                </select>
                <button
                  className="kos-btn whitespace-nowrap"
                  disabled={!raffleId}
                  onClick={attach}
                >
                  Link raffle
                </button>
              </>
            ) : null}
            {canCreate ? (
              <button className="kos-btn whitespace-nowrap" onClick={onCreate}>
                Create a new one
              </button>
            ) : null}
          </div>
        </section>
      ) : null}
    </div>
  );
}

function ContactsTab({
  data,
  org,
  canEdit,
  mutate,
  setMessage,
}: {
  data: DetailData;
  org: string;
  canEdit: boolean;
  mutate: () => Promise<unknown>;
  setMessage: (message: string) => void;
}) {
  const [form, setForm] = useState({
    name: "",
    role: "",
    discord: "",
    telegram: "",
    xUrl: "",
    email: "",
    notes: "",
    conversation: "",
  });
  const [editingId, setEditingId] = useState<string | null>(null);
  const set = (key: keyof typeof form, value: string) =>
    setForm((current) => ({ ...current, [key]: value }));
  function reset() {
    setEditingId(null);
    setForm({
      name: "",
      role: "",
      discord: "",
      telegram: "",
      xUrl: "",
      email: "",
      notes: "",
      conversation: "",
    });
  }
  async function add() {
    const res = await itemRequest(
      org,
      data.collaboration.id,
      editingId ? "PATCH" : "POST",
      {
        kind: "contact",
        ...(editingId ? { itemId: editingId } : {}),
        ...form,
      },
    );
    if (!res.ok) return setMessage(res.error);
    setMessage(editingId ? "Contact updated." : "Contact added.");
    reset();
    mutate();
  }
  function edit(contact: DetailData["collaboration"]["contacts"][number]) {
    setEditingId(contact.id);
    setForm({
      name: contact.name,
      role: contact.role ?? "",
      discord: contact.discord ?? "",
      telegram: contact.telegram ?? "",
      xUrl: contact.xUrl ?? "",
      email: contact.email ?? "",
      notes: contact.notes ?? "",
      conversation: contact.conversation ?? "",
    });
  }
  async function remove(itemId: string) {
    await itemRequest(org, data.collaboration.id, "DELETE", {
      kind: "contact",
      itemId,
    });
    mutate();
  }
  return (
    <div className="grid gap-x-12 gap-y-10 lg:grid-cols-[1.6fr_1fr]">
      <div>
        {data.collaboration.contacts.length ? (
          <ul className="border-b border-kos-border">
            {data.collaboration.contacts.map((contact) => (
              <li
                key={contact.id}
                className="border-t border-kos-border py-5 first:border-t-0 first:pt-0"
              >
                <div className="flex items-start justify-between gap-4">
                  <div className="min-w-0">
                    <h3 className="text-lg font-semibold tracking-[-0.02em]">
                      {contact.name}
                    </h3>
                    <p className="text-[15px] text-kos-muted">
                      {[
                        contact.role ?? "Contact",
                        contact.isPrimary ? "main contact" : null,
                      ]
                        .filter(Boolean)
                        .join(", ")}
                    </p>
                  </div>
                  {canEdit ? (
                    <div className="flex shrink-0 gap-4">
                      <button
                        className="kos-focus min-h-9 text-sm font-medium text-kos-muted hover:text-kos-fg"
                        onClick={() => edit(contact)}
                      >
                        Edit
                      </button>
                      <button
                        className="kos-focus min-h-9 text-sm font-medium text-kos-muted hover:text-kos-bad"
                        onClick={() => remove(contact.id)}
                      >
                        Remove
                      </button>
                    </div>
                  ) : null}
                </div>
                <dl className="mt-3 grid gap-x-6 gap-y-2 text-[15px] sm:grid-cols-2">
                  {(
                    [
                      ["Discord", contact.discord],
                      ["Telegram", contact.telegram],
                      ["Email", contact.email],
                    ] as const
                  ).map(([label, value]) =>
                    value ? (
                      <div key={label} className="flex min-w-0 gap-2">
                        <dt className="shrink-0 text-kos-muted">{label}</dt>
                        <dd className="truncate">{value}</dd>
                      </div>
                    ) : null,
                  )}
                  {contact.xUrl ? (
                    <div className="flex min-w-0 gap-2">
                      <dt className="shrink-0 text-kos-muted">X</dt>
                      <dd className="truncate">
                        <a
                          className="underline decoration-kos-muted underline-offset-4 hover:decoration-kos-fg"
                          href={contact.xUrl}
                          target="_blank"
                          rel="noreferrer"
                        >
                          {contact.xUrl.replace(/^https?:\/\/(www\.)?/u, "")}
                        </a>
                      </dd>
                    </div>
                  ) : null}
                </dl>
                {contact.notes ? (
                  <p className="mt-3 whitespace-pre-wrap text-[15px] leading-relaxed">
                    {contact.notes}
                  </p>
                ) : null}
                {contact.conversation ? (
                  <details className="mt-3">
                    <summary className="kos-focus min-h-9 w-fit cursor-pointer text-sm font-medium text-kos-muted hover:text-kos-fg">
                      What we’ve said so far
                    </summary>
                    <p className="mt-1 whitespace-pre-wrap text-[15px] leading-relaxed">
                      {contact.conversation}
                    </p>
                  </details>
                ) : null}
              </li>
            ))}
          </ul>
        ) : (
          <Nothing>No contacts yet.</Nothing>
        )}
      </div>
      {canEdit ? (
        <section>
          <Heading
            action={
              editingId ? (
                <button
                  className="kos-focus min-h-9 text-sm font-medium text-kos-muted hover:text-kos-fg"
                  onClick={reset}
                >
                  Cancel
                </button>
              ) : undefined
            }
          >
            {editingId ? "Edit contact" : "Add a contact"}
          </Heading>
          <div className="space-y-4">
            {(
              [
                ["name", "Name"],
                ["role", "Role"],
                ["discord", "Discord"],
                ["telegram", "Telegram"],
                ["xUrl", "X profile"],
                ["email", "Email"],
              ] as const
            ).map(([key, label]) => (
              <Input
                key={key}
                label={label}
                value={form[key]}
                onChange={(value) => set(key, value)}
              />
            ))}
            <label className="block">
              <span className="kos-label">Private notes</span>
              <textarea
                className="kos-input min-h-20"
                value={form.notes}
                onChange={(event) => set("notes", event.target.value)}
              />
            </label>
            <label className="block">
              <span className="kos-label">What you’ve said so far</span>
              <textarea
                className="kos-input min-h-24"
                value={form.conversation}
                onChange={(event) => set("conversation", event.target.value)}
              />
            </label>
            <button
              className="kos-btn-primary"
              disabled={!form.name.trim()}
              onClick={add}
            >
              {editingId ? "Save contact" : "Add contact"}
            </button>
          </div>
        </section>
      ) : null}
    </div>
  );
}

function NotesTab({
  data,
  org,
  canEdit,
  people,
  mutate,
  setMessage,
}: {
  data: DetailData;
  org: string;
  canEdit: boolean;
  people: Map<string, Person>;
  mutate: () => Promise<unknown>;
  setMessage: (message: string) => void;
}) {
  const [body, setBody] = useState("");
  const [pinned, setPinned] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  async function add() {
    const res = await itemRequest(
      org,
      data.collaboration.id,
      editingId ? "PATCH" : "POST",
      {
        kind: "note",
        ...(editingId ? { itemId: editingId } : {}),
        body,
        pinned,
      },
    );
    if (!res.ok) return setMessage(res.error);
    setBody("");
    setPinned(false);
    setEditingId(null);
    mutate();
  }
  async function update(itemId: string, patch: Record<string, unknown>) {
    await itemRequest(org, data.collaboration.id, "PATCH", {
      kind: "note",
      itemId,
      ...patch,
    });
    mutate();
  }
  async function remove(itemId: string) {
    await itemRequest(org, data.collaboration.id, "DELETE", {
      kind: "note",
      itemId,
    });
    mutate();
  }
  return (
    <div className="max-w-3xl">
      {canEdit ? (
        <section className="mb-10">
          <Heading
            action={
              editingId ? (
                <button
                  className="kos-focus min-h-9 text-sm font-medium text-kos-muted hover:text-kos-fg"
                  onClick={() => {
                    setEditingId(null);
                    setBody("");
                    setPinned(false);
                  }}
                >
                  Cancel
                </button>
              ) : undefined
            }
          >
            {editingId ? "Edit note" : "New note"}
          </Heading>
          <RichTextEditor
            key={editingId ?? "new-note"}
            value={body}
            onChange={setBody}
          />
          <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
            <label className="flex min-h-11 items-center gap-2.5 text-[15px]">
              <input
                type="checkbox"
                className="h-5 w-5"
                checked={pinned}
                onChange={(event) => setPinned(event.target.checked)}
              />
              Keep it at the top
            </label>
            <button
              className="kos-btn-primary"
              disabled={richTextIsEmpty(body)}
              onClick={add}
            >
              {editingId ? "Save changes" : "Save note"}
            </button>
          </div>
        </section>
      ) : null}
      {data.collaboration.notes.length ? (
        <ul className="border-b border-kos-border">
          {data.collaboration.notes.map((note) => (
            <li key={note.id} className="border-t border-kos-border py-5">
              <div className="flex items-center gap-3">
                <Avatar person={people.get(note.authorId)} />
                <div className="mr-auto min-w-0">
                  <div className="truncate text-[15px] font-medium">
                    {people.get(note.authorId)?.name ?? "Team member"}
                  </div>
                  <div className="text-sm text-kos-muted">
                    {note.pinned ? "Pinned, " : ""}
                    {relative(note.updatedAt)}
                  </div>
                </div>
                {canEdit ? (
                  <div className="flex shrink-0 gap-4">
                    <button
                      className="kos-focus min-h-9 text-sm font-medium text-kos-muted hover:text-kos-fg"
                      onClick={() => {
                        setEditingId(note.id);
                        setBody(note.body);
                        setPinned(note.pinned);
                      }}
                    >
                      Edit
                    </button>
                    <button
                      className="kos-focus min-h-9 text-sm font-medium text-kos-muted hover:text-kos-fg"
                      onClick={() => update(note.id, { pinned: !note.pinned })}
                    >
                      {note.pinned ? "Unpin" : "Pin"}
                    </button>
                    <button
                      className="kos-focus min-h-9 text-sm font-medium text-kos-muted hover:text-kos-bad"
                      onClick={() => remove(note.id)}
                    >
                      Delete
                    </button>
                  </div>
                ) : null}
              </div>
              <RichText value={note.body} />
            </li>
          ))}
        </ul>
      ) : (
        <Nothing>No notes yet. Only your team can see them.</Nothing>
      )}
    </div>
  );
}

function FilesTab({
  data,
  org,
  canEdit,
  people,
  mutate,
  setMessage,
}: {
  data: DetailData;
  org: string;
  canEdit: boolean;
  people: Map<string, Person>;
  mutate: () => Promise<unknown>;
  setMessage: (message: string) => void;
}) {
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState(0);
  async function upload(file?: File) {
    if (!file) return;
    if (file.size > 15 * 1024 * 1024) {
      setMessage("Files must be 15 MB or smaller.");
      return;
    }
    setBusy(true);
    setProgress(0);
    const safeName =
      file.name.replace(/[^a-z0-9._-]+/gi, "-").slice(-100) || "file";
    try {
      const blob = await uploadBlob(
        `orgs/${org}/collaborations/${data.collaboration.id}/${Date.now()}-${safeName}`,
        file,
        {
          access: "private",
          handleUploadUrl: `/api/${org}/collaborations/${data.collaboration.id}/attachments`,
          contentType: file.type,
          multipart: file.size > 5 * 1024 * 1024,
          onUploadProgress: ({ percentage }) =>
            setProgress(Math.round(percentage)),
        },
      );
      const res = await fetch(
        `/api/${org}/collaborations/${data.collaboration.id}/attachments`,
        {
          method: "PUT",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ url: blob.url, name: file.name }),
        },
      );
      const body = await res.json().catch(() => ({}));
      if (!res.ok)
        throw new Error(body.error ?? "That didn’t upload. Try again.");
      setMessage("File added.");
      await mutate();
    } catch (error) {
      setMessage(
        error instanceof Error
          ? error.message
          : "That didn’t upload. Try again.",
      );
    } finally {
      setBusy(false);
      setProgress(0);
    }
  }
  async function remove(attachmentId: string) {
    await fetch(
      `/api/${org}/collaborations/${data.collaboration.id}/attachments`,
      {
        method: "DELETE",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ attachmentId }),
      },
    );
    mutate();
  }
  return (
    <div className="max-w-3xl">
      {canEdit ? (
        <label className="mb-8 flex cursor-pointer flex-col items-center rounded-xl border border-dashed border-kos-muted px-6 py-8 text-center focus-within:ring-2 focus-within:ring-kos-primary hover:bg-kos-card">
          <span className="text-[15px] font-semibold">
            {busy ? `Uploading, ${progress}% done` : "Choose a file to add"}
          </span>
          <span className="mt-1 text-sm text-kos-muted">
            Images, PDF, Word, Excel or CSV, up to 15 MB
          </span>
          <input
            type="file"
            className="sr-only"
            disabled={busy}
            onChange={(event) => upload(event.target.files?.[0])}
          />
        </label>
      ) : null}
      {data.collaboration.attachments.length ? (
        <ul className="border-b border-kos-border">
          {data.collaboration.attachments.map((file) => (
            <li
              key={file.id}
              className="flex items-center justify-between gap-4 border-t border-kos-border py-3"
            >
              <div className="min-w-0">
                <a
                  href={`/api/${org}/collaborations/${data.collaboration.id}/attachments?attachmentId=${file.id}`}
                  target="_blank"
                  rel="noreferrer"
                  className="kos-focus block truncate text-[15px] font-medium underline-offset-4 hover:underline"
                >
                  {file.name}
                </a>
                <div className="truncate text-sm text-kos-muted">
                  {formatBytes(file.size)}, added {relative(file.createdAt)} by{" "}
                  {people.get(file.uploadedById)?.name ?? "a team member"}
                </div>
              </div>
              {canEdit ? (
                <button
                  className="kos-focus min-h-9 text-sm font-medium text-kos-muted hover:text-kos-bad"
                  aria-label={`Remove ${file.name}`}
                  onClick={() => remove(file.id)}
                >
                  Remove
                </button>
              ) : null}
            </li>
          ))}
        </ul>
      ) : (
        <Nothing>No files yet.</Nothing>
      )}
    </div>
  );
}

function CommentsTab({
  data,
  org,
  canEdit,
  people,
  mutate,
  setMessage,
}: {
  data: DetailData;
  org: string;
  canEdit: boolean;
  people: Map<string, Person>;
  mutate: () => Promise<unknown>;
  setMessage: (message: string) => void;
}) {
  const [body, setBody] = useState("");
  const [editingId, setEditingId] = useState<string | null>(null);
  async function add() {
    const res = await itemRequest(
      org,
      data.collaboration.id,
      editingId ? "PATCH" : "POST",
      {
        kind: "comment",
        ...(editingId ? { itemId: editingId } : {}),
        body,
      },
    );
    if (!res.ok) return setMessage(res.error);
    setBody("");
    setEditingId(null);
    mutate();
  }
  async function remove(itemId: string) {
    await itemRequest(org, data.collaboration.id, "DELETE", {
      kind: "comment",
      itemId,
    });
    mutate();
  }
  return (
    <div className="max-w-3xl">
      {canEdit ? (
        <div className="mb-8">
          <textarea
            aria-label="Comment"
            className="kos-input min-h-24 text-[15px]"
            value={body}
            onChange={(event) => setBody(event.target.value)}
            placeholder="Share an update"
          />
          <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
            <span className="text-sm text-kos-muted">
              Type @ and a Discord ID to notify a teammate.
            </span>
            <div className="flex gap-2">
              {editingId ? (
                <button
                  className="kos-btn"
                  onClick={() => {
                    setEditingId(null);
                    setBody("");
                  }}
                >
                  Cancel
                </button>
              ) : null}
              <button
                className="kos-btn-primary"
                disabled={!body.trim()}
                onClick={add}
              >
                {editingId ? "Save changes" : "Comment"}
              </button>
            </div>
          </div>
        </div>
      ) : null}
      {data.collaboration.comments.length ? (
        <ul className="border-b border-kos-border">
          {data.collaboration.comments.map((comment) => (
            <li
              key={comment.id}
              className="flex items-start gap-3 border-t border-kos-border py-4"
            >
              <Avatar person={people.get(comment.authorId)} />
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-baseline gap-x-2">
                  <span className="text-[15px] font-medium">
                    {people.get(comment.authorId)?.name ?? "Team member"}
                  </span>
                  <span className="mr-auto text-sm text-kos-muted">
                    {relative(comment.createdAt)}
                  </span>
                  {canEdit ? (
                    <span className="flex gap-4">
                      <button
                        className="kos-focus min-h-9 text-sm font-medium text-kos-muted hover:text-kos-fg"
                        onClick={() => {
                          setEditingId(comment.id);
                          setBody(comment.body);
                        }}
                      >
                        Edit
                      </button>
                      <button
                        className="kos-focus min-h-9 text-sm font-medium text-kos-muted hover:text-kos-bad"
                        onClick={() => remove(comment.id)}
                      >
                        Delete
                      </button>
                    </span>
                  ) : null}
                </div>
                <p className="whitespace-pre-wrap break-words text-[15px] leading-relaxed">
                  {comment.body}
                </p>
              </div>
            </li>
          ))}
        </ul>
      ) : (
        <Nothing>No comments yet.</Nothing>
      )}
    </div>
  );
}

function ActivityTimeline({
  items,
  people,
}: {
  items: DetailData["collaboration"]["activities"];
  people: Map<string, Person>;
}) {
  if (!items.length) return <Nothing>Nothing has happened yet.</Nothing>;
  return (
    <ol className="max-w-3xl border-b border-kos-border">
      {items.map((item) => (
        <li
          key={item.id}
          className="grid gap-x-6 border-t border-kos-border py-3.5 first:border-t-0 first:pt-0 sm:grid-cols-[170px_1fr]"
        >
          <time
            dateTime={item.createdAt}
            className="text-sm leading-6 text-kos-muted"
          >
            {fullDate(item.createdAt)}
          </time>
          <div>
            <div className="text-[15px] font-medium">{item.title}</div>
            {item.body ? (
              <p className="text-[15px] leading-relaxed text-kos-muted">
                {item.body}
              </p>
            ) : null}
            <div className="text-sm text-kos-muted">
              {item.actorId
                ? (people.get(item.actorId)?.name ?? "Team member")
                : "KOSraffles"}
            </div>
          </div>
        </li>
      ))}
    </ol>
  );
}

function Heading({
  children,
  action,
}: {
  children: ReactNode;
  action?: ReactNode;
}) {
  return (
    <div className="mb-3 flex min-h-10 flex-wrap items-center justify-between gap-3">
      <h2 className="text-lg font-semibold tracking-[-0.02em]">{children}</h2>
      {action}
    </div>
  );
}

function Nothing({
  children,
  className = "",
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <p className={`text-[15px] text-kos-muted ${className}`}>{children}</p>
  );
}

function Numbers({ items }: { items: [label: string, value: ReactNode][] }) {
  return (
    <dl className="mt-7 flex flex-wrap gap-x-10 gap-y-4 border-y border-kos-border py-4">
      {items.map(([label, value]) => (
        <div key={label} className="min-w-[7rem]">
          <dt className="text-sm text-kos-muted">{label}</dt>
          <dd className="mt-1 text-2xl font-semibold tracking-[-0.03em] tabular-nums">
            {value}
          </dd>
        </div>
      ))}
    </dl>
  );
}

const SUBMISSION_LABELS: Record<string, string> = {
  NOT_STARTED: "Not started",
  COLLECTING: "Collecting",
  READY: "Ready to send",
  SUBMITTED: "Sent",
  ACCEPTED: "Accepted",
  REJECTED: "Rejected",
};

const WALLET_LABELS: Record<string, string> = {
  WAITING: "Waiting",
  COLLECTED: "Collected",
  SUBMITTED: "Sent",
  REJECTED: "Rejected",
};

const WALLET_TONES: Record<string, string> = {
  SUBMITTED: "text-kos-ok",
  REJECTED: "text-kos-bad",
  WAITING: "text-kos-muted",
};

function Input({
  label,
  value,
  onChange,
  type = "text",
  placeholder,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  type?: string;
  placeholder?: string;
}) {
  return (
    <label className="block">
      <span className="kos-label">{label}</span>
      <input
        className="kos-input"
        type={type}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        placeholder={placeholder}
      />
    </label>
  );
}
function TeamSelect({
  label,
  value,
  team,
  onChange,
  allowEmpty = false,
}: {
  label: string;
  value: string;
  team: Person[];
  onChange: (value: string) => void;
  allowEmpty?: boolean;
}) {
  return (
    <label className="block">
      <span className="kos-label">{label}</span>
      <select
        className="kos-input"
        value={value}
        onChange={(event) => onChange(event.target.value)}
      >
        {allowEmpty ? <option value="">No one</option> : null}
        {team.map((person) => (
          <option key={person.id} value={person.id}>
            {person.name}, {person.role}
          </option>
        ))}
      </select>
    </label>
  );
}
function Avatar({ person }: { person?: Person }) {
  return (
    <div className="flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-full bg-kos-border text-xs font-semibold">
      {person?.avatarUrl ? (
        <img
          src={person.avatarUrl}
          alt=""
          className="h-full w-full object-cover"
        />
      ) : (
        (person?.name ?? "T").slice(0, 2).toUpperCase()
      )}
    </div>
  );
}

function RichTextEditor({
  value,
  onChange,
}: {
  value: string;
  onChange: (value: string) => void;
}) {
  const editor = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (editor.current && editor.current.innerHTML !== value) {
      editor.current.innerHTML = value;
    }
  }, [value]);
  function command(name: string, commandValue?: string) {
    editor.current?.focus();
    document.execCommand(name, false, commandValue);
    onChange(editor.current?.innerHTML ?? "");
  }
  const tools = [
    ["Bold", "bold", undefined, "B"],
    ["Italic", "italic", undefined, "I"],
    ["Underline", "underline", undefined, "U"],
    ["Heading", "formatBlock", "h3", "H"],
    ["Bullet list", "insertUnorderedList", undefined, "List"],
    ["Numbered list", "insertOrderedList", undefined, "1, 2, 3"],
    ["Quote", "formatBlock", "blockquote", "Quote"],
    ["Clear formatting", "removeFormat", undefined, "Clear"],
  ] as const;
  return (
    <div className="overflow-hidden rounded-xl border border-kos-border bg-kos-panel focus-within:border-kos-primary">
      <div
        className="flex flex-wrap gap-1 border-b border-kos-border p-1.5"
        role="toolbar"
        aria-label="Note formatting"
      >
        {tools.map(([label, name, commandValue, display]) => (
          <button
            key={label}
            type="button"
            title={label}
            aria-label={label}
            className="kos-focus h-10 min-w-10 rounded-lg px-2.5 text-sm font-medium text-kos-muted hover:bg-white/[0.08] hover:text-kos-fg"
            onMouseDown={(event) => {
              event.preventDefault();
              command(name, commandValue);
            }}
          >
            {display}
          </button>
        ))}
      </div>
      <div
        ref={editor}
        contentEditable
        suppressContentEditableWarning
        role="textbox"
        aria-multiline="true"
        data-placeholder="What should the team know?"
        className="min-h-40 px-4 py-3 text-[15px] leading-7 outline-none empty:before:pointer-events-none empty:before:text-kos-muted empty:before:content-[attr(data-placeholder)] [&_blockquote]:border-l-2 [&_blockquote]:border-kos-primary [&_blockquote]:pl-3 [&_h3]:text-lg [&_h3]:font-semibold [&_li]:ml-5 [&_ol]:list-decimal [&_p]:my-2 [&_ul]:list-disc"
        onInput={(event) => onChange(event.currentTarget.innerHTML)}
      />
    </div>
  );
}

function RichText({ value }: { value: string }) {
  return (
    <div
      className="mt-3 whitespace-pre-wrap text-[15px] leading-7 [&_a]:underline [&_blockquote]:my-3 [&_blockquote]:border-l-2 [&_blockquote]:border-kos-primary [&_blockquote]:pl-3 [&_code]:rounded [&_code]:bg-white/[0.07] [&_code]:px-1 [&_h2]:mt-4 [&_h2]:text-xl [&_h2]:font-semibold [&_h3]:mt-4 [&_h3]:text-lg [&_h3]:font-semibold [&_li]:ml-5 [&_ol]:list-decimal [&_p]:my-2 [&_pre]:overflow-auto [&_pre]:rounded-xl [&_pre]:bg-kos-panel [&_pre]:p-3 [&_ul]:list-disc"
      dangerouslySetInnerHTML={{ __html: value }}
    />
  );
}

function richTextIsEmpty(value: string): boolean {
  return !value
    .replace(/<[^>]*>/g, "")
    .replace(/&nbsp;|\s/gi, "")
    .trim();
}

function overviewForm(c: DetailData["collaboration"]) {
  return {
    projectName: c.projectName,
    logoUrl: c.partner.logoUrl ?? "",
    bannerUrl: c.partner.bannerUrl ?? "",
    websiteUrl: c.partner.websiteUrl ?? "",
    discordUrl: c.partner.discordUrl ?? "",
    xUrl: c.partner.xUrl ?? "",
    chain: c.partner.chain ?? "",
    category: c.partner.category ?? "",
    whitelistAllocation: String(c.whitelistAllocation),
    priority: c.priority,
    tags: c.tags.map(({ tag }) => tag.name).join(", "),
    hostAt: dateInput(c.hostAt),
    hostingDeadline: dateInput(c.hostingDeadline),
    walletSubmissionDeadline: dateInput(c.walletSubmissionDeadline),
    collaborationDeadline: dateInput(c.collaborationDeadline),
    followUpAt: dateInput(c.followUpAt),
    noResponseDays: String(c.noResponseDays),
    ownerId: c.ownerId ?? "",
    assignedToId: c.assignedToId ?? "",
    reviewerId: c.reviewerId ?? "",
    privateNotes: c.partner.privateNotes ?? "",
    trustRating: c.partner.trustRating ? String(c.partner.trustRating) : "",
  };
}

async function itemRequest(
  org: string,
  id: string,
  method: string,
  body: Record<string, unknown>,
): Promise<{ ok: boolean; error: string }> {
  const res = await fetch(`/api/${org}/collaborations/${id}/items`, {
    method,
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });
  const data = await res.json().catch(() => ({}));
  return { ok: res.ok, error: data.error ?? "That didn’t work. Try again." };
}

function dateInput(value: string | null) {
  if (!value) return "";
  const date = new Date(value);
  return new Date(date.getTime() - date.getTimezoneOffset() * 60_000)
    .toISOString()
    .slice(0, 16);
}
function shortDate(value: string | null) {
  return value
    ? new Date(value).toLocaleDateString(undefined, {
        day: "numeric",
        month: "short",
      })
    : "Not set";
}
function fullDate(value: string | null) {
  return value
    ? new Date(value).toLocaleString(undefined, {
        day: "numeric",
        month: "short",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
      })
    : "Not set";
}
function relative(value: string) {
  const seconds = Math.round((new Date(value).getTime() - Date.now()) / 1000);
  const formatter = new Intl.RelativeTimeFormat(undefined, { numeric: "auto" });
  if (Math.abs(seconds) < 60) return formatter.format(seconds, "second");
  const minutes = Math.round(seconds / 60);
  if (Math.abs(minutes) < 60) return formatter.format(minutes, "minute");
  const hours = Math.round(minutes / 60);
  if (Math.abs(hours) < 24) return formatter.format(hours, "hour");
  return formatter.format(Math.round(hours / 24), "day");
}
function formatBytes(value: number | null) {
  if (!value) return "Unknown size";
  if (value < 1024) return `${value} B`;
  if (value < 1024 * 1024) return `${Math.round(value / 1024)} KB`;
  return `${(value / 1024 / 1024).toFixed(1)} MB`;
}
