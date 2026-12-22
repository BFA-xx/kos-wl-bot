"use client";

import Link from "next/link";
import { useState, type CSSProperties } from "react";
import useSWR from "swr";
import { Crest } from "@/components/Face";
import { RewardTicket } from "@/components/RewardTicket";
import { Bone } from "@/components/live/Handoff";
import { HoldButton } from "@/components/live/HoldButton";
import { MoreList } from "@/components/live/MoreList";
import { useNow } from "@/components/member/useMemberRaffles";
import {
  Empty,
  PageTitle,
  Said,
  SectionTitle,
  Segmented,
  StatusBadge,
} from "@/components/ui";
import { ago, plural } from "@/lib/format";

const fetcher = (url: string) => fetch(url).then((r) => r.json());

interface Org {
  slug: string;
  name: string;
  logoUrl: string | null;
}
interface Reward {
  id: string;
  title: string;
  description: string | null;
  cost: number;
  stock: number | null;
  balance: number;
  org: Org;
}
interface Redemption {
  id: string;
  rewardTitle: string;
  org: Org;
  cost: number;
  status: string;
  createdAt: string;
  fulfilledAt: string | null;
}
interface RewardsData {
  rewards: Reward[];
  redemptions: Redemption[];
  error?: string;
}

const inStock = (reward: Reward) => reward.stock === null || reward.stock > 0;
const canClaim = (reward: Reward) =>
  inStock(reward) && reward.balance >= reward.cost;

const CLAIM_WORDS: Record<string, string> = {
  PENDING: "On its way",
  FULFILLED: "Sent",
  CANCELLED: "Points returned",
};

