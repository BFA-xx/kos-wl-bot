"use client";

import { useEffect, useState } from "react";
import useSWR from "swr";
import { Reveal } from "@/components/live/Reveal";
import { WorkButton } from "@/components/live/WorkButton";
import { fetchJson } from "@/components/member/useMemberRaffles";
import { Field } from "@/components/team/BuilderFields";
import { typedSlug } from "@/lib/slug";
import { DiscordHelp, NO_LUCK, send, StepHead } from "./SetupParts";
import type { SetupServer } from "./ServerStep";
import { useDiscordWait } from "./useDiscordWait";

/**
 * Step 2: add the bot. The community is only made once the bot is in, so
 * someone who stops here leaves nothing half-finished behind.
 */
export function BotStep({
  server,
  org,
  host,
  inviteBase,
  onName,
  onBack,
  onDone,
}: {
  server: SetupServer;
  /** The team to add the server to, or null to make a new one. */
  org: { slug: string; name: string } | null;
  host: string;
  inviteBase: string;
  /** Tells the picture what is being typed. */
  onName: (name: string, slug: string) => void;
  onBack: () => void;
  onDone: (slug: string) => void;
}) {
  const [watching, setWatching] = useState(false);
  const { data } = useSWR<{ botIn: boolean; slug: string | null }>(
    `/api/orgs/servers/${server.id}?name=${encodeURIComponent(server.name)}`,
    fetchJson,
    { refreshInterval: watching ? 2_500 : 0 },
  );
  const [name, setName] = useState(server.name);
  const [ownSlug, setOwnSlug] = useState<string | null>(null);
  const [changing, setChanging] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const slug = ownSlug ?? data?.slug ?? "";
  const botIn = Boolean(data?.botIn);
  const wait = useDiscordWait(botIn, () => void finish());
  useEffect(() => setWatching(wait.waiting), [wait.waiting]);
  useEffect(() => onName(name, slug), [name, slug, onName]);
  // No address could be made from the name, so it has to be typed.
  const needsSlug = !org && data?.slug === null && !ownSlug;
  useEffect(() => {
    if (needsSlug) setChanging(true);
  }, [needsSlug]);

  const invite = `${inviteBase}&guild_id=${server.id}&disable_guild_select=true`;

  async function finish() {
    setBusy(true);
    setError(null);
    const { ok, body } = org
      ? await send(`/api/${org.slug}/guilds/connect`, "POST", {
          guildId: server.id,
        })
      : await send("/api/orgs", "POST", { name, slug, guildId: server.id });
    setBusy(false);
    if (ok) return onDone(org?.slug ?? body.slug);
    setError(
      body.error === "bot_not_in_server"
        ? "The bot isn’t in the server yet. Add it, then we carry on."
        : body.error === "reconnect_discord"
          ? "Discord signed you out. Sign in again, then come back here."
          : (body.error ?? NO_LUCK),
    );
  }

  return (
    <>
      <StepHead
        step={2}
        title={botIn ? "Mazli is in" : "Add Mazli to your server"}
        about={
          botIn
            ? `The bot is already in ${server.name}.`
            : "Discord opens and lists what Mazli may do. Press Authorize and this page moves on."
        }
      />
      <form
        className="mt-8 max-w-xl space-y-6"
        onSubmit={(event) => {
          event.preventDefault();
          setError(null);
          if (botIn) void finish();
          else wait.open(invite);
        }}
      >
        {org ? null : (
          <div className="border-y border-kos-border py-4">
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
              <div className="min-w-0 flex-1 basis-48">
                <p className="truncate text-[17px] font-semibold tracking-[-0.01em]">
                  {name || "No name yet"}
                </p>
                <p className="truncate text-sm text-kos-muted">
                  {host}/{slug || "…"}
                </p>
              </div>
              <button
                type="button"
                aria-expanded={changing}
                aria-controls="setup-name"
                onClick={() => setChanging((open) => !open)}
                className="kos-focus min-h-11 text-[15px] font-medium underline underline-offset-4"
              >
                {changing ? "Done" : "Change"}
              </button>
            </div>
            <Reveal
              id="setup-name"
              open={changing}
              focus={!needsSlug}
              className="-mx-1"
            >
              <div className="grid gap-5 px-1 pb-1 pt-4 sm:grid-cols-2">
                <Field label="Community name">
                  {(id) => (
                    <input
                      id={id}
                      className="kos-input min-h-12"
                      maxLength={80}
                      required
                      value={name}
                      onChange={(event) => setName(event.target.value)}
                    />
                  )}
                </Field>
                <Field
                  label="Web address"
                  hint={
                    needsSlug
                      ? "We couldn’t make one from the name, so type one."
                      : "Small letters, numbers and dashes."
                  }
                >
                  {(id) => (
                    <input
                      id={id}
                      className="kos-input min-h-12"
                      autoCapitalize="off"
                      spellCheck={false}
                      required
                      value={slug}
                      onChange={(event) =>
                        setOwnSlug(typedSlug(event.target.value))
                      }
                    />
                  )}
                </Field>
              </div>
            </Reveal>
          </div>
        )}

        {error ? (
          <p role="alert" className="text-[15px] text-kos-bad">
            {error}
          </p>
        ) : null}

        <div className="flex flex-wrap items-center gap-3">
          <WorkButton
            type="submit"
            data-magnetic
            busy={wait.waiting || busy}
            busyLabel={busy ? "Setting it up…" : "Waiting for Discord…"}
            disabled={!data || (!org && (!name.trim() || !slug))}
            className="kos-btn-primary min-h-14 px-7 text-lg max-sm:w-full"
          >
            {botIn ? "Carry on" : "Add Mazli"}
          </WorkButton>
          <button
            type="button"
            className="kos-btn min-h-14 px-6 text-base max-sm:w-full"
            onClick={() => {
              wait.stop();
              onBack();
            }}
          >
            Another server
          </button>
        </div>
        {wait.slow ? (
          <DiscordHelp url={invite}>
            Nothing yet. In Discord, check that {server.name} is chosen and
            press Authorize.
          </DiscordHelp>
        ) : null}
      </form>
    </>
  );
}
