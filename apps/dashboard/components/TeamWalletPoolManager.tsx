"use client";

import Link from "next/link";
import useSWR from "swr";
import { useDeferredValue, useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { motion } from "framer-motion";
import { useOrg } from "@/lib/org-context";
import { Face } from "@/components/Face";
import {
  Empty,
  Figures,
  PageTitle,
  SectionTitle,
  Segmented,
  StatusBadge,
} from "@/components/ui";
import { ago, fmtDate, plural } from "@/lib/format";
import { WALLET_CHAINS, walletChainLabel } from "@/lib/wallet-validation";
import type { WalletChain } from "@prisma/client";
import { IconArrowDown, IconArrowUp, IconPlus } from "@/components/icons";
import { CopyText } from "@/components/live/CopyText";
import { confirmHold } from "@/components/live/HoldDialog";
import { Loading } from "@/components/live/Handoff";
import { Reveal } from "@/components/live/Reveal";
import { RowMenu } from "@/components/live/RowMenu";
import { WorkButton } from "@/components/live/WorkButton";
import { SearchField } from "@/components/live/SearchField";
import { useNow } from "@/components/member/useMemberRaffles";
import { Choices, Field } from "@/components/team/BuilderFields";

const fetcher = (url: string) =>
  fetch(url).then(async (response) => {
    const body = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(body.error ?? "That didn’t load. Try again.");
    return body;
  });

type SelectionMode = "ROUND_ROBIN" | "RANDOM" | "PRIORITY";

interface PoolMember {
  userId: string;
  name: string;
  avatarUrl: string | null;
  roleName: string;
  priority: number;
}

interface WalletHistory {
  id: string;
  raffleId: number;
  raffleTitle: string;
  raffleStatus: string;
  project: string;
  status: string;
  reservedAt: string;
  releasedAt: string | null;
}

interface TeamWallet {
  id: string;
  ownerId: string;
  ownerName: string;
  chain: string;
  chains: string[];
  address: string;
  status: "AVAILABLE" | "RESERVED" | "DISABLED";
  timesUsed: number;
  lastUsedAt: string | null;
  createdAt: string;
  history: WalletHistory[];
}

interface PoolData {
  pool: { id: string; selectionMode: SelectionMode };
  viewer: { userId: string; canManageAll: boolean; canFill: boolean };
  members: PoolMember[];
  wallets: TeamWallet[];
  pagination: {
    page: number;
    pageSize: number;
    total: number;
    totalPages: number;
  };
  stats: {
    total: number;
    available: number;
    reserved: number;
    disabled: number;
    totalTeamMembers: number;
    mostUsedWallets: {
      id: string;
      address: string;
      ownerName: string;
      timesUsed: number;
    }[];
    mostActiveTeamMember: {
      userId: string;
      name: string;
      timesUsed: number;
    } | null;
  };
}

const CHAINS = WALLET_CHAINS;
const CHAIN_LABELS: Record<string, string> = Object.fromEntries(
  CHAINS.map((chain) => [chain, walletChainLabel(chain)]),
);
const MODES: {
  value: SelectionMode;
  label: string;
  hint: string;
  line: string;
}[] = [
  {
    value: "ROUND_ROBIN",
    label: "Taking turns",
    hint: "One wallet from each teammate, then round again.",
    line: "Teammates take turns",
  },
  {
    value: "RANDOM",
    label: "Random",
    hint: "Any wallet that is free and fits the chain.",
    line: "Wallets are picked at random",
  },
  {
    value: "PRIORITY",
    label: "In order",
    hint: "The first teammate’s wallets go first, then the next.",
    line: "Wallets go in your order",
  },
];

export function TeamWalletPoolManager() {
  const { slug } = useOrg();
  const [search, setSearch] = useState("");
  const deferredSearch = useDeferredValue(search);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(25);
  const query = useMemo(() => {
    const params = new URLSearchParams({
      page: String(page),
      pageSize: String(pageSize),
    });
    if (deferredSearch.trim()) params.set("q", deferredSearch.trim());
    return params.toString();
  }, [deferredSearch, page, pageSize]);
  const { data, error, mutate } = useSWR<PoolData>(
    `/api/${slug}/team-wallets?${query}`,
    fetcher,
    // Without this every typed letter would empty the page.
    { keepPreviousData: true },
  );
  const now = useNow(60_000);
  const [ordering, setOrdering] = useState(false);
  const [showImport, setShowImport] = useState(false);
  const [content, setContent] = useState("");
  const [selectedChains, setSelectedChains] = useState<WalletChain[]>([
    "ETHEREUM",
  ]);
  const [ownerId, setOwnerId] = useState("");
  const [busy, setBusy] = useState<string | null>(null);
  const [expanded, setExpanded] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [importErrors, setImportErrors] = useState<
    { row: number; error: string }[]
  >([]);
  const [priorityIds, setPriorityIds] = useState<string[]>([]);
  const [selectionMode, setSelectionMode] =
    useState<SelectionMode>("ROUND_ROBIN");
  const fileRef = useRef<HTMLInputElement>(null);
  const walletSectionRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const desktop = window.matchMedia("(min-width: 1024px)");
    const syncPageSize = () => setPageSize(desktop.matches ? 100 : 25);
    syncPageSize();
    desktop.addEventListener("change", syncPageSize);
    return () => desktop.removeEventListener("change", syncPageSize);
  }, []);
  useEffect(() => setPage(1), [deferredSearch, pageSize]);
  useEffect(() => {
    if (!data) return;
    setPriorityIds(data.members.map((member) => member.userId));
    setSelectionMode(data.pool.selectionMode);
    setOwnerId((current) => current || data.viewer.userId);
  }, [data]);
  useEffect(() => {
    if (!notice) return;
    const timer = window.setTimeout(() => setNotice(null), 4500);
    return () => window.clearTimeout(timer);
  }, [notice]);

  async function importWallets() {
    if (!content.trim() || !selectedChains.length) return;
    setBusy("import");
    setNotice(null);
    setImportErrors([]);
    const response = await fetch(`/api/${slug}/team-wallets`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ content, chains: selectedChains, ownerId }),
    });
    const body = await response.json().catch(() => ({}));
    setBusy(null);
    setImportErrors(body.errors ?? []);
    if (!response.ok) {
      setNotice(body.error ?? "Those didn’t go in. Try again.");
      return;
    }
    const changes = [
      body.imported
        ? `${body.imported} wallet${body.imported === 1 ? "" : "s"} added`
        : null,
      body.updated
        ? `${body.updated} existing wallet${body.updated === 1 ? "" : "s"} expanded`
        : null,
      body.errors?.length ? `${body.errors.length} skipped` : null,
    ].filter(Boolean);
    setNotice(`${changes.join(", ")}.`);
    setContent("");
    setShowImport(false);
    await mutate();
  }

  async function readFile(file: File) {
    if (file.size > 1_000_000) {
      setNotice("CSV/TXT files must be 1 MB or smaller.");
      return;
    }
    setContent(await file.text());
  }

  function toggleChain(chain: WalletChain) {
    setSelectedChains((current) =>
      current.includes(chain)
        ? current.filter((value) => value !== chain)
        : [...current, chain],
    );
  }

  async function changeStatus(wallet: TeamWallet) {
    setBusy(wallet.id);
    const response = await fetch(`/api/${slug}/team-wallets/${wallet.id}`, {
      method: "PATCH",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ enabled: wallet.status === "DISABLED" }),
    });
    const body = await response.json().catch(() => ({}));
    setBusy(null);
    setNotice(
      response.ok
        ? wallet.status === "DISABLED"
          ? "Switched on."
          : "Switched off. New raffles skip it."
        : (body.error ?? "That didn’t change. Try again."),
    );
    if (response.ok) await mutate();
  }

  async function deleteWallet(wallet: TeamWallet) {
    const yes = await confirmHold({
      title: "Delete this wallet?",
      body: "It leaves the team wallet pool and won’t be used in new raffles.",
      action: "delete",
    });
    if (!yes) return;
    setBusy(wallet.id);
    const response = await fetch(`/api/${slug}/team-wallets/${wallet.id}`, {
      method: "DELETE",
    });
    const body = await response.json().catch(() => ({}));
    setBusy(null);
    setNotice(
      response.ok ? "Wallet deleted." : (body.error ?? "That didn’t work. Try again."),
    );
    if (response.ok) await mutate();
  }

  async function savePriority() {
    setBusy("priority");
    const response = await fetch(`/api/${slug}/team-wallets/priorities`, {
      method: "PATCH",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ userIds: priorityIds, selectionMode }),
    });
    const body = await response.json().catch(() => ({}));
    setBusy(null);
    setNotice(
      response.ok
        ? "Saved."
        : (body.error ?? "That didn’t save. Try again."),
    );
    if (response.ok) await mutate();
  }

  function movePriority(index: number, direction: -1 | 1) {
    const target = index + direction;
    if (target < 0 || target >= priorityIds.length) return;
    setPriorityIds((current) => {
      const next = [...current];
      [next[index], next[target]] = [next[target]!, next[index]!];
      return next;
    });
  }

  function goToPage(nextPage: number) {
    setPage(nextPage);
    walletSectionRef.current?.scrollIntoView({
      behavior: "smooth",
      block: "start",
    });
  }

  const adding = Boolean(data) && showImport;
  return (
    <>
      <PageTitle
        title="Team wallets"
        subtitle="Your team’s own wallets, ready to fill the empty spots in a finished raffle."
        action={
          data ? (
            <button
              type="button"
              data-magnetic
              aria-expanded={showImport}
              onClick={() => setShowImport((value) => !value)}
              className={`kos-focus min-h-11 ${showImport ? "kos-btn" : "kos-btn-primary"}`}
            >
              {showImport ? (
                "Close"
              ) : (
                <>
                  <IconPlus strokeWidth={2.25} /> Add wallets
                </>
              )}
            </button>
          ) : null
        }
      />
      {error ? (
        <Empty>{error.message}</Empty>
      ) : (
        <>
          {data ? (
            <Reveal open={adding} focus>
              <div className="mb-10 grid gap-x-14 gap-y-6 border-t border-kos-border pb-2 pt-6 xl:grid-cols-2">
                <div className="space-y-5">
                  {data.viewer.canManageAll ? (
                    <Field label="Whose wallets are they?">
                      {(id) => (
                        <select
                          id={id}
                          className="kos-input min-h-11"
                          value={ownerId}
                          onChange={(event) => setOwnerId(event.target.value)}
                        >
                          {data.members.map((member) => (
                            <option key={member.userId} value={member.userId}>
                              {member.name}, {member.roleName}
                            </option>
                          ))}
                        </select>
                      )}
                    </Field>
                  ) : null}
                  <Field
                    label="Addresses"
                    hint="One on each line. A CSV with a chain column works too: chain,wallet_address"
                  >
                    {(id) => (
                      <textarea
                        id={id}
                        className="kos-input !min-h-40 font-mono"
                        value={content}
                        onChange={(event) => setContent(event.target.value)}
                        placeholder="0x…"
                      />
                    )}
                  </Field>
                </div>
                <div>
                  <p className="mb-2 text-[15px] font-semibold">
                    Which chains are they for?
                  </p>
                  <Choices
                    label="Chains"
                    options={CHAINS.map((chain) => ({
                      value: chain,
                      label: CHAIN_LABELS[chain] ?? chain,
                    }))}
                    selected={selectedChains}
                    onToggle={(chain) => toggleChain(chain as WalletChain)}
                  />
                  <p className="mt-3 text-sm text-kos-muted">
                    Every address has to work on all the chains you pick. A
                    chain written in the file wins over this.
                  </p>
                  {!selectedChains.length ? (
                    <p className="mt-1 text-sm text-kos-warn">
                      Pick at least one chain.
                    </p>
                  ) : null}
                </div>
                <div className="flex flex-wrap items-center gap-3 xl:col-span-2">
                  <WorkButton
                    busy={busy === "import"}
                    busyLabel="Checking…"
                    className="kos-btn-primary min-h-11"
                    disabled={!content.trim() || !selectedChains.length}
                    onClick={importWallets}
                  >
                    Check and add
                  </WorkButton>
                  <button
                    type="button"
                    className="kos-btn min-h-11"
                    onClick={() => fileRef.current?.click()}
                  >
                    Use a CSV or text file
                  </button>
                  <input
                    ref={fileRef}
                    type="file"
                    accept=".csv,.txt,text/csv,text/plain"
                    className="hidden"
                    onChange={(event) => {
                      const file = event.target.files?.[0];
                      if (file) void readFile(file);
                    }}
                  />
                </div>
                {importErrors.length ? (
                  <ul className="text-[15px] text-kos-warn xl:col-span-2">
                    {importErrors.slice(0, 5).map((item) => (
                      <li key={`${item.row}-${item.error}`}>
                        Row {item.row}: {item.error}
                      </li>
                    ))}
                    {importErrors.length > 5 ? (
                      <li>and {importErrors.length - 5} more</li>
                    ) : null}
                  </ul>
                ) : null}
              </div>
            </Reveal>
          ) : null}

          <Figures
            className="mb-0"
            items={[
              { label: "Wallets", value: data?.stats.total },
              {
                label: "Free to use",
                value: data?.stats.available,
                tone: "ok",
              },
              { label: "In a raffle", value: data?.stats.reserved },
              { label: "Switched off", value: data?.stats.disabled },
              { label: "Teammates", value: data?.stats.totalTeamMembers },
            ]}
          />

          {data ? (
            <div className="mb-9 border-b border-kos-border">
              <button
                type="button"
                aria-expanded={ordering}
                onClick={() => setOrdering(!ordering)}
                className="kos-focus group flex min-h-14 w-full items-center gap-3 text-left text-[15px]"
              >
                <span className="min-w-0 flex-1">
                  <span className="font-medium">
                    {
                      MODES.find((mode) => mode.value === data.pool.selectionMode)
                        ?.line
                    }
                  </span>
                  <span className="text-kos-muted"> when a raffle is filled</span>
                </span>
                <span className="shrink-0 font-medium text-kos-muted group-hover:text-kos-fg">
                  {ordering
                    ? "Close"
                    : data.viewer.canManageAll
                      ? "Change"
                      : "See the order"}
                </span>
              </button>
              <Reveal open={ordering}>
                <SelectionSettings
                  members={data.members}
                  priorityIds={priorityIds}
                  selectionMode={selectionMode}
                  canManageAll={data.viewer.canManageAll}
                  busy={busy === "priority"}
                  onModeChange={setSelectionMode}
                  onMove={movePriority}
                  onSave={() => void savePriority()}
                />
              </Reveal>
            </div>
          ) : null}

          <section ref={walletSectionRef} className="scroll-mt-24">
            <SectionTitle
              action={
                <SearchField
                  pageSearch
                  value={search}
                  onChange={setSearch}
                  placeholder="Address, owner, chain or status"
                  label="Search team wallets"
                />
              }
            >
              Wallets
            </SectionTitle>
            {!data ? (
              <Loading label="Loading team wallets" rows={6} />
            ) : data.wallets.length === 0 ? (
              <Empty>
                {search
                  ? `No wallet matches “${search.trim()}”.`
                  : "No wallets yet. Add a few and they can fill the empty spots in your raffles."}
              </Empty>
            ) : (
              <ul className="divide-y divide-kos-border border-t border-kos-border">
                {data.wallets.map((wallet) => (
                  <WalletEntry
                    key={wallet.id}
                    wallet={wallet}
                    orgSlug={slug}
                    now={now}
                    expanded={expanded === wallet.id}
                    busy={busy === wallet.id}
                    onToggleHistory={() =>
                      setExpanded((value) =>
                        value === wallet.id ? null : wallet.id,
                      )
                    }
                    onChangeStatus={() => void changeStatus(wallet)}
                    onDelete={() => void deleteWallet(wallet)}
                  />
                ))}
              </ul>
            )}
            {data && data.pagination.totalPages > 1 ? (
              <div className="mt-4 flex flex-wrap items-center gap-3 text-[15px] text-kos-muted">
                <button
                  type="button"
                  className="kos-btn min-h-11"
                  disabled={page <= 1}
                  onClick={() => goToPage(page - 1)}
                >
                  Previous
                </button>
                <button
                  type="button"
                  className="kos-btn min-h-11"
                  disabled={page >= data.pagination.totalPages}
                  onClick={() => goToPage(page + 1)}
                >
                  Next
                </button>
                <span>
                  Page {data.pagination.page} of {data.pagination.totalPages},{" "}
                  {plural(data.pagination.total, "wallet")}
                </span>
              </div>
            ) : null}
          </section>

          {data && data.stats.mostUsedWallets.length > 0 ? (
            <section className="mt-12">
              <SectionTitle>Used most</SectionTitle>
              {data.stats.mostActiveTeamMember ? (
                <p className="-mt-1 mb-3 text-[15px] text-kos-muted">
                  {data.stats.mostActiveTeamMember.name} has helped most,{" "}
                  {plural(
                    data.stats.mostActiveTeamMember.timesUsed,
                    "time",
                  )}{" "}
                  so far.
                </p>
              ) : null}
              <ol className="divide-y divide-kos-border border-t border-kos-border">
                {data.stats.mostUsedWallets.map((wallet) => (
                  <li
                    key={wallet.id}
                    className="flex min-h-12 items-center gap-4 py-2 text-[15px]"
                  >
                    <span className="min-w-0 flex-1 truncate font-mono text-sm">
                      {shortAddress(wallet.address)}
                    </span>
                    <span className="min-w-0 truncate text-kos-muted">
                      {wallet.ownerName}
                    </span>
                    <span className="w-16 shrink-0 text-right font-medium tabular-nums">
                      {plural(wallet.timesUsed, "time")}
                    </span>
                  </li>
                ))}
              </ol>
            </section>
          ) : null}
        </>
      )}

      {notice
        ? createPortal(
            <p
              role="status"
              className="kos-pop fixed inset-x-4 bottom-5 z-[140] mx-auto w-fit max-w-md rounded-2xl border border-kos-border bg-kos-card px-4 py-3 text-[15px]"
            >
              {notice}
            </p>,
            document.body,
          )
        : null}
    </>
  );
}

