"use client";

import { useState, type ReactNode } from "react";
import { raffleStepUrl } from "@kos/db/raffle-steps";
import { Segmented } from "@/components/ui";
import { RaffleArt } from "@/components/member/RaffleArt";
import { spotsText } from "@/lib/member-raffles";
import type { RaffleDraft } from "@/lib/raffle-draft";

type Place = "website" | "discord" | "telegram";
const PLACES: { key: Place; label: string }[] = [
  { key: "website", label: "Website" },
  { key: "discord", label: "Discord" },
  { key: "telegram", label: "Telegram" },
];

export interface PreviewProps {
  draft: RaffleDraft;
  /** What a member has to do before entering. */
  steps: string[];
  orgName: string;
  hostName: string;
}

/** What members will see, filled in as the team types. */
export function RafflePreview(props: PreviewProps) {
  const [place, setPlace] = useState<Place>("website");
  return (
    <section aria-label="Preview" className="min-w-0">
      <div className="mb-4 [&>div]:flex [&_button]:min-h-10 [&_button]:flex-1">
        <Segmented options={PLACES} value={place} onChange={setPlace} />
      </div>
      {place === "website" ? <WebsitePreview {...props} /> : null}
      {place === "discord" ? <DiscordPreview {...props} /> : null}
      {place === "telegram" ? <TelegramPreview {...props} /> : null}
    </section>
  );
}

const nameOf = (draft: RaffleDraft) =>
  draft.projectName.trim() || "Project name";
const titleOf = (draft: RaffleDraft) => draft.title.trim() || "Title";

/** "Wed 24 Dec, 18:00", or a gap that says what is missing. */
function when(value: string, missing: string): string {
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? missing
    : date.toLocaleString("en-GB", {
        weekday: "short",
        day: "numeric",
        month: "short",
        hour: "2-digit",
        minute: "2-digit",
      });
}

function WebsitePreview({ draft, steps, orgName }: PreviewProps) {
  return (
    <div className="kos-cut bg-kos-card [--cut:28px]">
      <RaffleArt
        src={draft.bannerUrl || null}
        name={nameOf(draft)}
        className="h-56 w-full"
      />
      <div className="px-7 pb-7 pt-5">
        <p className="break-words text-[30px] font-semibold leading-[1.1] tracking-[-0.035em]">
          {nameOf(draft)}
        </p>
        <p className="mt-1.5 text-kos-muted">
          {spotsText({ title: draft.title, spots: draft.spots || 0 })} from{" "}
          {orgName}
        </p>
        <p className="mt-3 text-[15px] font-medium">
          {draft.scheduled
            ? `Opens ${when(draft.startAt, "at a time you set")}`
            : `Closes ${when(draft.endAt, "at a time you set")}`}
        </p>
        {draft.description.trim() ? (
          <p className="mt-3 line-clamp-4 whitespace-pre-line break-words text-[15px] leading-6 text-kos-muted">
            {draft.description.trim()}
          </p>
        ) : null}
        {steps.length > 0 ? (
          <ul className="mt-4 divide-y divide-kos-border border-y border-kos-border">
            {steps.map((step, index) => (
              <li key={index} className="flex items-center gap-3 py-2.5">
                <span
                  aria-hidden
                  className="h-5 w-5 shrink-0 border-[1.5px] border-kos-muted"
                />
                <span className="min-w-0 break-words">{step}</span>
              </li>
            ))}
          </ul>
        ) : null}
        <FakeButton className="mt-5 min-h-12 rounded-xl bg-kos-primary text-kos-on">
          Enter raffle
        </FakeButton>
      </div>
    </div>
  );
}

/** Looks like the button members get, but does nothing in a preview. */
function FakeButton({
  className,
  children,
}: {
  className: string;
  children: ReactNode;
}) {
  return (
    <span
      className={`flex min-w-0 items-center justify-center px-3 text-center font-semibold ${className}`}
    >
      <span className="truncate">{children}</span>
    </span>
  );
}

