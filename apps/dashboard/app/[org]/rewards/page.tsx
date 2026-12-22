"use client";

import useSWR from "swr";
import { RewardTicket } from "@/components/RewardTicket";
import { useParams } from "next/navigation";
import { useEffect, useState } from "react";
import { Face } from "@/components/Face";
import { IconPlus } from "@/components/icons";
import {
  Empty,
  Figures,
  PageTitle,
  Said,
  SectionTitle,
  StatusBadge,
} from "@/components/ui";
import { ago, plural } from "@/lib/format";
import { Bone, Loading } from "@/components/live/Handoff";
import { confirmHold } from "@/components/live/HoldDialog";
import { Reveal } from "@/components/live/Reveal";
import { Toggle } from "@/components/live/Toggle";
import { useMore } from "@/components/live/useMore";
import { WorkButton } from "@/components/live/WorkButton";
import { useNow } from "@/components/member/useMemberRaffles";
import { Field } from "@/components/team/BuilderFields";

const fetcher = (url: string) => fetch(url).then((r) => r.json());

interface Reward {
  id: string;
  title: string;
  description: string | null;
  cost: number;
  stock: number | null;
  active: boolean;
  redemptionCount: number;
}

interface Redemption {
  id: string;
  rewardTitle: string;
  userName: string;
  avatarUrl: string | null;
  cost: number;
  status: string;
  createdAt: string;
}

interface RewardsData {
  rewards: Reward[];
  redemptions: Redemption[];
  error?: string;
}