function SelectionSettings({
  members,
  priorityIds,
  selectionMode,
  canManageAll,
  busy,
  onModeChange,
  onMove,
  onSave,
}: {
  members: PoolMember[];
  priorityIds: string[];
  selectionMode: SelectionMode;
  canManageAll: boolean;
  busy: boolean;
  onModeChange: (mode: SelectionMode) => void;
  onMove: (index: number, direction: -1 | 1) => void;
  onSave: () => void;
}) {
  const memberById = new Map(members.map((member) => [member.userId, member]));

  return (
    <div className="grid gap-x-14 gap-y-6 pb-7 pt-2 lg:grid-cols-2">
      <div>
        {canManageAll ? (
          <Segmented
            value={selectionMode}
            onChange={onModeChange}
            options={MODES.map((mode) => ({
              key: mode.value,
              label: mode.label,
            }))}
          />
        ) : null}
        <p className="mt-3 max-w-md text-[15px] text-kos-muted">
          {MODES.find((mode) => mode.value === selectionMode)?.hint}
        </p>
        {canManageAll ? (
          <WorkButton
            busy={busy}
            busyLabel="Saving…"
            className="kos-btn-primary mt-5 min-h-11"
            onClick={onSave}
          >
            Save
          </WorkButton>
        ) : (
          <p className="mt-3 text-sm text-kos-muted">
            Only admins can change the order.
          </p>
        )}
      </div>
      <ol className="max-h-96 divide-y divide-kos-border overflow-y-auto overscroll-contain border-t border-kos-border lg:border-t-0">
        {priorityIds.map((userId, index) => {
          const member = memberById.get(userId);
          if (!member) return null;
          return (
            <motion.li
              key={userId}
              layout="position"
              transition={{ duration: 0.28, ease: [0.2, 0.85, 0.2, 1] }}
              className="flex min-h-14 items-center gap-3.5"
            >
              <span className="w-5 text-right text-[15px] tabular-nums text-kos-muted">
                {index + 1}
              </span>
              <Face
                name={member.name}
                src={member.avatarUrl}
                className="h-9 w-9"
              />
              <span className="min-w-0 flex-1">
                <span className="block truncate font-medium leading-tight">
                  {member.name}
                </span>
                <span className="block text-sm text-kos-muted">
                  {member.roleName}
                </span>
              </span>
              {canManageAll ? (
                <span className="flex shrink-0">
                  <button
                    type="button"
                    aria-label={`Move ${member.name} up`}
                    className="kos-focus flex h-11 w-11 items-center justify-center rounded-xl text-kos-muted hover:bg-white/10 hover:text-kos-fg disabled:opacity-30"
                    disabled={index === 0}
                    onClick={() => onMove(index, -1)}
                  >
                    <IconArrowUp width={17} height={17} />
                  </button>
                  <button
                    type="button"
                    aria-label={`Move ${member.name} down`}
                    className="kos-focus flex h-11 w-11 items-center justify-center rounded-xl text-kos-muted hover:bg-white/10 hover:text-kos-fg disabled:opacity-30"
                    disabled={index === priorityIds.length - 1}
                    onClick={() => onMove(index, 1)}
                  >
                    <IconArrowDown width={17} height={17} />
                  </button>
                </span>
              ) : null}
            </motion.li>
          );
        })}
      </ol>
    </div>
  );
}

