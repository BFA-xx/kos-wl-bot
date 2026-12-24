"use client";

import type { WalletChain } from "@prisma/client";
import Link from "next/link";
import { useEffect, useRef, useState, type PointerEvent } from "react";
import { burst } from "@/components/live/burst";
import { MazliLogo } from "@/components/MazliLogo";
import { IconShare } from "@/components/icons";
import {
  winnerText,
  type MemberRaffle,
  type MemberWin,
} from "@/lib/member-raffles";
import {
  inferRaffleKind,
  publicRafflePath,
  raffleSlugPart,
} from "@/lib/raffle-share";
import { walletChainLabel } from "@/lib/wallet-validation";
import { drawWinnerImage } from "@/lib/winner-image";
import { RaffleArt } from "./RaffleArt";
import { ActionBar, BackLink } from "./RaffleChrome";
import { WorkButton } from "@/components/live/WorkButton";

function spotName(title: string): string {
  const kind = inferRaffleKind(title);
  if (kind === "GTD") return "Guaranteed spot";
  if (kind === "FCFS") return "FCFS spot";
  return "Whitelist spot";
}

/** "an Ethereum wallet", or "a wallet" when many chains would do. */
function walletWanted(chains: string[]): string {
  if (chains.length > 2) return "a wallet";
  const names = chains
    .map((chain) => walletChainLabel(chain as WalletChain))
    .join(" or ");
  return `${/^[AEIOU]/u.test(names) ? "an" : "a"} ${names} wallet`;
}

export function WinnerCard({
  raffle,
  win,
}: {
  raffle: MemberRaffle;
  win: MemberWin;
}) {
  const card = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const timer = window.setTimeout(() => burst(card.current), 350);
    return () => window.clearTimeout(timer);
  }, []);
  /** The card leans towards the pointer, like something held. */
  function lean(event: PointerEvent<HTMLDivElement>) {
    if (!card.current || event.pointerType !== "mouse") return;
    const box = event.currentTarget.getBoundingClientRect();
    const x = (event.clientX - box.left) / box.width - 0.5;
    const y = (event.clientY - box.top) / box.height - 0.5;
    card.current.style.transform = `perspective(900px) rotateX(${(-y * 14).toFixed(2)}deg) rotateY(${(x * 18).toFixed(2)}deg)`;
  }
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const spot = spotName(raffle.title);
  const place = winnerText(win, raffle.spots);
  const publicHref = raffle.org
    ? publicRafflePath({
        raffleId: raffle.id,
        organizationSlug: raffle.org.slug,
        projectName: raffle.projectName,
      })
    : null;

  async function share() {
    setBusy(true);
    setFailed(false);
    setMessage(null);
    try {
      const image = await drawWinnerImage({
        projectName: raffle.projectName,
        spot,
        place,
        bannerUrl: raffle.bannerUrl,
      });
      if (!image) throw new Error("no image");
      const name = `mazli-${raffleSlugPart(raffle.projectName, "raffle")}.png`;
      const file = new File([image], name, { type: "image/png" });
      setBusy(false);
      if (navigator.canShare?.({ files: [file] })) {
        await navigator.share({
          files: [file],
          text: `I won a spot in ${raffle.projectName} on Mazli`,
        });
      } else {
        const url = URL.createObjectURL(image);
        const link = document.createElement("a");
        link.href = url;
        link.download = name;
        link.click();
        window.setTimeout(() => URL.revokeObjectURL(url), 10_000);
        setMessage("Card saved to your downloads.");
      }
    } catch (err) {
      // Closing the share sheet is not a failure.
      if (!(err instanceof DOMException && err.name === "AbortError")) {
        setFailed(true);
        setMessage("Couldn’t make the card. Try again.");
      }
    }
    setBusy(false);
  }

  return (
    <article className="mx-auto max-w-[440px] pt-4 md:pt-0">
      <BackLink />
      <h1 className="mt-3 text-[68px] font-semibold leading-[0.95] tracking-[-0.055em]">
        You’re in.
      </h1>
      <p className="mt-2.5 text-[17px] text-kos-muted">{place}</p>

      <div
        onPointerMove={lean}
        onPointerLeave={() => {
          if (card.current) card.current.style.transform = "";
        }}
        className="mt-6"
      >
        <div
          ref={card}
          className="kos-cut kos-stamp bg-kos-primary text-kos-on transition-transform duration-200 ease-out [--cut:30px]"
        >
          <RaffleArt
            lively
            src={raffle.bannerUrl}
            name={raffle.projectName}
            className="h-[286px] w-full text-kos-fg"
          />
          <div className="flex items-end justify-between gap-3 pb-5 pl-9 pr-5 pt-4">
            <div className="min-w-0">
              <div className="break-words text-[26px] font-semibold leading-[1.1] tracking-[-0.03em]">
                {raffle.projectName}
              </div>
              <div className="mt-1 text-[15px]">{spot}</div>
            </div>
            <MazliLogo plain className="h-[17px]" />
          </div>
        </div>
      </div>

      {win.needsWallet ? (
        <WalletLine
          title="Add a wallet"
          meta={`The team needs ${walletWanted(win.chains)} to give you your spot.`}
          action="Add wallet"
          primary
        />
      ) : win.wallet ? (
        <WalletLine
          title="Wallet saved"
          meta={`${walletChainLabel(win.wallet.chain as WalletChain)}, ${win.wallet.address}`}
          action="Change"
        />
      ) : null}

      {publicHref ? (
        <Link
          href={publicHref}
          className="kos-focus mt-3 inline-flex min-h-11 items-center text-[15px] font-medium text-kos-muted underline-offset-4 hover:text-kos-fg hover:underline"
        >
          See all results
        </Link>
      ) : null}

      <ActionBar message={message}>
        <WorkButton
          data-magnetic={win.needsWallet ? undefined : ""}
          busy={busy}
          failed={failed}
          busyLabel="Making your card…"
          onClick={share}
          className={`${win.needsWallet ? "kos-btn" : "kos-btn-primary"} min-h-[54px] flex-1 text-[17px]`}
        >
          <IconShare width={20} height={20} strokeWidth={2} />
          Share your card
        </WorkButton>
      </ActionBar>
    </article>
  );
}

function WalletLine({
  title,
  meta,
  action,
  primary = false,
}: {
  title: string;
  meta: string;
  action: string;
  primary?: boolean;
}) {
  return (
    <div className="mt-5 flex items-center gap-3">
      <div className="min-w-0 flex-1">
        <div className="font-semibold">{title}</div>
        <div className="break-words text-sm text-kos-muted">{meta}</div>
      </div>
      <Link
        href="/me/wallets"
        className={`${primary ? "kos-btn-primary" : "kos-btn"} shrink-0`}
      >
        {action}
      </Link>
    </div>
  );
}
