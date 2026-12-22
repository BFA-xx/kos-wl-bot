"use client";

import useSWR from "swr";
import { useRef, useState } from "react";
import { CopyText } from "@/components/live/CopyText";
import { RowMenu } from "@/components/live/RowMenu";
import { WorkButton } from "@/components/live/WorkButton";
import { Field } from "@/components/team/BuilderFields";
import { Empty, Said, SectionTitle } from "@/components/ui";
import {
  EVM_CHAINS,
  EVM_FAMILY_KEY,
  WALLET_CHAINS,
  walletChainHint,
  walletChainLabel,
  walletFamily,
} from "@/lib/wallet-validation";
import { confirmHold } from "@/components/live/HoldDialog";
import { Loading } from "@/components/live/Handoff";
import { LocalDay } from "@/components/LocalDay";

const fetcher = (u: string) => fetch(u).then((r) => r.json());

/**
 * One `0x` address is valid on every EVM network, so the picker leads with a
 * save-everywhere option; the per-network entries below it override one chain.
 */
const CHAIN_OPTIONS = WALLET_CHAINS.map((key) => ({
  key: key as string,
  label: walletChainLabel(key),
  hint: walletChainHint(key),
  evm: walletFamily(key) === "EVM",
}));
const CHAINS = [
  {
    key: EVM_FAMILY_KEY,
    label: `All EVM networks (${EVM_CHAINS.length})`,
    hint: "0x…",
    evm: true,
  },
  ...CHAIN_OPTIONS,
];
const labelFor = (key: string) =>
  CHAIN_OPTIONS.find((c) => c.key === key)?.label ?? key;
const EVM_OPTIONS = CHAIN_OPTIONS.filter((c) => c.evm);
const OTHER_OPTIONS = CHAIN_OPTIONS.filter((c) => !c.evm);

interface Wallet {
  chain: string;
  address: string;
  updatedAt: string;
}

