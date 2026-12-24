"use client";

import { useEffect, useState } from "react";
import useSWR from "swr";
import { useOrg, useCan } from "@/lib/org-context";
import { PERMISSIONS } from "@/lib/permissions";
import { Crest } from "@/components/Face";
import { IconPlus } from "@/components/icons";
import { Empty, Said } from "@/components/ui";
import { plural } from "@/lib/format";
import { Loading } from "@/components/live/Handoff";
import { Reveal } from "@/components/live/Reveal";
import { Toggle } from "@/components/live/Toggle";
import { WorkButton } from "@/components/live/WorkButton";
import { Choices, Field } from "@/components/team/BuilderFields";

const fetcher = (url: string) => fetch(url).then((response) => response.json());
const FLAGS = [
  ["GREETINGS", "Say hello back"],
  ["QUICK_RAFFLES", "Quick raffles"],
  ["ONBOARDING", "Welcome new members"],
  ["DISCORD_LINK", "Share the Discord link"],
  ["RAFFLES", "Raffles"],
  ["POINTS", "Points"],
  ["REFERRALS", "Referrals"],
  ["MODERATION", "Moderation"],
  ["ANNOUNCEMENTS", "Announcements"],
  ["AUTO_ANNOUNCEMENTS", "Automatic reminders"],
  ["MEMBERSHIP_CHECKS", "Check who is a member"],
] as const;
const OPTIONS = FLAGS.map(([value, label]) => ({ value, label }));

interface Community {
  id: string;
  telegramChatId: string;
  backingGuildId: string;
  communityName: string;
  status: "ACTIVE" | "DISABLED";
  featureFlags: string[];
  botVerifiedAt: string | null;
  _count: { publications: number };
}

interface CommunityData {
  communities: Community[];
  guilds: { id: string; name: string }[];
  error?: string;
}

