"use client";

import Link from "next/link";
import { useState } from "react";
import { ImageDrop } from "@/components/ImageDrop";
import { IconClose, IconPlus } from "@/components/icons";
import { closeAfter, type RaffleDraft } from "@/lib/raffle-draft";
import { WALLET_CHAINS, walletChainLabel } from "@/lib/wallet-validation";
import {
  ChannelField,
  Choices,
  Field,
  RolePicker,
  Switch,
} from "./BuilderFields";
import type { BuilderData } from "./useBuilderData";

interface StepProps {
  draft: RaffleDraft;
  set: (patch: Partial<RaffleDraft>) => void;
  data: Omit<BuilderData, "tasks"> & { tasks: { id: string; title: string }[] };
  slug: string;
}

const toggled = (list: string[], value: string) =>
  list.includes(value)
    ? list.filter((item) => item !== value)
    : [...list, value];
const input = "kos-input min-h-12";

export function ProjectStep({ draft, set }: StepProps) {
  return (
    <>
      <div className="grid gap-5 sm:grid-cols-2">
        <Field label="Project name">
          {(id) => (
            <input
              id={id}
              className={input}
              maxLength={120}
              value={draft.projectName}
              onChange={(event) => set({ projectName: event.target.value })}
            />
          )}
        </Field>
        <Field label="Spots">
          {(id) => (
            <input
              id={id}
              type="number"
              min={1}
              inputMode="numeric"
              className={input}
              value={draft.spots || ""}
              onChange={(event) => set({ spots: Number(event.target.value) })}
            />
          )}
        </Field>
      </div>
      <Field
        label="Title"
        hint="Put GTD or FCFS in it and members see how sure the spot is."
      >
        {(id) => (
          <input
            id={id}
            className={input}
            maxLength={120}
            placeholder="GTD whitelist"
            value={draft.title}
            onChange={(event) => set({ title: event.target.value })}
          />
        )}
      </Field>
      <div>
        <p className="mb-1.5 text-[15px] font-semibold">Banner (optional)</p>
        <ImageDrop
          value={draft.bannerUrl}
          onChange={(bannerUrl) => set({ bannerUrl })}
        />
      </div>
      <Field label="About the project (optional)">
        {(id) => (
          <textarea
            id={id}
            className="kos-input min-h-24"
            value={draft.description}
            onChange={(event) => set({ description: event.target.value })}
          />
        )}
      </Field>
      <Field label="Project link (optional)">
        {(id) => (
          <input
            id={id}
            type="url"
            className={input}
            placeholder="https://"
            value={draft.externalUrl}
            onChange={(event) => set({ externalUrl: event.target.value })}
          />
        )}
      </Field>
    </>
  );
}

