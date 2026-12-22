"use client";

import { useEffect, useState } from "react";
import useSWR from "swr";
import { Crest } from "@/components/Face";
import { IconChevron } from "@/components/icons";
import { Empty } from "@/components/ui";
import { Loading } from "@/components/live/Handoff";
import { fetchJson } from "@/components/member/useMemberRaffles";
import { StepHead } from "./SetupParts";

export interface SetupServer {
  id: string;
  name: string;
  icon: string | null;
}
interface ServerRow extends SetupServer {
  owner: boolean;
  taken: boolean;
  slug: string | null;
}

/** Step 1: which Discord server. */
export function ServerStep({
  adding,
  here,
  wanted,
  onPick,
  onSkip,
}: {
  /** The team this server is for, when there already is one. */
  adding: string | null;
  /** This page's address, to come back to after signing in again. */
  here: string;
  /** A server that was picked before the page was left for Discord. */
  wanted: string | null;
  onPick: (server: SetupServer, inviteBase: string) => void;
  /** Set up without Discord. Only for a new community. */
  onSkip?: () => void;
}) {
  const { data, error, mutate } = useSWR<{
    servers?: ServerRow[];
    inviteBase?: string;
    error?: string;
  }>("/api/orgs/servers", fetchJson);
  const [filter, setFilter] = useState("");
  const servers = data?.servers ?? [];
  const picked = servers.find(
    (server) => server.id === wanted && !server.taken,
  );
  useEffect(() => {
    if (picked) onPick(picked, data?.inviteBase ?? "");
    // Only the answer from Discord decides this, not a new callback.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [picked?.id]);
  const shown = servers.filter((server) =>
    server.name.toLowerCase().includes(filter.trim().toLowerCase()),
  );
  const signedOut = data?.error === "reconnect_discord";

  return (
    <>
      <StepHead
        step={1}
        title="Which server is it?"
        about={
          adding
            ? `Pick the Discord server to add to ${adding}.`
            : "Pick your Discord server. We take the name and picture from there."
        }
      />
      <div className="mt-8 max-w-xl">
        {signedOut ? (
          <Empty
            action={
              <a
                className="kos-btn-primary min-h-11"
                href={`/api/auth/discord/login?next=${encodeURIComponent(here)}`}
              >
                Sign in with Discord again
              </a>
            }
          >
            Discord signed you out, so we can’t see your servers.
          </Empty>
        ) : data?.error || error ? (
          <Empty
            action={
              <button
                type="button"
                className="kos-btn min-h-11"
                onClick={() => void mutate()}
              >
                Try again
              </button>
            }
          >
            {data?.error ?? "Your servers didn’t load."}
          </Empty>
        ) : !data || picked ? (
          <Loading label="Loading your servers" rows={4} />
        ) : servers.length === 0 ? (
          <Empty
            action={
              <button
                type="button"
                className="kos-btn min-h-11"
                onClick={() => void mutate()}
              >
                Look again
              </button>
            }
          >
            You don’t run a Discord server with this account. Ask the owner to
            give you a role with Manage Server, or send them this page.
          </Empty>
        ) : (
          <>
            {servers.length > 7 ? (
              <input
                aria-label="Find a server"
                placeholder="Find a server"
                className="kos-input mb-3 min-h-12"
                value={filter}
                onChange={(event) => setFilter(event.target.value)}
              />
            ) : null}
            <ul className="divide-y divide-kos-border border-y border-kos-border">
              {shown.map((server) => (
                <li key={server.id}>
                  <ServerLine
                    server={server}
                    onPick={() => onPick(server, data.inviteBase ?? "")}
                  />
                </li>
              ))}
              {shown.length === 0 ? (
                <li className="py-4 text-[15px] text-kos-muted">
                  None of your servers is called that.
                </li>
              ) : null}
            </ul>
            <p className="mt-4 text-sm text-kos-muted">
              Not here? You need to own the server, or have Manage Server in it.
            </p>
          </>
        )}
        {onSkip ? (
          <button
            type="button"
            onClick={onSkip}
            className="kos-focus mt-3 min-h-11 text-[15px] font-medium underline underline-offset-4"
          >
            Set up without Discord
          </button>
        ) : null}
      </div>
    </>
  );
}

function ServerLine({
  server,
  onPick,
}: {
  server: ServerRow;
  onPick: () => void;
}) {
  const inside = (
    <>
      <Crest name={server.name} src={server.icon} />
      <span className="min-w-0 flex-1">
        <span className="block truncate text-[17px] font-semibold tracking-[-0.01em]">
          {server.name}
        </span>
        <span className="block text-sm text-kos-muted">
          {server.slug
            ? "Set up already. Open it"
            : server.taken
              ? "Another team has set it up"
              : server.owner
                ? "You own it"
                : "You help run it"}
        </span>
      </span>
      {server.taken && !server.slug ? null : (
        <IconChevron
          width={18}
          height={18}
          className="shrink-0 -rotate-90 text-kos-muted transition-transform duration-200 group-hover:translate-x-1"
        />
      )}
    </>
  );
  const line =
    "kos-focus group flex min-h-[72px] w-full items-center gap-4 py-3 text-left";
  if (server.slug)
    return (
      <a href={`/${server.slug}/dashboard`} className={line}>
        {inside}
      </a>
    );
  return (
    <button
      type="button"
      disabled={server.taken}
      onClick={onPick}
      className={`${line} disabled:cursor-not-allowed disabled:opacity-55`}
    >
      {inside}
    </button>
  );
}
