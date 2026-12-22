"use client";

import useSWR from "swr";
import Link from "next/link";
import { useDeferredValue, useMemo, useState } from "react";
import { useParams } from "next/navigation";
import type { WalletChain } from "@prisma/client";
import { Face } from "@/components/Face";
import { IconCheck } from "@/components/icons";
import { Empty, Figures, PageTitle, Segmented } from "@/components/ui";
import { useCan } from "@/lib/org-context";
import { PERMISSIONS } from "@/lib/permissions";
import { plural } from "@/lib/format";
import { walletChainLabel } from "@/lib/wallet-validation";
import { CopyText } from "@/components/live/CopyText";
import { Loading } from "@/components/live/Handoff";
import { SearchField } from "@/components/live/SearchField";
import { useMore } from "@/components/live/useMore";
import { RaffleArt } from "@/components/member/RaffleArt";

const fetcher = (url: string) => fetch(url).then((r) => r.json());

interface Row {
  raffleId: number;
  projectName: string;
  bannerUrl: string | null;
  position: number;
  userId: string;
  username: string;
  chain: WalletChain | null;
  address: string | null;
  source: "submitted" | "profile" | "missing";
}

type View = "all" | "ready" | "missing";

export default function WalletsPage() {
  const { org } = useParams<{ org: string }>();
  const canExport = useCan(PERMISSIONS.WALLET_EXPORT);
  const [query, setQuery] = useState("");
  const [view, setView] = useState<View>("all");
  const words = useDeferredValue(query.trim().toLowerCase());
  const { data } = useSWR<{ rows: Row[]; error?: string }>(
    `/api/${org}/wallets`,
    fetcher,
  );

  const rows = useMemo(() => data?.rows ?? [], [data]);
  const ready = rows.filter((row) => row.address).length;
  const found = rows.filter(
    (row) =>
      (view === "all" || (view === "ready") === Boolean(row.address)) &&
      (!words ||
        row.username.toLowerCase().includes(words) ||
        (row.address ?? "").toLowerCase().includes(words) ||
        row.projectName.toLowerCase().includes(words)),
  );
  const addresses = found.flatMap((row) => row.address ?? []);
  const raffles = [...new Set(found.map((row) => row.raffleId))].map((id) =>
    found.filter((row) => row.raffleId === id),
  );
  const { shown, more } = useMore(raffles, 8, `${view} ${words}`);

  return (
    <>
      <PageTitle
        title="Wallets"
        subtitle="Where each raffle’s winners want their spot sent."
        action={
          canExport && !data?.error ? (
            <a
              data-magnetic
              className="kos-btn-primary kos-focus min-h-11"
              href={`/api/${org}/wallets/export`}
            >
              Download CSV
            </a>
          ) : null
        }
      />

      {data?.error ? (
        <Empty>You don’t have permission to see wallets.</Empty>
      ) : (
        <>
          <Figures
            className="mb-7"
            items={[
              { label: "Winners", value: data ? rows.length : undefined },
              {
                label: "With a wallet",
                value: data ? ready : undefined,
                tone: "ok",
              },
              {
                label: "Still missing",
                value: data ? rows.length - ready : undefined,
                tone: rows.length > ready ? "warn" : undefined,
              },
            ]}
          />
          <div className="mb-6 flex flex-wrap items-center gap-3">
            <Segmented
              value={view}
              onChange={setView}
              options={[
                { key: "all", label: "Everyone" },
                { key: "ready", label: "With a wallet" },
                { key: "missing", label: "Missing" },
              ]}
            />
            <span className="ml-auto flex items-center gap-2">
              {addresses.length > 0 ? (
                <CopyText
                  text={addresses.join("\n")}
                  label={`Copy ${plural(addresses.length, "address", "addresses")}`}
                  className="min-h-11 px-3 text-[15px] font-medium text-kos-muted hover:text-kos-fg"
                >
                  Copy {plural(addresses.length, "address", "addresses")}
                </CopyText>
              ) : null}
              <SearchField
                value={query}
                onChange={setQuery}
                label="Search wallets"
                placeholder="Winner, raffle or address"
              />
            </span>
          </div>

          {!data ? (
            <Loading label="Loading wallets" rows={6} art />
          ) : found.length === 0 ? (
            <Empty
              action={
                words ? (
                  <button
                    type="button"
                    className="kos-btn"
                    onClick={() => setQuery("")}
                  >
                    Clear the search
                  </button>
                ) : null
              }
            >
              {words
                ? `Nothing here matches “${query.trim()}”.`
                : rows.length === 0
                  ? "No raffle has winners yet."
                  : view === "missing"
                    ? "Every winner has a wallet."
                    : "No winner has a wallet yet."}
            </Empty>
          ) : (
            <>
              <ul className="space-y-10">
                {shown.map((group) => (
                  <Group
                    key={group[0]!.raffleId}
                    org={org}
                    winners={group}
                    all={rows.filter(
                      (row) => row.raffleId === group[0]!.raffleId,
                    )}
                  />
                ))}
              </ul>
              {more}
            </>
          )}
        </>
      )}
    </>
  );
}

