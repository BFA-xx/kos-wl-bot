"use client";

import { useEffect, useRef, useState } from "react";
import { Segmented } from "@/components/Segmented";
import { burst } from "@/components/live/burst";
import { HoldButton } from "@/components/live/HoldButton";
import { useArtColour } from "@/components/live/LiveColour";
import { Rolling } from "@/components/live/Rolling";
import { Toggle } from "@/components/live/Toggle";
import { WorkButton } from "@/components/live/WorkButton";
import { EntryTicket } from "@/components/member/EntryTicket";
import { RaffleArt } from "@/components/member/RaffleArt";
import { fillStyle } from "@/components/member/RaffleChrome";
import { Step } from "@/components/member/RaffleSteps";
import { drawNumbers, randomBelow } from "@/lib/example-draw";
import { artChip } from "@/lib/live-colour";

type Stage = "set" | "enter" | "draw";
type Rule = "follow" | "role" | "wallet";

const RULES: {
  key: Rule;
  rule: string;
  hint: string;
  step: string;
  action: string;
  working: string;
}[] = [
  {
    key: "follow",
    rule: "Follow on X",
    hint: "Any account you choose",
    step: "Follow the project on X",
    action: "Follow",
    working: "Checking…",
  },
  {
    key: "role",
    rule: "Have a Discord role",
    hint: "You choose which ones count",
    step: "Have the Collector role",
    action: "Check",
    working: "Checking…",
  },
  {
    key: "wallet",
    rule: "Save a wallet",
    hint: "So winners never keep you waiting",
    step: "Save a wallet",
    action: "Add",
    working: "Saving…",
  },
];

/** Made-up entries in the example, before the visitor's own. */
const OTHERS = 240;
const MOST_SPOTS = 9;
const pause = (ms: number) =>
  new Promise<void>((resolve) => window.setTimeout(resolve, ms));