export function EntryStep({ draft, set, data, slug }: StepProps) {
  const setTask = (index: number, patch: { label?: string; url?: string }) =>
    set({
      tasks: draft.tasks.map((task, i) =>
        i === index ? { ...task, ...patch } : task,
      ),
    });
  return (
    <>
      <section>
        <h2 className="mb-2 text-[15px] font-semibold">
          {draft.roles.length === 0
            ? "Everyone in the server can enter"
            : draft.roles.length === 1
              ? "Only members with this Discord role"
              : draft.roleMatchMode === "ALL"
                ? "Members with all of these Discord roles"
                : "Anyone with one of these Discord roles"}
        </h2>
        <RolePicker
          meta={data.meta}
          roles={draft.roles}
          onChange={(roles) => set({ roles })}
        />
        {draft.roles.length > 1 ? (
          <div className="mt-3">
            <Choices
              label="How many of the roles are needed"
              options={[
                { value: "ANY", label: "Any one role" },
                { value: "ALL", label: "All of them" },
              ]}
              selected={[draft.roleMatchMode]}
              onToggle={(value) =>
                set({ roleMatchMode: value === "ALL" ? "ALL" : "ANY" })
              }
            />
          </div>
        ) : null}
      </section>

      {data.tasks.length > 0 ? (
        <section>
          <h2 className="mb-2 text-[15px] font-semibold">
            Tasks Mazli checks for you
          </h2>
          <Choices
            label="Tasks Mazli checks for you"
            options={data.tasks.map((task) => ({
              value: task.id,
              label: task.title,
            }))}
            selected={draft.verificationTaskIds}
            onToggle={(id) =>
              set({
                verificationTaskIds: toggled(draft.verificationTaskIds, id),
              })
            }
          />
        </section>
      ) : null}

      <section>
        <h2 className="text-[15px] font-semibold">Other steps</h2>
        <p className="mb-2 text-sm text-kos-muted">
          “Follow @name” gets its X link on its own, and Mazli checks the follow
          on X. Members connect their X account once to enter. They confirm any
          other step themselves, after opening its link.
        </p>
        <ul className="space-y-3">
          {draft.tasks.map((task, index) => (
            <li key={index} className="flex items-start gap-2">
              <div className="grid min-w-0 flex-1 gap-2 sm:grid-cols-2">
                <input
                  aria-label={`Step ${index + 1}`}
                  className={input}
                  maxLength={80}
                  placeholder="Follow the project on X"
                  value={task.label}
                  onChange={(event) =>
                    setTask(index, { label: event.target.value })
                  }
                />
                <input
                  aria-label={`Link for step ${index + 1}`}
                  type="url"
                  className={input}
                  placeholder="Link (optional)"
                  value={task.url}
                  onChange={(event) =>
                    setTask(index, { url: event.target.value })
                  }
                />
              </div>
              <button
                type="button"
                aria-label={`Remove step ${index + 1}`}
                onClick={() =>
                  set({ tasks: draft.tasks.filter((_, i) => i !== index) })
                }
                className="kos-focus flex h-12 w-11 shrink-0 items-center justify-center rounded-xl text-kos-muted hover:bg-white/[0.06] hover:text-kos-fg"
              >
                <IconClose width={18} height={18} />
              </button>
            </li>
          ))}
        </ul>
        {draft.tasks.length < 10 ? (
          <button
            type="button"
            onClick={() =>
              set({ tasks: [...draft.tasks, { label: "", url: "" }] })
            }
            className="kos-focus mt-1 inline-flex min-h-11 items-center gap-2 rounded-xl text-[15px] font-medium underline-offset-4 hover:underline"
          >
            <IconPlus width={16} height={16} strokeWidth={2.25} /> Add a step
          </button>
        ) : null}
      </section>

      <section className="border-b border-kos-border">
        <Switch
          label="Ask for a wallet before entry"
          hint="Members without a saved wallet can’t enter"
          checked={draft.requireWallet}
          onChange={(requireWallet) => set({ requireWallet })}
        />
        <Switch
          label="Collect winners’ wallets"
          hint="Winners are asked for one after the draw"
          checked={draft.collectWallets}
          onChange={(collectWallets) => set({ collectWallets })}
        />
        {draft.requireWallet || draft.collectWallets ? (
          <div className="pb-4">
            <ChainPicker
              chains={draft.walletChains}
              onChange={(walletChains) => set({ walletChains })}
            />
          </div>
        ) : null}
        <Switch
          label="Weight the draw by role"
          hint={
            data.weightedRoles > 0
              ? `${data.weightedRoles} weighted ${data.weightedRoles === 1 ? "role" : "roles"} set up. Only your team can see this`
              : "Only your team can see this"
          }
          checked={draft.useRoleWeights}
          onChange={(useRoleWeights) => set({ useRoleWeights })}
        />
        {draft.useRoleWeights && data.weightedRoles === 0 ? (
          <p className="pb-4 text-sm text-kos-warn">
            No role has a weight on this server yet, so everyone counts the
            same.{" "}
            <Link
              href={`/${slug}/settings#weights`}
              className="font-medium underline underline-offset-4"
            >
              Set weights in Settings
            </Link>
          </p>
        ) : null}
        <Switch
          label="Hold results for review"
          hint="Winners stay hidden until you publish"
          checked={draft.holdResults}
          onChange={(holdResults) => set({ holdResults })}
        />
        <Switch
          label="Hide entry count"
          hint="When off, members see it until entries close"
          checked={draft.hideEntries}
          onChange={(hideEntries) => set({ hideEntries })}
        />
      </section>
    </>
  );
}

/** The common chains, whatever is already picked, and the rest on request. */
function ChainPicker({
  chains,
  onChange,
}: {
  chains: string[];
  onChange: (chains: string[]) => void;
}) {
  const [all, setAll] = useState(false);
  // Fixed when it opens, so a chain that is switched off doesn't vanish.
  const [picked] = useState(chains);
  const shown = WALLET_CHAINS.filter(
    (chain, index) => all || index < 5 || picked.includes(chain),
  );
  return (
    <>
      <Choices
        label="Wallet chains"
        options={shown.map((chain) => ({
          value: chain,
          label: walletChainLabel(chain),
        }))}
        selected={chains}
        onToggle={(chain) => onChange(toggled(chains, chain))}
      />
      {all ? null : (
        <button
          type="button"
          onClick={() => setAll(true)}
          className="kos-focus min-h-11 rounded-lg text-sm font-medium text-kos-muted hover:text-kos-fg"
        >
          Show {WALLET_CHAINS.length - shown.length} more chains
        </button>
      )}
    </>
  );
}