/** Add / update / remove payout wallets — web parity with /wallet register. */
export function WalletsEditor() {
  const { data, mutate } = useSWR<{ wallets: Wallet[] }>(
    "/api/me/wallets",
    fetcher,
  );
  const [chain, setChain] = useState<string>(EVM_FAMILY_KEY);
  const [address, setAddress] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ text: string; bad?: boolean } | null>(null);
  const form = useRef<HTMLFormElement>(null);

  const wallets = data?.wallets ?? [];
  const byChain = new Map(wallets.map((w) => [w.chain, w]));

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setMsg(null);
    const res = await fetch("/api/me/wallets", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ chain, address }),
    });
    const body = await res.json().catch(() => ({}));
    setBusy(false);
    if (res.ok) {
      setAddress("");
      setMsg({
        text:
          chain === EVM_FAMILY_KEY
            ? `Saved for all ${EVM_CHAINS.length} EVM networks.`
            : `${CHAINS.find((c) => c.key === chain)?.label} wallet saved.`,
      });
      mutate();
    } else {
      setMsg({ text: body.error ?? "Couldn’t save that address.", bad: true });
    }
  }

  async function remove(label: string, chainKeys: string[]) {
    const yes = await confirmHold({
      title: `Remove your ${label} wallet?`,
      action: "remove",
    });
    if (!yes) return;
    await Promise.all(
      chainKeys.map((c) =>
        fetch(`/api/me/wallets?chain=${c}`, { method: "DELETE" }),
      ),
    );
    mutate();
  }

  /** Puts a saved address back in the form, ready to replace. */
  function change(chainKeys: string[]) {
    setChain(chainKeys[0]!);
    setAddress("");
    setMsg(null);
    form.current?.querySelector("input")?.focus();
  }

  // EVM rows that share an address collapse into one row — after a
  // save-everywhere that is all of them; a per-network override stands alone.
  const evmKeys = new Set<string>(EVM_CHAINS);
  const groups: {
    key: string;
    label: string;
    chainKeys: string[];
    address: string;
    updatedAt: string;
  }[] = [];
  const evmByAddress = new Map<string, Wallet[]>();
  for (const w of wallets) {
    if (!evmKeys.has(w.chain)) continue;
    const list = evmByAddress.get(w.address) ?? [];
    list.push(w);
    evmByAddress.set(w.address, list);
  }
  for (const [address, rows] of evmByAddress) {
    const chainKeys = rows.map((r) => r.chain);
    const label =
      chainKeys.length === EVM_CHAINS.length
        ? "All EVM networks"
        : chainKeys.length > 4
          ? `${chainKeys.length} EVM networks`
          : chainKeys.map((c) => labelFor(c)).join(", ");
    groups.push({
      key: `evm:${address}`,
      label,
      chainKeys:
        chainKeys.length === EVM_CHAINS.length ? [EVM_FAMILY_KEY] : chainKeys,
      address,
      updatedAt: rows.reduce(
        (latest, r) => (r.updatedAt > latest ? r.updatedAt : latest),
        rows[0]?.updatedAt ?? "",
      ),
    });
  }
  for (const w of wallets) {
    if (evmKeys.has(w.chain)) continue;
    groups.push({
      key: w.chain,
      label: labelFor(w.chain),
      chainKeys: [w.chain],
      address: w.address,
      updatedAt: w.updatedAt,
    });
  }

  return (
    <div className="grid gap-x-14 gap-y-12 lg:grid-cols-[1.2fr_1fr]">
      <section className="min-w-0">
        <SectionTitle>Saved</SectionTitle>
        {!data ? (
          <Loading label="Loading your wallets" rows={2} />
        ) : wallets.length === 0 ? (
          <Empty>
            No wallets yet. Some raffles only let you in once you’ve saved one.
          </Empty>
        ) : (
          <ul className="divide-y divide-kos-border border-t border-kos-border">
            {groups.map((group) => (
              <li key={group.key} className="flex items-start gap-3 py-4">
                <div className="min-w-0 flex-1">
                  <p className="text-lg font-semibold leading-tight tracking-[-0.02em]">
                    {group.label}
                  </p>
                  <CopyText
                    text={group.address}
                    label={`Copy your ${group.label} address`}
                    className="mt-1 min-h-9 hover:text-kos-primary"
                  >
                    <code className="break-all font-mono text-[15px]">
                      {group.address}
                    </code>
                  </CopyText>
                  <p className="mt-0.5 text-sm text-kos-muted">
                    Saved <LocalDay value={group.updatedAt} />
                  </p>
                </div>
                <RowMenu
                  label={`Actions for your ${group.label} wallet`}
                  items={[
                    {
                      label: "Change address",
                      onSelect: () => change(group.chainKeys),
                    },
                    {
                      label: "Remove",
                      danger: true,
                      onSelect: () =>
                        void remove(group.label, group.chainKeys),
                    },
                  ]}
                />
              </li>
            ))}
          </ul>
        )}
      </section>

      <form ref={form} onSubmit={save} className="min-w-0 space-y-5">
        <SectionTitle>Add or change one</SectionTitle>
        <Field
          label="Network"
          hint={
            chain === EVM_FAMILY_KEY
              ? "One 0x address works on all of them."
              : undefined
          }
        >
          {(id) => (
            <select
              id={id}
              className="kos-input min-h-12"
              value={chain}
              onChange={(e) => setChain(e.target.value)}
            >
              <option value={EVM_FAMILY_KEY}>{CHAINS[0]!.label}</option>
              <optgroup label="One EVM network">
                {EVM_OPTIONS.map((c) => (
                  <option key={c.key} value={c.key}>
                    {c.label}
                  </option>
                ))}
              </optgroup>
              <optgroup label="Other networks">
                {OTHER_OPTIONS.map((c) => (
                  <option key={c.key} value={c.key}>
                    {c.label}
                  </option>
                ))}
              </optgroup>
            </select>
          )}
        </Field>
        <Field label="Address">
          {(id) => (
            <input
              id={id}
              className="kos-input min-h-12 font-mono"
              placeholder={CHAINS.find((c) => c.key === chain)?.hint}
              autoComplete="off"
              autoCapitalize="off"
              spellCheck={false}
              value={address}
              onChange={(e) => setAddress(e.target.value)}
            />
          )}
        </Field>
        <div className="flex flex-wrap items-center gap-x-4 gap-y-3">
          <WorkButton
            type="submit"
            busy={busy}
            failed={msg?.bad ?? false}
            busyLabel="Saving…"
            disabled={!address.trim() && !busy}
            className="kos-btn-primary min-h-12 px-7 text-base"
          >
            {byChain.has(chain) ? "Replace wallet" : "Save wallet"}
          </WorkButton>
          {msg ? <Said bad={msg.bad}>{msg.text}</Said> : null}
        </div>
        <p className="text-sm text-kos-muted">
          Addresses are stored encrypted. Only a team whose raffle you win gets
          to see yours.
        </p>
      </form>
    </div>
  );
}