export function TelegramCommunityManager() {
  const { slug } = useOrg();
  const canEdit = useCan(PERMISSIONS.SETTINGS_EDIT);
  const { data, mutate } = useSWR<CommunityData>(
    `/api/${slug}/integrations/telegram/communities`,
    fetcher,
  );
  const [chatId, setChatId] = useState("");
  const [name, setName] = useState("");
  const [guildId, setGuildId] = useState("");
  const [flags, setFlags] = useState<string[]>([
    "GREETINGS",
    "ONBOARDING",
    "RAFFLES",
    "ANNOUNCEMENTS",
    "AUTO_ANNOUNCEMENTS",
    "MEMBERSHIP_CHECKS",
  ]);
  const [busy, setBusy] = useState("");
  const [message, setMessage] = useState("");
  const [failed, setFailed] = useState(false);
  const [adding, setAdding] = useState(false);
  const [open, setOpen] = useState<string | null>(null);

  useEffect(() => {
    if (!guildId && data?.guilds[0]) setGuildId(data.guilds[0].id);
  }, [data?.guilds, guildId]);

  function toggleFlag(flag: string) {
    setFlags((current) =>
      current.includes(flag)
        ? current.filter((item) => item !== flag)
        : [...current, flag],
    );
  }

  async function connect(event: React.FormEvent) {
    event.preventDefault();
    setBusy("connect");
    setMessage("");
    const response = await fetch(
      `/api/${slug}/integrations/telegram/communities`,
      {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          telegramChatId: chatId,
          communityName: name,
          backingGuildId: guildId,
          featureFlags: flags,
        }),
      },
    );
    const body = await response.json().catch(() => ({}));
    setBusy("");
    setFailed(!response.ok);
    setMessage(
      response.ok
        ? "Your Telegram group is connected."
        : (body.error ?? "That group couldn’t be connected."),
    );
    if (response.ok) {
      setChatId("");
      setName("");
      setAdding(false);
      await mutate();
    }
  }

  async function updateCommunity(
    community: Community,
    patch: { status?: Community["status"]; featureFlags?: string[] },
  ) {
    setBusy(community.id);
    setMessage("");
    const response = await fetch(
      `/api/${slug}/integrations/telegram/communities/${community.id}`,
      {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          status: patch.status ?? community.status,
          featureFlags: patch.featureFlags ?? community.featureFlags,
        }),
      },
    );
    const body = await response.json().catch(() => ({}));
    setBusy("");
    setFailed(!response.ok);
    setMessage(
      response.ok ? "Saved." : (body.error ?? "That didn’t save. Try again."),
    );
    if (response.ok) await mutate();
  }

  async function setStatus(community: Community) {
    await updateCommunity(community, {
      status: community.status === "ACTIVE" ? "DISABLED" : "ACTIVE",
    });
  }

  async function toggleCommunityFlag(community: Community, flag: string) {
    await updateCommunity(community, {
      featureFlags: community.featureFlags.includes(flag)
        ? community.featureFlags.filter((item) => item !== flag)
        : [...community.featureFlags, flag],
    });
  }

  return (
    <div className="max-w-3xl">
      {!data ? (
        <Loading label="Loading Telegram groups" rows={2} />
      ) : (data.communities ?? []).length === 0 ? (
        <Empty>No Telegram group is connected yet.</Empty>
      ) : (
        <ul className="divide-y divide-kos-border border-y border-kos-border">
          {data.communities.map((community) => (
            <li key={community.id}>
              <div className="flex min-h-[4.5rem] items-center gap-3.5 py-2.5">
                <Crest name={community.communityName} />
                <div className="min-w-0 flex-1">
                  <p className="truncate font-semibold">
                    {community.communityName}
                  </p>
                  <p className="text-sm text-kos-muted">
                    {community.status === "ACTIVE" ? "" : "Switched off, "}
                    {plural(community._count.publications, "raffle post")}
                  </p>
                </div>
                <button
                  type="button"
                  aria-expanded={open === community.id}
                  className="kos-focus min-h-11 rounded-xl px-2 text-[15px] font-medium text-kos-muted hover:text-kos-fg"
                  onClick={() =>
                    setOpen(open === community.id ? null : community.id)
                  }
                >
                  {open === community.id ? "Close" : "What it does"}
                </button>
                <Toggle
                  label={`${community.communityName} is on`}
                  checked={community.status === "ACTIVE"}
                  disabled={!canEdit || Boolean(busy)}
                  onChange={() => void setStatus(community)}
                />
              </div>
              <Reveal open={open === community.id}>
                <div className="pb-5 pt-1">
                  <Choices
                    label={`What the bot does in ${community.communityName}`}
                    options={OPTIONS}
                    selected={community.featureFlags}
                    disabled={!canEdit || Boolean(busy)}
                    onToggle={(flag) =>
                      void toggleCommunityFlag(community, flag)
                    }
                  />
                  <p className="mt-3 text-sm text-kos-muted">
                    Chat ID {community.telegramChatId}
                  </p>
                </div>
              </Reveal>
            </li>
          ))}
        </ul>
      )}

      {message ? (
        <p className="mt-4">
          <Said bad={failed}>{message}</Said>
        </p>
      ) : null}

      {canEdit && data ? (
        <div className="mt-6">
          <button
            type="button"
            aria-expanded={adding}
            onClick={() => setAdding(!adding)}
            className={`kos-focus min-h-11 ${adding ? "kos-btn" : "kos-btn-primary"}`}
          >
            {adding ? (
              "Close"
            ) : (
              <>
                <IconPlus strokeWidth={2.25} /> Connect a group
              </>
            )}
          </button>
          <Reveal open={adding} focus>
            <form onSubmit={connect} className="space-y-6 pb-2 pt-6">
              <div className="grid gap-6 sm:grid-cols-2">
                <Field
                  label="Chat ID"
                  hint="Add the Mazli bot to the group as an admin first."
                >
                  {(id) => (
                    <input
                      id={id}
                      className="kos-input min-h-11"
                      value={chatId}
                      onChange={(event) => setChatId(event.target.value)}
                      placeholder="-1001234567890"
                      required
                    />
                  )}
                </Field>
                <Field label="Name" hint="Optional.">
                  {(id) => (
                    <input
                      id={id}
                      className="kos-input min-h-11"
                      value={name}
                      onChange={(event) => setName(event.target.value)}
                      placeholder="KOS Labs"
                    />
                  )}
                </Field>
              </div>
              <Field label="Discord server it belongs to" className="max-w-md">
                {(id) => (
                  <select
                    id={id}
                    className="kos-input min-h-11"
                    value={guildId}
                    onChange={(event) => setGuildId(event.target.value)}
                    required
                  >
                    {(data.guilds ?? []).map((guild) => (
                      <option key={guild.id} value={guild.id}>
                        {guild.name}
                      </option>
                    ))}
                  </select>
                )}
              </Field>
              <div>
                <p className="mb-2 text-[15px] font-semibold">
                  What should the bot do there?
                </p>
                <Choices
                  label="What the bot does"
                  options={OPTIONS}
                  selected={flags}
                  onToggle={toggleFlag}
                />
              </div>
              <WorkButton
                type="submit"
                busy={busy === "connect"}
                failed={failed}
                busyLabel="Checking…"
                className="kos-btn-primary min-h-11"
                disabled={!guildId}
              >
                Connect
              </WorkButton>
            </form>
          </Reveal>
        </div>
      ) : null}
    </div>
  );
}