export default function MeRewardsPage() {
  const { data, mutate } = useSWR<RewardsData>("/api/me/rewards", fetcher, {
    refreshInterval: 15000,
  });
  const now = useNow(60_000);
  const [view, setView] = useState<"all" | "now">("all");
  const [busy, setBusy] = useState<string | null>(null);
  const [said, setSaid] = useState<
    Record<string, { text: string; bad: boolean }>
  >({});

  async function claim(id: string) {
    setBusy(id);
    const res = await fetch(`/api/me/rewards/${id}/redeem`, { method: "POST" });
    const body = await res.json().catch(() => ({}));
    setBusy(null);
    setSaid((all) => ({
      ...all,
      [id]: res.ok
        ? { text: "It’s yours. The team will send it to you.", bad: false }
        : { text: body.error || "That didn’t work. Try again.", bad: true },
    }));
    if (res.ok) await mutate();
  }

  const rewards = data?.rewards ?? [];
  const ready = rewards.filter(canClaim);
  const shown = view === "now" ? ready : rewards;

  return (
    <>
      <PageTitle
        title="Rewards"
        subtitle="Spend your points. Each community has its own store and its own points."
        action={
          <Link href="/me/points" className="kos-btn min-h-11">
            Earn more points
          </Link>
        }
      />
      {data?.error ? (
        <Empty>{data.error}</Empty>
      ) : (
        <>
          {rewards.length > 0 ? (
            <div className="mb-7">
              <Segmented
                value={view}
                onChange={setView}
                options={[
                  { key: "all", label: "All rewards" },
                  { key: "now", label: `You can get now (${ready.length})` },
                ]}
              />
            </div>
          ) : null}
          {!data ? (
            <div
              aria-hidden
              className="kos-outline grid grid-cols-2 gap-x-6 gap-y-8 lg:grid-cols-3 2xl:grid-cols-4"
            >
              {[0, 1, 2].map((tile) => (
                <div key={tile}>
                  <Bone className="kos-cut aspect-[5/4] w-full [--cut:22px]" />
                  <Bone className="mt-3.5 h-5 w-3/5" />
                  <Bone className="mt-2.5 h-11 w-full" />
                </div>
              ))}
            </div>
          ) : shown.length === 0 ? (
            <Empty
              action={
                view === "now" ? (
                  <Link href="/me/points" className="kos-btn">
                    Earn some points
                  </Link>
                ) : null
              }
            >
              {view === "now"
                ? "You don’t have enough points for one of these yet."
                : "No community has rewards in its store yet."}
            </Empty>
          ) : (
            <ul className="grid gap-x-6 gap-y-10 min-[460px]:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4">
              {shown.map((reward) => (
                <li key={reward.id} className="flex min-w-0 flex-col">
                  <RewardTicket
                    title={reward.title}
                    cost={reward.cost}
                    dim={!inStock(reward)}
                  />
                  <p className="mt-3 flex items-center gap-2 text-sm text-kos-muted">
                    <Crest
                      name={reward.org.name}
                      src={reward.org.logoUrl}
                      className="h-5 w-5 [--cut:4px]"
                    />
                    <span className="truncate">{reward.org.name}</span>
                  </p>
                  <h2 className="mt-1 break-words text-xl font-semibold leading-tight tracking-[-0.025em]">
                    {reward.title}
                  </h2>
                  {reward.description ? (
                    <p className="mt-1.5 line-clamp-3 text-[15px] text-kos-muted">
                      {reward.description}
                    </p>
                  ) : null}
                  <div className="mt-auto pt-4">
                    <Afford
                      reward={reward}
                      busy={busy === reward.id}
                      disabled={busy !== null}
                      onClaim={() => void claim(reward.id)}
                    />
                    {said[reward.id] ? (
                      <p className="mt-2">
                        <Said bad={said[reward.id]!.bad}>
                          {said[reward.id]!.text}
                        </Said>
                      </p>
                    ) : null}
                  </div>
                </li>
              ))}
            </ul>
          )}

          {data && data.redemptions.length > 0 ? (
            <section className="mt-14">
              <SectionTitle>What you’ve claimed</SectionTitle>
              <MoreList>
                {data.redemptions.map((claimed) => (
                  <li
                    key={claimed.id}
                    className="flex items-center gap-3.5 py-3"
                  >
                    <Crest
                      name={claimed.org.name}
                      src={claimed.org.logoUrl}
                    />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-semibold">
                        {claimed.rewardTitle}
                      </span>
                      <span className="block truncate text-sm text-kos-muted">
                        {claimed.org.name}, {plural(claimed.cost, "point")}
                        {now === null
                          ? ""
                          : `, ${ago(claimed.createdAt, now)}`}
                      </span>
                    </span>
                    <StatusBadge
                      status={claimed.status}
                      word={CLAIM_WORDS[claimed.status]}
                    />
                  </li>
                ))}
              </MoreList>
            </section>
          ) : null}
        </>
      )}
    </>
  );
}

/** Claim it, or see how far away it is. */
function Afford({
  reward,
  busy,
  disabled,
  onClaim,
}: {
  reward: Reward;
  busy: boolean;
  disabled: boolean;
  onClaim: () => void;
}) {
  const left = reward.stock === null ? "" : `, ${reward.stock} left`;
  if (!inStock(reward))
    return (
      <p className="flex min-h-11 items-center text-[15px] text-kos-muted">
        All gone
      </p>
    );
  if (canClaim(reward))
    return (
      <>
        <HoldButton
          className="min-h-12 w-full"
          busy={busy}
          busyLabel="Claiming…"
          disabled={disabled && !busy}
          onConfirm={onClaim}
        >
          Hold to claim
        </HoldButton>
        <p className="mt-2 text-sm text-kos-muted">
          You have {plural(reward.balance, "point")}
          {left}
        </p>
      </>
    );
  return (
    <>
      <span
        aria-hidden
        className="kos-share !h-2"
        style={
          {
            "--share": `${Math.max(0, (reward.balance / reward.cost) * 100)}%`,
          } as CSSProperties
        }
      >
        <span />
      </span>
      <p className="mt-2 text-sm">
        {plural(reward.cost - reward.balance, "more point")} to go
        <span className="text-kos-muted">{left}</span>
      </p>
    </>
  );
}