/** The same parts, in the same order, as the bot's raffle post. */
function DiscordPreview({ draft, hostName }: PreviewProps) {
  const live = !draft.scheduled;
  const steps = draft.tasks
    .filter((task) => task.label.trim())
    .slice(0, 6)
    .map((task) => ({
      label: task.label.trim(),
      url: raffleStepUrl(task.label, task.url) ?? "",
    }));
  const button =
    "min-h-9 shrink-0 rounded-[8px] px-4 text-sm font-medium text-[#fff]";
  const name = nameOf(draft);
  const roles = draft.roles.map((role) => `@${role.roleName}`).join(" ");
  return (
    <div className="rounded-xl bg-[#1a1a1e] p-4 text-[15px] leading-snug text-[#dbdee1]">
      {live && draft.startPing !== "none" ? (
        <p className="mb-2 break-words">
          <strong className="text-[#fff]">
            {name} · {titleOf(draft)}
          </strong>{" "}
          raffle is open{" "}
          <span className="rounded bg-[#3f4377] px-1 font-medium text-[#e3e6ff]">
            @{draft.startPing}
          </span>
        </p>
      ) : null}
      <div
        className={`space-y-3 rounded-[8px] border-l-4 bg-[#242429] p-4 ${
          live ? "border-[#f7d84a]" : "border-[#8a8a8a]"
        }`}
      >
        {draft.bannerUrl ? (
          <RaffleArt
            src={draft.bannerUrl}
            name={name}
            className="h-40 w-full rounded-[8px]"
          />
        ) : null}
        <div>
          <p className="break-words text-2xl font-bold leading-tight text-[#fff]">
            {name}
          </p>
          <p className="mt-1 break-words text-[13px] text-[#b5bac1]">
            {titleOf(draft)} · Hosted by {hostName}
            {draft.externalUrl.trim() ? (
              <>
                {" "}
                · <span className="text-[#7bb0f5]">Visit project</span>
              </>
            ) : null}
          </p>
        </div>
        {draft.description.trim() ? (
          <p className="line-clamp-6 whitespace-pre-line break-words">
            {draft.description.trim()}
          </p>
        ) : null}
        <dl className="space-y-1 border-t border-[#3a3a40] pt-3">
          <Fact label="Spots" value={String(draft.spots || 0)} />
          {live && !draft.hideEntries ? (
            <Fact label="Entries" value="0" />
          ) : null}
          {live ? null : (
            <Fact
              label="Opens"
              value={when(draft.startAt, "at a time you set")}
            />
          )}
          <Fact label="Ends" value={when(draft.endAt, "at a time you set")} />
          <Fact
            label="Open to"
            value={
              draft.roles.length === 0
                ? "Everyone"
                : draft.roles.length === 1
                  ? roles
                  : `Members with ${draft.roleMatchMode === "ALL" ? "all" : "any"} of ${roles}`
            }
          />
        </dl>
        {steps.length > 0 ? (
          <div className="space-y-2 border-t border-[#3a3a40] pt-3">
            <p className="font-semibold text-[#fff]">How to enter</p>
            {live ? (
              <p className="!mt-0 text-[13px] text-[#b5bac1]">
                Open each step, do it, then press Verify.
              </p>
            ) : null}
            {steps.map((step, index) => (
              <div key={index} className="flex items-center gap-3">
                <span
                  className={`min-w-0 flex-1 break-words font-semibold ${
                    step.url ? "text-[#7bb0f5]" : "text-[#fff]"
                  }`}
                >
                  {step.label}
                </span>
                {live ? (
                  <FakeButton className={`${button} bg-[#3a3a41]`}>
                    Verify
                  </FakeButton>
                ) : null}
              </div>
            ))}
          </div>
        ) : null}
        <div className="flex flex-wrap gap-2 border-t border-[#3a3a40] pt-3">
          <FakeButton
            className={`${button} ${live ? "bg-[#1f7a43]" : "bg-[#3a3a41]"}`}
          >
            {live ? "Enter raffle" : "Not open yet"}
          </FakeButton>
          {live ? (
            <FakeButton className={`${button} bg-[#3a3a41]`}>Leave</FakeButton>
          ) : null}
        </div>
        <p className="text-[13px] text-[#b5bac1]">Powered by Mazli</p>
      </div>
    </div>
  );
}

function Fact({ label, value }: { label: string; value: string }) {
  return (
    <div className="break-words">
      <dt className="inline font-semibold text-[#fff]">{label}</dt>{" "}
      <dd className="inline">{value}</dd>
    </div>
  );
}

/** The post the bot sends when a raffle is added to a Telegram group. */
function TelegramPreview({ draft }: PreviewProps) {
  const live = !draft.scheduled;
  const rows = [
    ["Project", nameOf(draft)],
    ["Prize", titleOf(draft)],
    ["Winners", String(draft.spots || 0)],
    ["Status", live ? "Open" : "Scheduled"],
    ["Ends", when(draft.endAt, "At a time you set")],
  ];
  const button = "min-h-10 flex-1 rounded-lg bg-[#2b5278] text-sm text-[#fff]";
  return (
    <>
      <div className="rounded-xl bg-[#0e1621] p-4 text-[15px] leading-relaxed text-[#f5f5f5]">
        <div className="overflow-hidden rounded-xl bg-[#182533]">
          {draft.bannerUrl ? (
            <RaffleArt
              src={draft.bannerUrl}
              name={nameOf(draft)}
              className="h-44 w-full"
            />
          ) : null}
          <div className="break-words p-4">
            <p className="mb-3 font-bold">MAZLI RAFFLE</p>
            {rows.map(([label, value]) => (
              <p key={label}>
                <strong>{label}:</strong> {value}
              </p>
            ))}
          </div>
        </div>
        <div className="mt-1.5 flex gap-1.5">
          <FakeButton className={button}>
            {live ? "Enter raffle" : "Entry opens soon"}
          </FakeButton>
          <FakeButton className={button}>View details</FakeButton>
        </div>
      </div>
      <p className="mt-3 text-sm text-kos-muted">
        You add Telegram from the raffle’s page once it’s published.
      </p>
    </>
  );
}
