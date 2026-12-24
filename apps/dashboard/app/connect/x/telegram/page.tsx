import { MazliLogo } from "@/components/MazliLogo";
import { LiveColour } from "@/components/live/LiveColour";
import { RaffleArt } from "@/components/member/RaffleArt";
import { telegramConfig } from "@/lib/telegram";

export const dynamic = "force-dynamic";

const MESSAGES: Record<string, { title: string; body: string; ok?: boolean }> = {
  linked: {
    title: "X account connected",
    body: "Go back to Telegram and tap “Check follow” to finish.",
    ok: true,
  },
  not_configured: {
    title: "Connecting X isn’t set up yet",
    body: "Ask the Mazli team to finish the bot’s X setup.",
  },
  invalid_link: { title: "That link is incomplete", body: "Open the link from Telegram again." },
  expired_link: {
    title: "That link has expired",
    body: "Links last 10 minutes and work once. Tap “Connect X” in Telegram for a fresh one.",
  },
  invalid_state: {
    title: "The sign-in didn’t finish",
    body: "Start again from Telegram. If your browser blocks cookies, try the default browser.",
  },
  token_exchange_failed: { title: "X turned down the sign-in", body: "Try again from Telegram." },
  profile_fetch_failed: { title: "Couldn’t read your X profile", body: "Try again from Telegram." },
  already_linked_elsewhere: {
    title: "That X account is already in use",
    body: "It’s connected to a different Mazli member. Use your own X account, or ask the team.",
  },
};

/** Where the X OAuth round-trip lands a Telegram member. */
export default function TelegramXConnectPage({
  searchParams,
}: {
  searchParams: { x?: string };
}) {
  const state = MESSAGES[searchParams.x ?? ""] ?? {
    title: "Connect X from Telegram",
    body: "Open the Mazli bot and tap “Connect X” to start.",
  };
  const { botUsername } = telegramConfig();

  return (
    <main className="mx-auto grid min-h-dvh max-w-[1360px] gap-x-14 px-4 pb-10 sm:px-6 lg:grid-cols-[1fr_1.05fr] lg:px-8 lg:pb-8">
      <LiveColour name={state.title} />
      <div className="order-2 flex min-w-0 flex-col lg:order-1">
        <div className="hidden h-24 items-center lg:flex">
          <MazliLogo className="h-6" />
        </div>
        <div className="flex flex-1 flex-col pt-8 lg:justify-center lg:pb-24 lg:pt-0">
          <h1 className="max-w-[14ch] text-5xl font-semibold leading-[0.98] tracking-[-0.05em] sm:text-6xl">
            {state.title}
          </h1>
          <p className="mt-5 max-w-[42ch] text-lg leading-snug text-kos-muted">
            {state.body}
          </p>
          {botUsername ? (
            <a
              data-magnetic
              className="kos-btn-primary kos-focus mt-8 min-h-12 self-start px-6 text-base"
              href={`https://t.me/${botUsername}`}
            >
              Back to Telegram
            </a>
          ) : null}
        </div>
      </div>
      <div className="order-1 -mx-4 h-[34dvh] sm:-mx-6 lg:order-2 lg:mx-0 lg:h-auto lg:py-8">
        <RaffleArt
          src={null}
          name={state.title}
          lively
          className={`h-full w-full lg:kos-cut lg:[--cut:64px] ${state.ok ? "" : "opacity-50 grayscale"}`}
        />
      </div>
      <div className="absolute left-4 top-5 lg:hidden">
        <MazliLogo className="h-6" />
      </div>
    </main>
  );
}