const LENGTHS = [
  { hours: 24, label: "24 hours" },
  { hours: 72, label: "3 days" },
  { hours: 168, label: "7 days" },
];

export function ScheduleStep({ draft, set }: StepProps) {
  const zone = Intl.DateTimeFormat().resolvedOptions().timeZone;
  return (
    <>
      <section>
        <h2 className="mb-2 text-[15px] font-semibold">Opens</h2>
        <Choices
          label="Opens"
          options={[
            { value: "now", label: "As soon as you publish" },
            { value: "later", label: "At a set time" },
          ]}
          selected={[draft.scheduled ? "later" : "now"]}
          onToggle={(value) => set({ scheduled: value === "later" })}
        />
        {draft.scheduled ? (
          <Field label="Opening time" className="mt-5">
            {(id) => (
              <input
                id={id}
                type="datetime-local"
                className={input}
                value={draft.startAt}
                onChange={(event) => set({ startAt: event.target.value })}
              />
            )}
          </Field>
        ) : null}
      </section>
      <section>
        <Field label="Closing time" hint={`Your time zone: ${zone}`}>
          {(id) => (
            <input
              id={id}
              type="datetime-local"
              className={input}
              value={draft.endAt}
              onChange={(event) => set({ endAt: event.target.value })}
            />
          )}
        </Field>
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <span className="text-sm text-kos-muted">Or close it after</span>
          {LENGTHS.map(({ hours, label }) => (
            <button
              key={hours}
              type="button"
              onClick={() =>
                set({ endAt: closeAfter(draft, hours, Date.now()) })
              }
              className="kos-btn kos-focus min-h-11"
            >
              {label}
            </button>
          ))}
        </div>
      </section>
    </>
  );
}

export function PostStep({
  draft,
  set,
  data,
  lockedServer,
  onGuild,
}: StepProps & { lockedServer: boolean; onGuild: (guildId: string) => void }) {
  return (
    <>
      {data.guilds.length > 1 || lockedServer ? (
        <Field
          label="Discord server"
          hint={
            lockedServer
              ? "A copied raffle stays in the server it came from."
              : undefined
          }
        >
          {(id) => (
            <select
              id={id}
              className={input}
              value={draft.guildId}
              disabled={lockedServer}
              onChange={(event) => onGuild(event.target.value)}
            >
              {data.guilds.map((guild) => (
                <option key={guild.guildId} value={guild.guildId}>
                  {guild.name}
                </option>
              ))}
            </select>
          )}
        </Field>
      ) : null}
      {data.metaFailed ? (
        <p role="alert" className="text-sm text-kos-warn">
          Couldn’t load this server’s channels. Refresh and try again.
        </p>
      ) : null}
      <ChannelField
        label="Post the raffle in"
        empty="Pick a channel"
        meta={data.meta}
        value={draft.channelId}
        onChange={(channelId) => set({ channelId })}
      />
      <AnnounceFields draft={draft} set={set} data={data} />
      <PingChoice draft={draft} set={set} />
      <p className="text-sm text-kos-muted">
        The bot posts to Discord within a few seconds of publishing. You can add
        Telegram from the raffle’s own page afterwards.
      </p>
    </>
  );
}

/** Where the winners and the draw proof go. */
export function AnnounceFields({
  draft,
  set,
  data,
}: Pick<StepProps, "draft" | "set" | "data">) {
  return (
    <div className="grid gap-5 sm:grid-cols-2">
      <ChannelField
        label="Announce winners in"
        empty="Same channel"
        meta={data.meta}
        value={draft.announceChannelId}
        onChange={(announceChannelId) => set({ announceChannelId })}
      />
      <ChannelField
        label="Post the draw proof in"
        empty="Same as winners"
        meta={data.meta}
        value={draft.proofChannelId}
        onChange={(proofChannelId) => set({ proofChannelId })}
      />
    </div>
  );
}

export function PingChoice({ draft, set }: Pick<StepProps, "draft" | "set">) {
  return (
    <section>
      <h2 className="mb-2 text-[15px] font-semibold">
        Who gets pinged when it opens
      </h2>
      <Choices
        label="Who gets pinged when it opens"
        options={[
          { value: "everyone", label: "@everyone" },
          { value: "here", label: "@here" },
          { value: "none", label: "Nobody" },
        ]}
        selected={[draft.startPing]}
        onToggle={(value) =>
          set({ startPing: value as RaffleDraft["startPing"] })
        }
      />
    </section>
  );
}