/** An example raffle that works from start to finish, all in the page. */
export function TryRaffle({
  name,
  onName,
}: {
  name: string;
  onName: (name: string) => void;
}) {
  const [stage, setStage] = useState<Stage>("set");
  const [spots, setSpots] = useState(3);
  const [asked, setAsked] = useState<Record<Rule, boolean>>({
    follow: true,
    role: true,
    wallet: false,
  });
  const [done, setDone] = useState<Partial<Record<Rule, boolean>>>({});
  const [busy, setBusy] = useState<Rule | "enter" | "draw" | null>(null);
  const [entered, setEntered] = useState(false);
  const [fresh, setFresh] = useState(false);
  const [drawn, setDrawn] = useState<number[]>([]);
  const [settled, setSettled] = useState(false);
  const alive = useRef(true);
  const winners = useRef<HTMLUListElement>(null);
  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
    };
  }, []);

  const shown = name.trim() || "Untitled";
  const steps = RULES.filter((rule) => asked[rule.key]);
  const left = steps.filter((rule) => !done[rule.key]).length;
  const entries = OTHERS + (entered ? 1 : 0);
  const mine = OTHERS + 1;
  const won = settled && entered && drawn.includes(mine);

  function clearDraw() {
    setDrawn([]);
    setSettled(false);
  }
  async function doStep(rule: Rule) {
    setBusy(rule);
    await pause(900);
    if (!alive.current) return;
    setDone((value) => ({ ...value, [rule]: true }));
    setBusy(null);
  }
  async function enter() {
    setBusy("enter");
    await pause(1100);
    if (!alive.current) return;
    setEntered(true);
    setFresh(true);
    clearDraw();
    setBusy(null);
  }
  async function draw() {
    setBusy("draw");
    setSettled(false);
    const result = drawNumbers(entries, spots);
    if (!matchMedia("(prefers-reduced-motion: reduce)").matches)
      for (let turn = 0; turn < 9; turn++) {
        setDrawn(result.map(() => 1 + randomBelow(entries)));
        await pause(130);
        if (!alive.current) return;
      }
    setDrawn(result);
    await pause(650);
    if (!alive.current) return;
    setSettled(true);
    setBusy(null);
    if (entered && result.includes(mine)) burst(winners.current);
  }

  const colour = useArtColour(null, shown);
  const chip = colour ? artChip(colour) : null;

  return (
    <div className="mt-10 grid gap-x-16 gap-y-8 md:mt-14 md:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)] md:items-start">
      <div className="min-w-0 md:order-2">
        <Segmented
          value={stage}
          onChange={(next) => {
            setStage(next);
            setFresh(false);
          }}
          options={[
            { key: "set", label: "Set it up" },
            { key: "enter", label: "Enter" },
            { key: "draw", label: "Draw" },
          ]}
        />
        <div key={stage} className="kos-fade mt-6 md:min-h-[440px]">
          {stage === "set" ? (
            <>
              <label className="block">
                <span className="mb-1.5 block text-[15px] font-semibold">
                  Name it
                </span>
                <input
                  value={name}
                  maxLength={28}
                  spellCheck={false}
                  autoComplete="off"
                  onChange={(event) => onName(event.target.value)}
                  className="kos-input h-14 !text-xl font-semibold tracking-[-0.02em]"
                />
              </label>
              <div className="mt-4 flex min-h-16 items-center justify-between gap-4 border-t border-kos-border">
                <span id="example-spots" className="font-semibold">
                  Spots
                </span>
                <span
                  role="group"
                  aria-labelledby="example-spots"
                  className="flex items-center gap-1"
                >
                  <button
                    type="button"
                    aria-label="One spot fewer"
                    disabled={spots === 1}
                    onClick={() => {
                      setSpots(spots - 1);
                      clearDraw();
                    }}
                    className="kos-btn kos-focus h-11 w-11 px-0 text-xl"
                  >
                    −
                  </button>
                  <span
                    aria-live="polite"
                    className="w-12 text-center text-2xl font-semibold tabular-nums"
                  >
                    <Rolling value={spots} />
                  </span>
                  <button
                    type="button"
                    aria-label="One spot more"
                    disabled={spots === MOST_SPOTS}
                    onClick={() => {
                      setSpots(spots + 1);
                      clearDraw();
                    }}
                    className="kos-btn kos-focus h-11 w-11 px-0 text-xl"
                  >
                    +
                  </button>
                </span>
              </div>
              {RULES.map((rule) => (
                <label
                  key={rule.key}
                  className="flex min-h-16 cursor-pointer items-center justify-between gap-4 border-t border-kos-border py-2.5"
                >
                  <span className="min-w-0">
                    <span className="block font-semibold leading-snug">
                      {rule.rule}
                    </span>
                    <span className="block text-[15px] text-kos-muted">
                      {rule.hint}
                    </span>
                  </span>
                  <Toggle
                    checked={asked[rule.key]}
                    onChange={(on) =>
                      setAsked((value) => ({ ...value, [rule.key]: on }))
                    }
                  />
                </label>
              ))}
              <button
                type="button"
                data-magnetic
                onClick={() => setStage("enter")}
                className="kos-btn-primary kos-focus mt-5 min-h-[54px] w-full text-[17px]"
              >
                Open the raffle
              </button>
            </>
          ) : stage === "enter" ? (
            entered ? (
              <>
                <EntryTicket
                  src={null}
                  name={shown}
                  detail={`You’re entry ${mine}.`}
                  fresh={fresh}
                />
                <button
                  type="button"
                  data-magnetic
                  onClick={() => setStage("draw")}
                  className="kos-btn-primary kos-focus min-h-[54px] w-full text-[17px]"
                >
                  Go to the draw
                </button>
              </>
            ) : (
              <>
                {steps.length > 0 ? (
                  <ul className="border-b border-kos-border">
                    {steps.map((rule) => (
                      <Step
                        key={rule.key}
                        done={Boolean(done[rule.key])}
                        label={rule.step}
                        meta={done[rule.key] ? "Done" : undefined}
                      >
                        {done[rule.key] ? null : (
                          <WorkButton
                            busy={busy === rule.key}
                            failed={false}
                            busyLabel={rule.working}
                            disabled={busy !== null}
                            onClick={() => void doStep(rule.key)}
                            className="kos-btn kos-focus min-h-11 min-w-[112px]"
                          >
                            {rule.action}
                          </WorkButton>
                        )}
                      </Step>
                    ))}
                  </ul>
                ) : (
                  <p className="border-b border-kos-border pb-5 text-lg text-kos-muted">
                    No steps on this one. Anyone can enter.
                  </p>
                )}
                <WorkButton
                  data-magnetic
                  busy={busy === "enter"}
                  failed={false}
                  busyLabel="Entering…"
                  disabled={busy !== null || left > 0}
                  onClick={() => void enter()}
                  className={`${left > 0 ? "kos-btn-filling" : "kos-btn-primary"} kos-focus mt-5 min-h-[54px] w-full text-[17px]`}
                  style={fillStyle(steps.length - left, steps.length)}
                >
                  {left > 0
                    ? `${left} ${left === 1 ? "step" : "steps"} left`
                    : "Enter raffle"}
                </WorkButton>
              </>
            )
          ) : (
            <>
              <p className="flex items-baseline gap-3">
                <span className="text-7xl font-semibold leading-none tracking-[-0.055em] tabular-nums">
                  <Rolling value={entries} />
                </span>
                <span className="text-lg text-kos-muted">
                  {entered ? "entries, one of them yours" : "made-up entries"}
                </span>
              </p>
              {drawn.length > 0 ? (
                <ul
                  ref={winners}
                  aria-hidden={!settled}
                  className="mt-7 grid grid-cols-3 gap-2"
                >
                  {drawn.map((number, place) => {
                    const yours = settled && entered && number === mine;
                    return (
                      <li
                        key={place}
                        className={`kos-cut flex h-[86px] flex-col justify-center px-4 transition-colors duration-300 [--cut:12px] ${
                          yours ? "bg-kos-primary text-kos-on" : "bg-kos-card"
                        }`}
                      >
                        <span className="text-3xl font-semibold leading-none tracking-[-0.04em] tabular-nums">
                          <Rolling value={number} />
                        </span>
                        {yours ? (
                          <span className="mt-1 text-[15px] font-semibold leading-none">
                            You
                          </span>
                        ) : null}
                      </li>
                    );
                  })}
                </ul>
              ) : (
                <p className="mt-7 max-w-[40ch] text-lg leading-snug text-kos-muted">
                  {entered
                    ? "Hold the button to end the raffle. Every entry has the same chance."
                    : "You haven’t entered yet, so you can only watch this one."}
                </p>
              )}
              <p role="status" className="mt-4 min-h-7 text-lg font-medium">
                {settled
                  ? won
                    ? "You won a spot."
                    : entered
                      ? "Not you this time."
                      : `${drawn.length} ${drawn.length === 1 ? "winner" : "winners"} drawn.`
                  : ""}
              </p>
              <HoldButton
                busy={busy === "draw"}
                busyLabel="Drawing…"
                onConfirm={() => void draw()}
                className="mt-3 min-h-[54px] w-full !text-[17px]"
              >
                {settled
                  ? "Hold to draw again"
                  : `Hold to draw ${spots} ${spots === 1 ? "winner" : "winners"}`}
              </HoldButton>
            </>
          )}
        </div>
      </div>

      <div className="relative min-w-0 max-md:order-first md:sticky md:top-28">
        <RaffleArt
          lively
          src={null}
          name={shown}
          className="kos-cut h-56 w-full [--cut:32px] sm:h-80 md:h-[min(560px,calc(100dvh-10rem))] md:[--cut:56px]"
        />
        <div
          className="absolute bottom-0 right-0 max-w-[85%] px-5 py-3.5 text-right"
          style={{ background: chip?.fill, color: chip?.ink }}
        >
          <p className="break-words text-xl font-semibold leading-tight tracking-[-0.03em] sm:text-2xl">
            {shown}
          </p>
          <p className="mt-0.5 text-[15px]">
            {spots} {spots === 1 ? "spot" : "spots"},{" "}
            {steps.length === 0
              ? "open to all"
              : `${steps.length} ${steps.length === 1 ? "step" : "steps"} to enter`}
          </p>
        </div>
        <p className="absolute left-0 top-0 bg-kos-bg px-3 py-1.5 text-sm font-medium text-kos-fg">
          Example
        </p>
      </div>
    </div>
  );
}