/** One raffle and the winners of it that match. */
function Group({
  org,
  winners,
  all,
}: {
  org: string;
  winners: Row[];
  all: Row[];
}) {
  const raffle = winners[0]!;
  const ready = all.filter((row) => row.address).length;
  const { shown, more } = useMore(winners, 12);
  return (
    <li>
      <Link
        href={`/${org}/raffles/${raffle.raffleId}`}
        className="kos-focus group flex items-center gap-3.5 rounded-xl pb-3"
      >
        <RaffleArt
          src={raffle.bannerUrl}
          name={raffle.projectName}
          className="kos-cut h-12 w-12 shrink-0 transition-transform duration-300 [--cut:9px] group-hover:-rotate-3 group-hover:scale-110"
        />
        <span className="min-w-0 flex-1">
          <span className="block truncate text-lg font-semibold leading-tight tracking-[-0.02em] underline-offset-4 group-hover:underline">
            {raffle.projectName}
          </span>
          <span
            className={`flex items-center gap-1.5 text-sm ${ready === all.length ? "text-kos-ok" : "text-kos-muted"}`}
          >
            {ready === all.length ? (
              <>
                <IconCheck width={15} height={15} strokeWidth={2.5} /> All{" "}
                {plural(all.length, "wallet")} in
              </>
            ) : (
              `${ready} of ${plural(all.length, "wallet")} in`
            )}
          </span>
        </span>
      </Link>
      <ul className="divide-y divide-kos-border border-t border-kos-border">
        {shown.map((winner) => (
          <li
            key={`${winner.userId}-${winner.position}`}
            className="flex min-h-14 flex-wrap items-center gap-x-3.5 gap-y-0.5 py-2"
          >
            <span className="w-6 shrink-0 text-right text-[15px] tabular-nums text-kos-muted">
              {winner.position}
            </span>
            <Link
              href={`/${org}/participants/${winner.userId}`}
              className="kos-focus group flex min-h-10 min-w-0 flex-1 basis-40 items-center gap-3 rounded-xl sm:max-w-64"
            >
              <Face name={winner.username} className="h-9 w-9" />
              <span className="truncate font-medium underline-offset-4 group-hover:underline">
                {winner.username}
              </span>
            </Link>
            {winner.address ? (
              <span className="flex min-w-0 basis-full items-center gap-4 pl-[5.4rem] sm:flex-1 sm:basis-0 sm:pl-0">
                <CopyText
                  text={winner.address}
                  label={`Copy ${winner.username}’s address`}
                  className="min-h-11 min-w-0 flex-1 font-mono text-sm underline-offset-4 hover:underline"
                >
                  <span className="block truncate">{winner.address}</span>
                </CopyText>
                <span className="shrink-0 text-sm text-kos-muted">
                  {winner.chain ? walletChainLabel(winner.chain) : ""}
                  {winner.source === "profile" ? (
                    <span title="They didn’t send one for this raffle, so this is the wallet saved on their profile">
                      , from profile
                    </span>
                  ) : null}
                </span>
              </span>
            ) : (
              <span className="flex-1 whitespace-nowrap text-right text-[15px] text-kos-warn sm:text-left">
                No wallet yet
              </span>
            )}
          </li>
        ))}
      </ul>
      {more}
    </li>
  );
}