export default function RewardsPage() {
  const { org } = useParams<{ org: string }>();
  const { data, mutate } = useSWR<RewardsData>(`/api/${org}/rewards`, fetcher, {
    refreshInterval: 15000,
  });
  const [making, setMaking] = useState(false);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [cost, setCost] = useState(100);
  const [stock, setStock] = useState("");
  const [msg, setMsg] = useState("");
  const [failed, setFailed] = useState<boolean | undefined>();
  const [busy, setBusy] = useState(false);

  // An empty store opens with the form out.
  const empty = data?.rewards?.length === 0;
  useEffect(() => {
    if (empty) setMaking(true);
  }, [empty]);

  async function create(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setMsg("");
    const res = await fetch(`/api/${org}/rewards`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ title, description, cost, stock }),
    });
    const body = await res.json().catch(() => ({}));
    setFailed(!res.ok);
    setBusy(false);
    setMsg(
      res.ok
        ? `“${title.trim()}” is in the store.`
        : body.error || "Couldn’t create the reward.",
    );
    if (res.ok) {
      setTitle("");
      setDescription("");
      setCost(100);
      setStock("");
      mutate();
    }
  }

  async function toggle(r: Reward) {
    await fetch(`/api/${org}/rewards/${r.id}`, {
      method: "PATCH",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ active: !r.active }),
    });
    mutate();
  }

  async function close(claim: Redemption, status: "FULFILLED" | "CANCELLED") {
    if (
      status === "CANCELLED" &&
      !(await confirmHold({
        title: `Give ${claim.userName} their ${plural(claim.cost, "point")} back?`,
        body: `This cancels their claim on “${claim.rewardTitle}”.`,
        action: "refund",
        keep: "Keep the claim",
        danger: false,
      }))
    )
      return;
    await fetch(`/api/${org}/rewards/redemptions/${claim.id}`, {
      method: "PATCH",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ status }),
    });
    mutate();
  }

  const waiting = data?.redemptions?.filter((r) => r.status === "PENDING");
  const closed = data?.redemptions?.filter((r) => r.status !== "PENDING");

  return (
    <>
      <PageTitle
        title="Rewards"
        subtitle="What members can buy with the points they earn."
        action={
          data?.error ? null : (
            <button
              type="button"
              data-magnetic
              aria-expanded={making}
              onClick={() => setMaking(!making)}
              className={`kos-focus min-h-11 ${making ? "kos-btn" : "kos-btn-primary"}`}
            >
              {making ? (
                "Close"
              ) : (
                <>
                  <IconPlus strokeWidth={2.25} /> New reward
                </>
              )}
            </button>
          )
        }
      />

      {data?.error ? (
        <Empty>{data.error}</Empty>
      ) : (
        <>
          <Reveal open={making} focus>
            <form
              onSubmit={create}
              className="mb-10 grid gap-x-10 gap-y-7 border-t border-kos-border pb-2 pt-6 lg:grid-cols-[15rem_minmax(0,1fr)]"
            >
              <RewardTicket
                title={title || "Your reward"}
                cost={cost}
                className="w-full max-w-60 self-start"
              />
              <div className="max-w-2xl space-y-5">
                <Field label="What is it called?">
                  {(id) => (
                    <input
                      id={id}
                      className="kos-input min-h-11"
                      placeholder="KOS sticker sheet"
                      value={title}
                      onChange={(e) => setTitle(e.target.value)}
                      required
                    />
                  )}
                </Field>
                <Field label="What does the member get?" hint="Optional.">
                  {(id) => (
                    <textarea
                      id={id}
                      className="kos-input min-h-24"
                      value={description}
                      onChange={(e) => setDescription(e.target.value)}
                    />
                  )}
                </Field>
                <div className="grid grid-cols-2 gap-4">
                  <Field label="Price in points">
                    {(id) => (
                      <input
                        id={id}
                        className="kos-input min-h-11"
                        type="number"
                        min={1}
                        value={cost}
                        onChange={(e) => setCost(Number(e.target.value))}
                      />
                    )}
                  </Field>
                  <Field label="How many?" hint="Empty means no limit.">
                    {(id) => (
                      <input
                        id={id}
                        className="kos-input min-h-11"
                        type="number"
                        min={0}
                        placeholder="No limit"
                        value={stock}
                        onChange={(e) => setStock(e.target.value)}
                      />
                    )}
                  </Field>
                </div>
                <div className="flex flex-wrap items-center gap-3">
                  <WorkButton
                    type="submit"
                    busy={busy}
                    failed={failed}
                    busyLabel="Adding…"
                    className="kos-btn-primary min-h-11"
                    disabled={!title.trim()}
                  >
                    Add to the store
                  </WorkButton>
                  {msg ? <Said bad={failed}>{msg}</Said> : null}
                </div>
              </div>
            </form>
          </Reveal>

          <Figures
            items={[
              {
                label: "In the store",
                value: data?.rewards.filter((r) => r.active).length,
              },
              {
                label: "Claims to send",
                value: waiting?.length,
                tone: waiting?.length ? "hot" : undefined,
              },
              { label: "Claims so far", value: data?.redemptions.length },
            ]}
          />

          {waiting && waiting.length > 0 ? (
            <section className="mb-10">
              <SectionTitle>Waiting for you</SectionTitle>
              <ul className="divide-y divide-kos-border border-y border-kos-border">
                {waiting.map((claim) => (
                  <Claim key={claim.id} claim={claim} onClose={close} />
                ))}
              </ul>
            </section>
          ) : null}

          <section className="mb-10">
            <SectionTitle>Store</SectionTitle>
            {!data ? (
              <div
                aria-hidden
                className="kos-outline grid grid-cols-2 gap-x-6 gap-y-8 lg:grid-cols-3 2xl:grid-cols-4"
              >
                {[0, 1, 2].map((tile) => (
                  <div key={tile}>
                    <Bone className="kos-cut aspect-[5/4] w-full [--cut:22px]" />
                    <Bone className="mt-3.5 h-5 w-3/5" />
                    <Bone className="mt-2.5 h-4 w-2/5" />
                  </div>
                ))}
              </div>
            ) : data.rewards.length === 0 ? (
              <Empty>
                The store is empty. Add a reward and members can spend their
                points on it.
              </Empty>
            ) : (
              <ul className="grid grid-cols-2 gap-x-5 gap-y-9 pt-1 sm:gap-x-6 lg:grid-cols-3 2xl:grid-cols-4">
                {data.rewards.map((reward) => (
                  <li key={reward.id} className="flex min-w-0 flex-col">
                    <RewardTicket
                      title={reward.title}
                      cost={reward.cost}
                      dim={!reward.active}
                    />
                    <h3 className="mt-3 break-words text-lg font-semibold leading-tight tracking-[-0.02em]">
                      {reward.title}
                    </h3>
                    {reward.description ? (
                      <p className="mt-1 line-clamp-3 text-[15px] text-kos-muted">
                        {reward.description}
                      </p>
                    ) : null}
                    <p className="mt-1 text-sm text-kos-muted">
                      {reward.stock === null
                        ? "No limit"
                        : `${reward.stock} left`}
                      , {plural(reward.redemptionCount, "claim")}
                    </p>
                    <label className="mt-1 flex min-h-11 w-fit cursor-pointer items-center gap-3 text-[15px] font-medium">
                      <Toggle
                        checked={reward.active}
                        onChange={() => void toggle(reward)}
                      />
                      <span>
                        {reward.active ? "On sale" : "Paused"}
                        <span className="sr-only">: {reward.title}</span>
                      </span>
                    </label>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <Closed claims={closed} />
        </>
      )}
    </>
  );
}

function Claim({
  claim,
  onClose,
}: {
  claim: Redemption;
  onClose?: (
    claim: Redemption,
    status: "FULFILLED" | "CANCELLED",
  ) => Promise<void>;
}) {
  const now = useNow(60_000);
  const [busy, setBusy] = useState(false);
  return (
    <li className="flex flex-wrap items-center gap-x-3.5 gap-y-2 py-3">
      <Face name={claim.userName} src={claim.avatarUrl} />
      <span className="min-w-0 flex-1 basis-40">
        <span className="block truncate font-medium">{claim.rewardTitle}</span>
        <span className="block truncate text-sm text-kos-muted">
          {claim.userName}, {plural(claim.cost, "point")}
          {now === null ? "" : `, ${ago(claim.createdAt, now)}`}
        </span>
      </span>
      {onClose ? (
        <span className="flex w-full shrink-0 gap-2 sm:w-auto">
          <WorkButton
            busy={busy}
            busyLabel="Saving…"
            className="kos-btn-primary min-h-11 flex-1 sm:flex-none"
            onClick={async () => {
              setBusy(true);
              await onClose(claim, "FULFILLED");
              setBusy(false);
            }}
          >
            Mark as sent
          </WorkButton>
          <button
            type="button"
            className="kos-btn min-h-11 flex-1 sm:flex-none"
            disabled={busy}
            onClick={() => void onClose(claim, "CANCELLED")}
          >
            Refund
          </button>
        </span>
      ) : (
        <StatusBadge
          status={claim.status}
          word={
            claim.status === "FULFILLED"
              ? "Sent"
              : claim.status === "CANCELLED"
                ? "Refunded"
                : undefined
          }
        />
      )}
    </li>
  );
}

function Closed({ claims }: { claims?: Redemption[] }) {
  const { shown, more } = useMore(claims ?? [], 10);
  return (
    <section>
      <SectionTitle>Past claims</SectionTitle>
      {!claims ? (
        <Loading label="Loading claims" />
      ) : claims.length === 0 ? (
        <Empty>Nothing has been sent or refunded yet.</Empty>
      ) : (
        <>
          <ul className="divide-y divide-kos-border border-t border-kos-border">
            {shown.map((claim) => (
              <Claim key={claim.id} claim={claim} />
            ))}
          </ul>
          {more}
        </>
      )}
    </section>
  );
}
