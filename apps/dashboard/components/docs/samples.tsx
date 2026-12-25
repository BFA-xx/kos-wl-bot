import type { ReactNode } from "react";
import { DrawnArt } from "@/components/live/DrawnArt";
import { MazliMark } from "@/components/MazliLogo";

/*
 * What members see in each app, laid out like apps/bot/src/embeds/rafflePost.ts
 * and telegramPost.ts. Both apps keep their own colours in every theme, so the
 * colours here are fixed. The project is made up.
 */

const PROJECT = "Low Orbit";
const STEPS = ["Follow @loworbit", "Like the launch post"];

function Sample({ label, children }: { label: string; children: ReactNode }) {
  return (
    <figure className="min-w-0">
      {children}
      <figcaption className="mt-3 text-[15px] text-kos-muted">
        {label}
      </figcaption>
    </figure>
  );
}

function Avatar({ round = false }: { round?: boolean }) {
  return (
    <span
      aria-hidden
      className={`flex h-10 w-10 shrink-0 items-center justify-center bg-black text-white [--kos-primary:255_216_74] ${
        round ? "rounded-full" : "rounded-[12px]"
      }`}
    >
      <MazliMark lit className="h-4" />
    </span>
  );
}

/** Looks like a button without being one: nothing here can be pressed. */
function Pressable({
  children,
  className = "",
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <span
      className={`inline-flex items-center justify-center rounded-lg px-4 py-2 text-sm font-medium ${className}`}
    >
      {children}
    </span>
  );
}

export function DiscordSample() {
  return (
    <Sample label="An example raffle in Discord">
      <div className="flex gap-3 rounded-2xl bg-[#313338] p-3 text-[15px] leading-snug text-[#dbdee1] sm:gap-4 sm:p-5">
        <span className="hidden sm:block">
          <Avatar round />
        </span>
        <div className="min-w-0 flex-1">
          <p className="flex items-center gap-2">
            <span className="font-semibold text-white">Mazli</span>
            <span className="rounded bg-[#5865f2] px-1 text-[11px] font-semibold leading-4 text-white">
              APP
            </span>
          </p>
          <div className="mt-2 max-w-[580px] overflow-hidden rounded-lg border-l-4 border-[#57f287] bg-[#2b2d31] p-4">
            <div className="h-32 overflow-hidden rounded-md sm:h-48">
              <DrawnArt name={PROJECT} initials={false} />
            </div>
            <p className="mt-4 text-2xl font-bold text-white">{PROJECT}</p>
            <p className="mt-1 text-xs text-[#949ba4]">
              GTD whitelist · Hosted by sera
            </p>
            <dl className="mt-3 space-y-0.5 border-t border-white/10 pt-3">
              {[
                ["Spots", "10"],
                ["Ends", "in 21 hours"],
                ["Open to", "Everyone"],
              ].map(([name, value]) => (
                <div key={name} className="flex gap-2">
                  <dt className="font-semibold text-white">{name}</dt>
                  <dd>{value}</dd>
                </div>
              ))}
            </dl>
            <div className="mt-3 border-t border-white/10 pt-3">
              <p className="font-semibold text-white">How to enter</p>
              <p className="text-xs text-[#949ba4]">
                Open each step, do it, then press Verify.
              </p>
              <ol className="mt-2 space-y-2">
                {STEPS.map((step, index) => (
                  <li
                    key={step}
                    className="flex items-center justify-between gap-3"
                  >
                    <span className="min-w-0">
                      {index + 1}.{" "}
                      <span className="text-[#00a8fc]">{step}</span>
                    </span>
                    <Pressable className="bg-[#4e5058] text-white">
                      Verify
                    </Pressable>
                  </li>
                ))}
              </ol>
            </div>
            <div className="mt-3 flex flex-wrap gap-2 border-t border-white/10 pt-3">
              <Pressable className="bg-[#248046] text-white">
                Enter raffle
              </Pressable>
              <Pressable className="bg-[#4e5058] text-white">
                View raffle
              </Pressable>
            </div>
          </div>
        </div>
      </div>
    </Sample>
  );
}

export function TelegramSample() {
  return (
    <Sample label="The same raffle in a private chat with the bot">
      <div className="rounded-2xl bg-[#0e1621] p-3 text-[15px] leading-snug text-[#f5f5f5] sm:p-5">
        <div className="flex items-end gap-3">
          <span className="hidden sm:block">
            <Avatar round />
          </span>
          <div className="min-w-0 max-w-[560px] flex-1">
            <div className="space-y-3 rounded-2xl rounded-bl-md bg-[#182533] p-4">
              <p>
                <b>{PROJECT}</b>
                <br />
                GTD whitelist · Orbit Club
              </p>
              <p>
                <b>Spots:</b> 10
                <br />
                <b>Ends:</b> 21 hours left
              </p>
              <p>
                <b>How to enter</b>
                <br />
                Open each step, do it, then tap Verify. You’re in once they’re
                all done.
              </p>
              <p>
                ✓ {STEPS[0]}
                <br />
                2. <span className="text-[#6ab3f3]">{STEPS[1]}</span>
              </p>
            </div>
            <div className="mt-1.5 grid grid-cols-2 gap-1.5">
              <Pressable className="bg-[#2b5278]/80">2. {STEPS[1]}</Pressable>
              <Pressable className="bg-[#2b5278]/80">Verify</Pressable>
              <Pressable className="bg-[#2b5278]/80">All raffles</Pressable>
              <Pressable className="bg-[#2b5278]/80">Open on the web</Pressable>
            </div>
          </div>
        </div>
      </div>
    </Sample>
  );
}