const STATUS_WORDS = {
  AVAILABLE: "Free",
  RESERVED: "In a raffle",
  DISABLED: "Off",
};

function WalletEntry({
  wallet,
  orgSlug,
  now,
  expanded,
  busy,
  onToggleHistory,
  onChangeStatus,
  onDelete,
}: {
  wallet: TeamWallet;
  orgSlug: string;
  now: number | null;
  expanded: boolean;
  busy: boolean;
  onToggleHistory: () => void;
  onChangeStatus: () => void;
  onDelete: () => void;
}) {
  const chains = wallet.chains.map((chain) => CHAIN_LABELS[chain] ?? chain);
  const locked = busy || wallet.status === "RESERVED";
  const used =
    wallet.timesUsed === 0
      ? "Not used yet"
      : `Used ${plural(wallet.timesUsed, "time")}${wallet.lastUsedAt && now !== null ? `, last ${ago(wallet.lastUsedAt, now)}` : ""}`;
  return (
    <li className={busy ? "opacity-60" : ""}>
      <div className="flex items-center gap-3.5 py-2.5">
        <Face
          name={wallet.ownerName}
          className={`h-11 w-11 ${wallet.status === "DISABLED" ? "opacity-50 grayscale" : ""}`}
        />
        <div className="min-w-0 flex-1">
          <CopyText
            text={wallet.address}
            label={`Copy wallet ${wallet.address}`}
            className="max-w-full font-mono text-[15px] font-medium max-sm:-my-2 max-sm:min-h-11 underline-offset-4 hover:underline"
          >
            <span className="block truncate">
              {shortAddress(wallet.address)}
            </span>
          </CopyText>
          <p
            className="truncate text-sm text-kos-muted"
            title={chains.join(", ")}
          >
            {wallet.ownerName}, {chains.slice(0, 2).join(" and ")}
            {chains.length > 2 ? ` and ${chains.length - 2} more` : ""}
          </p>
          <p className="truncate text-sm text-kos-muted md:hidden">{used}</p>
        </div>
        <p className="hidden w-52 shrink-0 text-sm text-kos-muted md:block">
          {used}
          <span className="block">Added {fmtDay(wallet.createdAt)}</span>
        </p>
        <span className="hidden w-28 shrink-0 sm:block">
          <StatusBadge
            status={wallet.status}
            word={STATUS_WORDS[wallet.status]}
          />
        </span>
        <span
          aria-label={STATUS_WORDS[wallet.status]}
          role="img"
          className={`h-2 w-2 shrink-0 rounded-full sm:hidden ${wallet.status === "AVAILABLE" ? "bg-kos-ok" : wallet.status === "RESERVED" ? "bg-kos-warn" : "bg-kos-muted/60"}`}
        />
        <RowMenu
          label={`Actions for the wallet ${shortAddress(wallet.address)}`}
          items={[
            {
              label: expanded ? "Hide its raffles" : "See its raffles",
              onSelect: onToggleHistory,
            },
            {
              label: wallet.status === "DISABLED" ? "Switch on" : "Switch off",
              disabled: locked,
              onSelect: onChangeStatus,
            },
            {
              label: "Delete",
              danger: true,
              disabled: locked,
              onSelect: onDelete,
            },
          ]}
        />
      </div>
      <Reveal open={expanded}>
        <div className="pb-4 pl-[3.625rem]">
          {wallet.history.length ? (
            <ul className="space-y-1">
              {wallet.history.map((usage) => (
                <li
                  key={usage.id}
                  className="flex flex-wrap items-center gap-x-4 gap-y-0.5 text-[15px]"
                >
                  <Link
                    href={`/${orgSlug}/raffles/${usage.raffleId}`}
                    className="kos-focus inline-flex min-h-11 items-center rounded font-medium underline-offset-4 hover:underline"
                  >
                    {usage.project}
                  </Link>
                  <span className="text-sm text-kos-muted">
                    {usage.raffleTitle}, {fmtDate(usage.reservedAt)}
                  </span>
                  <StatusBadge status={usage.status} />
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-[15px] text-kos-muted">
              This wallet hasn’t been in a raffle yet.
            </p>
          )}
        </div>
      </Reveal>
    </li>
  );
}

const fmtDay = (value: string) =>
  new Date(value).toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });

function shortAddress(address: string): string {
  return address.length > 18
    ? `${address.slice(0, 8)}…${address.slice(-8)}`
    : address;
}
