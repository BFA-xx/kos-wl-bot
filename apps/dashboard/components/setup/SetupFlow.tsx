"use client";

import Link from "next/link";
import {
  useCallback,
  useDeferredValue,
  useEffect,
  useRef,
  useState,
} from "react";
import useSWR from "swr";
import { IconCheck } from "@/components/icons";
import { MazliLogo } from "@/components/MazliLogo";
import { DrawnArt } from "@/components/live/DrawnArt";
import { LiveColour } from "@/components/live/LiveColour";
import { RaffleArt } from "@/components/member/RaffleArt";
import { fetchJson } from "@/components/member/useMemberRaffles";
import { BotStep } from "./BotStep";
import {
  ChannelStep,
  type ChannelChoice,
  type ServerInside,
} from "./ChannelStep";
import { NameStep } from "./NameStep";
import { ReadyStep } from "./ReadyStep";
import { ServerStep, type SetupServer } from "./ServerStep";
import { TeamStep } from "./TeamStep";

type Step = "server" | "name" | "bot" | "channels" | "team" | "ready";

/**
 * Setting up a community from nothing to its first raffle, one question at a
 * time. The address keeps up, so a reload or a shared screen picks up here.
 */
export function SetupFlow({
  org: startOrg,
  server: startServer,
  wanted: startWanted,
  host,
}: {
  org: { slug: string; name: string } | null;
  /** A server that is connected already: start with its channels. */
  server: SetupServer | null;
  /** The ID of a server that was picked but isn't connected yet. */
  wanted: string | null;
  host: string;
}) {
  const [step, setStep] = useState<Step>(startServer ? "channels" : "server");
  const [org, setOrg] = useState(startOrg);
  const [server, setServer] = useState(startServer);
  const [wanted, setWanted] = useState(startWanted);
  const [inviteBase, setInviteBase] = useState("");
  const [typed, setTyped] = useState({ name: "", slug: "" });
  const [channels, setChannels] = useState<ChannelChoice | null>(null);
  const [helpers, setHelpers] = useState(0);
  const [watching, setWatching] = useState(false);

  const onName = useCallback(
    (name: string, slug: string) => setTyped({ name, slug }),
    [],
  );

  const connected = org && server && step !== "bot" && step !== "server";
  const api = org && server ? `/api/${org.slug}/guilds/${server.id}/setup` : "";
  const { data: inside, mutate } = useSWR<ServerInside>(
    connected ? api : null,
    fetchJson,
    // Coming back from Discord looks again, so a fixed channel is noticed.
    { refreshInterval: watching ? 2_500 : 0 },
  );

  // The next question is read out and starts at the top of the page.
  const page = useRef<HTMLDivElement>(null);
  const last = useRef(step);
  useEffect(() => {
    if (last.current === step) return;
    last.current = step;
    window.scrollTo({ top: 0 });
    page.current
      ?.querySelector<HTMLElement>("[data-step-title]")
      ?.focus({ preventScroll: true });
  }, [step]);

  const start = org ? `/onboarding?org=${org.slug}&add=1` : "/onboarding";
  /**
   * Some browsers open Discord over this page instead of beside it. With the
   * server in the address, going back lands on the same step.
   */
  function remember(id: string | null) {
    setWanted(null);
    window.history.replaceState(
      null,
      "",
      id ? `${start}${org ? "&" : "?"}server=${id}` : start,
    );
  }

  function made(slug: string) {
    setOrg((current) => current ?? { slug, name: typed.name.trim() });
    window.history.replaceState(
      null,
      "",
      `/onboarding?org=${slug}${server ? `&server=${server.id}` : ""}`,
    );
    setStep(server ? "channels" : "team");
  }

  const name =
    org?.name ?? (typed.name.trim() || server?.name || "Your community");
  const slug = org?.slug ?? typed.slug;
  // The art is drawn from the name, so it changes as it is typed.
  const art = useDeferredValue(name);
  const done = [
    org && server ? `Mazli is in ${server.name}` : null,
    channels ? `Raffles go to #${channels.raffles}` : null,
    channels ? `Winners go to #${channels.winners ?? channels.raffles}` : null,
    helpers > 0
      ? `${helpers} ${helpers === 1 ? "role" : "roles"} can run raffles`
      : null,
  ].filter((line): line is string => line !== null);

  return (
    <main className="mx-auto grid min-h-dvh max-w-[1360px] gap-x-14 px-4 pb-10 sm:px-6 lg:grid-cols-[1fr_1.05fr] lg:px-8 lg:pb-8">
      <LiveColour src={server?.icon} name={art} />
      <div className="flex min-w-0 flex-col">
        <div className="flex h-20 items-center justify-between lg:h-24">
          <Link
            href="/"
            aria-label="Mazli home"
            className="kos-focus -my-2 flex min-h-11 items-center"
          >
            <MazliLogo className="h-6" />
          </Link>
          {step === "ready" ? null : (
            <Link
              href={org ? `/${org.slug}/dashboard` : "/me"}
              className="kos-focus inline-flex min-h-11 items-center px-1 text-[15px] font-medium text-kos-muted hover:text-kos-fg"
            >
              {org ? "Finish later" : "Not now"}
            </Link>
          )}
        </div>
        <div
          ref={page}
          key={step}
          className="flex flex-1 kos-fade flex-col pt-4 lg:justify-center lg:pb-16 lg:pt-0"
        >
          {step === "server" ? (
            <ServerStep
              adding={org?.name ?? null}
              here={start}
              wanted={wanted}
              onPick={(picked, base) => {
                remember(picked.id);
                setServer(picked);
                setInviteBase(base);
                setStep("bot");
              }}
              onSkip={org ? undefined : () => setStep("name")}
            />
          ) : step === "name" ? (
            <NameStep
              host={host}
              onName={onName}
              onBack={() => setStep("server")}
              onDone={made}
            />
          ) : step === "bot" && server ? (
            <BotStep
              server={server}
              org={org}
              host={host}
              inviteBase={inviteBase}
              onName={onName}
              onBack={() => {
                remember(null);
                setServer(null);
                setTyped({ name: "", slug: "" });
                setStep("server");
              }}
              onDone={made}
            />
          ) : step === "channels" ? (
            <ChannelStep
              api={api}
              inside={inside}
              refresh={mutate}
              onWatch={setWatching}
              onSkip={() => setStep("team")}
              onDone={(choice) => {
                setChannels(choice);
                setStep("team");
              }}
            />
          ) : step === "team" && org ? (
            <TeamStep
              slug={org.slug}
              api={server ? api : null}
              inside={inside}
              onDone={(roles) => {
                setHelpers(roles);
                setStep("ready");
              }}
            />
          ) : (
            <ReadyStep
              slug={slug}
              name={name}
              hasServer={Boolean(server)}
              first={!inside?.hasRaffles}
              facts={[
                ...(server ? [{ label: "Server", value: server.name }] : []),
                ...(channels
                  ? [
                      { label: "Raffles", value: `#${channels.raffles}` },
                      {
                        label: "Winners",
                        value: `#${channels.winners ?? channels.raffles}`,
                      },
                    ]
                  : []),
                { label: "Page", value: `${host}/c/${slug}` },
              ]}
            />
          )}
        </div>
      </div>

      <div aria-hidden className="hidden lg:block">
        <div className="sticky top-0 h-dvh max-h-[1000px] py-8">
          <div className="relative h-full">
            <span className="kos-art kos-cut absolute inset-0 block [--cut:64px]">
              <DrawnArt name={art} initials={false} />
            </span>
            <div className="absolute bottom-0 left-0 max-w-[85%] bg-kos-bg py-5 pr-8">
              <div className="flex items-center gap-4">
                <RaffleArt
                  src={server?.icon ?? null}
                  name={art}
                  className="kos-cut h-16 w-16 shrink-0 [--cut:12px]"
                />
                <div className="min-w-0">
                  <p className="truncate text-3xl font-semibold tracking-[-0.04em]">
                    {name}
                  </p>
                  <p className="truncate text-[15px] text-kos-muted">
                    {host}/{slug || "your-community"}
                  </p>
                </div>
              </div>
              {done.length > 0 ? (
                <ul className="mt-4 space-y-2">
                  {done.map((line) => (
                    <li
                      key={line}
                      className="flex kos-fade items-center gap-2.5 text-[17px] font-medium"
                    >
                      <IconCheck
                        width={18}
                        height={18}
                        strokeWidth={2.5}
                        className="shrink-0 text-kos-ok"
                      />
                      <span className="truncate">{line}</span>
                    </li>
                  ))}
                </ul>
              ) : null}
            </div>
          </div>
        </div>
      </div>
    </main>
  );
}
