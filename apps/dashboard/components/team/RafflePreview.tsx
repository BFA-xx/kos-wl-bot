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
  const tasks = draft.tasks
    .filter((task) => task.label.trim())
    .map((task) => ({
      ...task,
      url: raffleStepUrl(task.label, task.url) ?? "",
    }));
  const links = tasks.filter((task) => task.url.trim()).slice(0, 5);
  const button = "min-h-9 rounded-[8px] text-sm font-medium text-[#fff]";
  return (
    <div className="rounded-xl bg-[#313338] p-4 text-[15px] leading-snug text-[#dbdee1]">
      {draft.startPing !== "none" ? (
        <p className="mb-2">
          <span className="rounded bg-[#3f4377] px-1 font-medium text-[#e3e6ff]">
            @{draft.startPing}
          </span>
        </p>
      ) : null}
      <div className="rounded border-l-4 border-[#e5e5e5] bg-[#2b2d31] p-4">
        <p className="text-sm font-semibold text-[#fff]">
          Hosted by {hostName}
        </p>
        <p className="mt-2 break-words text-2xl font-bold uppercase leading-tight text-[#fff]">
          {nameOf(draft)}
        </p>
        <p className="text-xs text-[#b5bac1]">{titleOf(draft)}</p>
        {draft.externalUrl.trim() ? (
          <p className="text-xs text-[#5cb8ff]">Visit project ↗</p>
        ) : null}
        {draft.description.trim() ? (
          <p className="mt-3 line-clamp-6 whitespace-pre-line break-words">
            {draft.description.trim()}
          </p>
        ) : null}
        <p className="mt-3">
          <strong className="text-[#fff]">Status</strong> —{" "}
          {live ? "🟢 LIVE" : "⚪ UPCOMING"}
          <br />⏱{" "}
          {live
            ? `Ends ${when(draft.endAt, "at a time you set")}`
            : `Opens ${when(draft.startAt, "at a time you set")}`}
        </p>
        <dl className="mt-3 grid grid-cols-3 gap-3 text-sm">
          <Part label="◆ WL Spots" value={String(draft.spots || 0)} />
          {live && !draft.hideEntries ? (
            <>
              <Part label="Entries" value="0" />
              <Part label="Odds" value="—" />
            </>
          ) : null}
          <Part
            wide
            label={`Eligible Roles${
              draft.roles.length > 1
                ? draft.roleMatchMode === "ALL"
                  ? " · must hold all"
                  : " · any qualifies"
                : ""
            }`}
            value={
              draft.roles.length
                ? draft.roles.map((role) => `▸ @${role.roleName}`).join("\n")
                : "Everyone"
            }
          />
          {tasks.length > 0 ? (
            <Part
              wide
              label="✅ Tasks to qualify"
              value={[
                ...tasks
                  .filter((task) => !task.url.trim())
                  .map((task) => `• ${task.label.trim()}`),
                ...(links.length ? ["• Use the buttons below"] : []),
              ].join("\n")}
            />
          ) : null}
        </dl>
        {draft.bannerUrl ? (
          <RaffleArt
            src={draft.bannerUrl}
            name={nameOf(draft)}
            className="mt-4 h-40 w-full rounded"
          />
        ) : null}
        <p className="mt-3 text-xs text-[#b5bac1]">Powered by Mazli</p>
      </div>
      <div className="mt-2 flex flex-wrap gap-2">
        <FakeButton
          className={`${button} ${live ? "bg-[#1f7a43]" : "bg-[#4e5058]"}`}
        >
          {live ? "Enter Giveaway" : "Not Started Yet"}
        </FakeButton>
        <FakeButton className={`${button} bg-[#4e5058]`}>Leave</FakeButton>
      </div>
      {links.length > 0 ? (
        <div className="mt-2 flex flex-wrap gap-2">
          {links.map((task, index) => (
            <FakeButton
              key={index}
              className={`${button} max-w-full bg-[#4e5058]`}
            >
              {task.label.trim()} ↗
            </FakeButton>
          ))}
        </div>
      ) : null}
    </div>
  );
}

function Part({
  label,
  value,
  wide = false,
}: {
  label: string;
  value: string;
  wide?: boolean;
}) {
  return (
    <div className={wide ? "col-span-3" : ""}>
      <dt className="font-semibold text-[#fff]">{label}</dt>
      <dd className="whitespace-pre-line break-words">{value}</dd>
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
