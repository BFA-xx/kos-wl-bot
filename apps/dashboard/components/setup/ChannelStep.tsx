"use client";

import { useEffect, useState } from "react";
import type { KeyedMutator } from "swr";
import { Loading } from "@/components/live/Handoff";
import { Reveal } from "@/components/live/Reveal";
import { WorkButton } from "@/components/live/WorkButton";
import { Empty, Segmented } from "@/components/ui";
import { ChannelField } from "@/components/team/BuilderFields";
import { DiscordHelp, NO_LUCK, send, StepHead } from "./SetupParts";
import { useDiscordWait } from "./useDiscordWait";

export interface ServerInside {
  name: string;
  icon: string | null;
  channels: { id: string; name: string; missing: string[] }[];
  roles: { id: string; name: string }[];
  raffleChannelId: string | null;
  winnersChannelId: string | null;
  raidChannelId: string | null;
  managerRoleIds: string[];
  canMakeChannels: boolean;
  /** The team ran raffles here before it came to the setup. */
  hasRaffles: boolean;
  allowUrl: string;
  error?: string;
}

export interface ChannelChoice {
  raffles: string;
  /** Null when winners are announced in the raffle channel. */
  winners: string | null;
}

/** Step 3: where raffles and winners go. */
export function ChannelStep({
  api,
  inside,
  refresh,
  onWatch,
  onSkip,
  onDone,
}: {
  api: string;
  inside: ServerInside | undefined;
  refresh: KeyedMutator<ServerInside>;
  /** Look at the server again every few seconds. */
  onWatch: (on: boolean) => void;
  onSkip: () => void;
  onDone: (choice: ChannelChoice) => void;
}) {
  const [way, setWay] = useState<"mine" | "make" | null>(null);
  const [raffles, setRaffles] = useState<string | null>(null);
  const [winners, setWinners] = useState<string | null>(null);
  const [raids, setRaids] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const wait = useDiscordWait(
    Boolean(inside?.canMakeChannels),
    () => void make(),
  );
  useEffect(() => onWatch(wait.waiting), [wait.waiting, onWatch]);

  const head = (
    <StepHead
      step={3}
      title="Where do raffles go?"
      about="New raffles start with this filled in. You can still pick another channel each time."
    />
  );
  if (!inside)
    return (
      <>
        {head}
        <div className="mt-8 max-w-xl">
          <Loading label="Looking at your channels" rows={3} />
        </div>
      </>
    );
  if (inside.error)
    return (
      <>
        {head}
        <div className="mt-8 max-w-xl">
          <Empty
            action={
              <span className="flex flex-wrap gap-3">
                <button
                  type="button"
                  className="kos-btn min-h-11"
                  onClick={() => void refresh()}
                >
                  Try again
                </button>
                <button
                  type="button"
                  className="kos-btn min-h-11"
                  onClick={onSkip}
                >
                  Do this later
                </button>
              </span>
            }
          >
            {inside.error}
          </Empty>
        </div>
      </>
    );

  const server = inside;
  const chosenWay = way ?? (server.raffleChannelId ? "mine" : "make");
  const raffleId = raffles ?? server.raffleChannelId ?? "";
  const winnersId = winners ?? server.winnersChannelId ?? "";
  const raidId = raids ?? server.raidChannelId ?? "";
  const nameOf = (id: string) =>
    server.channels.find((channel) => channel.id === id)?.name ?? "";
  const blocked =
    chosenWay === "make"
      ? []
      : server.channels.filter(
          (channel) =>
            channel.missing.length > 0 &&
            (channel.id === raffleId || channel.id === winnersId),
        );

  async function save(
    raffleChannelId: string,
    winnersChannelId: string,
    names: ChannelChoice,
  ) {
    const { ok, body } = await send(api, "PATCH", {
      raffleChannelId,
      winnersChannelId,
      raidChannelId: raidId,
    });
    setBusy(false);
    if (ok) onDone(names);
    else setError(body.error ?? NO_LUCK);
  }

  async function make() {
    setBusy(true);
    setError(null);
    const { ok, body } = await send(api, "POST");
    if (!ok) {
      setBusy(false);
      setError(
        body.error === "cannot_make_channels"
          ? "Mazli may not make channels in this server yet."
          : (body.error ?? NO_LUCK),
      );
      return;
    }
    await save(body.raffleChannelId, body.winnersChannelId, {
      raffles: "raffles",
      winners: "winners",
    });
    void refresh();
  }

  function submit() {
    setError(null);
    if (chosenWay === "make") {
      if (server.canMakeChannels) void make();
      else wait.open(server.allowUrl);
      return;
    }
    if (!raffleId) return setError("Pick a channel for raffles.");
    setBusy(true);
    void save(raffleId, winnersId, {
      raffles: nameOf(raffleId),
      winners: winnersId ? nameOf(winnersId) : null,
    });
  }

  const meta = {
    channels: server.channels,
    roles: server.roles,
    hasBotToken: true,
  };
  return (
    <>
      {head}
      <form
        className="mt-8 max-w-xl space-y-6"
        onSubmit={(event) => {
          event.preventDefault();
          submit();
        }}
      >
        <Segmented
          value={chosenWay}
          onChange={(next) => {
            setWay(next);
            setError(null);
            wait.stop();
          }}
          options={[
            { key: "mine", label: "Use my channels" },
            { key: "make", label: "Make them for me" },
          ]}
        />

        <div>
          <Reveal open={chosenWay === "mine"} className="-mx-1">
            <div className="grid gap-5 px-1 pb-1 sm:grid-cols-2">
              <ChannelField
                label="Raffles"
                empty="Pick a channel"
                meta={meta}
                value={raffleId}
                onChange={setRaffles}
              />
              <ChannelField
                label="Winners"
                empty="Same as raffles"
                meta={meta}
                value={winnersId}
                onChange={setWinners}
              />
              {server.raidChannelId ? (
                <ChannelField
                  label="Raids"
                  empty="Pick each time"
                  meta={meta}
                  value={raidId}
                  onChange={setRaids}
                />
              ) : null}
            </div>
          </Reveal>
          <Reveal open={chosenWay === "make"}>
            <div className="border-y border-kos-border py-4">
              <p className="text-[17px] font-semibold tracking-[-0.01em]">
                #raffles and #winners
              </p>
              <p className="mt-1 text-[15px] leading-relaxed text-kos-muted">
                Everyone can read them, and only Mazli can post. You can rename
                or move them in Discord afterwards.
              </p>
            </div>
          </Reveal>
        </div>

        {blocked.length > 0 ? (
          <div role="status" className="border-l-2 border-kos-hot pl-4">
            <p className="font-semibold">
              Mazli can’t post in{" "}
              {blocked.map((channel) => `#${channel.name}`).join(" and ")} yet
            </p>
            <p className="mt-1 text-[15px] leading-relaxed text-kos-muted">
              In Discord, open the channel’s settings, then Permissions. Add the
              Mazli bot and allow{" "}
              {[...new Set(blocked.flatMap((channel) => channel.missing))].join(
                ", ",
              )}
              .
            </p>
            <button
              type="button"
              className="kos-focus mt-1 min-h-11 text-[15px] font-medium underline underline-offset-4"
              onClick={() => void refresh()}
            >
              Check again
            </button>
          </div>
        ) : null}

        {error ? (
          <p role="alert" className="text-[15px] text-kos-bad">
            {error}
          </p>
        ) : null}

        <WorkButton
          type="submit"
          data-magnetic
          busy={busy || wait.waiting}
          busyLabel={wait.waiting ? "Waiting for Discord…" : "Saving…"}
          disabled={chosenWay === "mine" && !raffleId}
          className="kos-btn-primary min-h-14 px-7 text-lg max-sm:w-full"
        >
          {chosenWay === "make"
            ? "Make them"
            : blocked.length > 0
              ? "Next anyway"
              : "Next"}
        </WorkButton>
        {chosenWay === "make" && !server.canMakeChannels && !wait.waiting ? (
          <p className="text-sm text-kos-muted">
            Discord opens first, so you can allow Mazli to make channels.
          </p>
        ) : null}
        {wait.slow ? (
          <DiscordHelp url={server.allowUrl}>
            Nothing yet. In Discord, leave Manage Channels ticked and press
            Authorize.
          </DiscordHelp>
        ) : null}
      </form>
    </>
  );
}
