"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { useRouter } from "next/navigation";
import useSWR from "swr";
import { LocalTime } from "@/components/LocalTime";
import { useOrg, useCan } from "@/lib/org-context";
import { PERMISSIONS } from "@/lib/permissions";
import { HoldButton } from "@/components/live/HoldButton";
import { confirmHold } from "@/components/live/HoldDialog";
import { WorkButton } from "@/components/live/WorkButton";
import { useWindowKeys } from "@/components/live/useWindowKeys";

type TeamWalletMode = "ROUND_ROBIN" | "RANDOM" | "PRIORITY";

export interface WinnerSheetSummary {
  url: string;
  rowCount: number;
  syncedAt: string;
  raffleIds: number[];
  missingRaffleIds: number[];
  stale: boolean;
}

interface TeamWalletPreview {
  selectionMode: TeamWalletMode;
  requiredWallets: number;
  communityWallets: number;
  teamWalletsReserved: number;
  remainingWalletsNeeded: number;
  availableWallets: number;
  maxSelectable: number;
  selectedCount: number;
  selectedWallets: {
    id: string;
    address: string;
    ownerId: string;
    ownerName: string;
    chain: string;
    version: string;
  }[];
}

export function RaffleActions({
  raffleId,
  status,
  holdResults = false,
  resultsPublishedAt = null,
  resultsPublishRequestedAt = null,
  rerollRequestedAt = null,
  rerollError = null,
  currentWinners,
  canReleaseTeamWallets = false,
  winnerSheet = null,
}: {
  raffleId: number;
  status: string;
  holdResults?: boolean;
  resultsPublishedAt?: string | null;
  resultsPublishRequestedAt?: string | null;
  rerollRequestedAt?: string | null;
  rerollError?: string | null;
  currentWinners: { userId: string; username: string; position: number }[];
  canReleaseTeamWallets?: boolean;
  winnerSheet?: WinnerSheetSummary | null;
}) {
  const router = useRouter();
  const { slug } = useOrg();
  const canEnd = useCan(PERMISSIONS.RAFFLE_END);
  const canEdit = useCan(PERMISSIONS.RAFFLE_EDIT);
  const canReroll = useCan(PERMISSIONS.RAFFLE_REROLL);
  const canExportWallets = useCan(PERMISSIONS.WALLET_EXPORT);
  const canExportReports = useCan(PERMISSIONS.REPORT_EXPORT);
  const canFillTeamWallets = useCan(PERMISSIONS.TEAM_WALLET_FILL);

  const [busy, setBusy] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const [mode, setMode] = useState<"multiple" | "all" | "manual">("all");
  const [count, setCount] = useState(1);
  const [winnerUserId, setWinnerUserId] = useState("");
  const [replacementUserId, setReplacementUserId] = useState("");
  const [entrantSearch, setEntrantSearch] = useState("");
  const [teamWalletModal, setTeamWalletModal] = useState<
    "fill" | "release" | null
  >(null);
  const [teamWalletPreview, setTeamWalletPreview] =
    useState<TeamWalletPreview | null>(null);
  const [teamWalletMode, setTeamWalletMode] =
    useState<TeamWalletMode>("ROUND_ROBIN");
  const [teamWalletCount, setTeamWalletCount] = useState(0);
  const [teamWalletPreviewLoading, setTeamWalletPreviewLoading] =
    useState(false);
  const [teamWalletError, setTeamWalletError] = useState<string | null>(null);
  const walletWindow = useWindowKeys<HTMLDivElement>(
    teamWalletModal !== null,
    () => {
      if (busy === null) setTeamWalletModal(null);
    },
  );
  const [sheet, setSheet] = useState<WinnerSheetSummary | null>(winnerSheet);
  const [sheetError, setSheetError] = useState<string | null>(null);

  const api = (path: string) => `/api/${slug}/raffles/${raffleId}${path}`;
  const {
    data: entrantPage,
    error: entrantError,
    mutate: refreshEntrants,
  } = useSWR(
    canReroll && status === "ENDED" && mode === "manual"
      ? api(`/reroll?q=${encodeURIComponent(entrantSearch.trim())}`)
      : null,
    async (
      url,
    ): Promise<{
      entrants: { userId: string; username: string }[];
      truncated: boolean;
    }> => {
      const response = await fetch(url);
      if (!response.ok) throw new Error("Couldn't load replacement entrants.");
      const body = await response.json();
      return { entrants: body.entrants, truncated: Boolean(body.truncated) };
    },
  );
  const entrants = entrantPage?.entrants;
  const winnerToReplace = currentWinners.find(
    (winner) => winner.userId === winnerUserId,
  );
  const replacement = entrants?.find(
    (entrant) => entrant.userId === replacementUserId,
  );
  const resultActionPending = Boolean(
    rerollRequestedAt || resultsPublishRequestedAt,
  );

  useEffect(() => {
    if (!resultActionPending) return;
    const interval = window.setInterval(() => router.refresh(), 4000);
    return () => window.clearInterval(interval);
  }, [resultActionPending, router]);

  useEffect(() => {
    if (!rerollRequestedAt) void refreshEntrants();
  }, [rerollRequestedAt, refreshEntrants]);

  /**
   * Open the winners sheet, creating it on first use.
   *
   * The tab is opened synchronously on the click and only navigated once the
   * URL comes back — opening it after the await is what browsers block as a
   * popup.
   */
  async function openSheet(rewrite: boolean) {
    if (
      rewrite &&
      !(await confirmHold({
        title: "Rewrite the sheet?",
        body: "It is filled again from the current winners. Anything the team changed in it is replaced.",
        action: "rewrite",
      }))
    ) {
      return;
    }
    setSheetError(null);
    const tab = window.open("", "_blank");
    // Keep a handle for navigation, but isolate the new tab from this page.
    if (tab) tab.opener = null;
    setBusy("sheet");
    try {
      const res = await fetch(api("/sheet"), {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ rewrite }),
      });
      const body = await res.json().catch(() => ({}));
      if (!res.ok || typeof body.url !== "string" || !body.url) {
        tab?.close();
        setSheetError(body.error ?? "Couldn't open the winners sheet.");
        return;
      }
      setSheet({
        url: body.url,
        rowCount: body.rowCount,
        syncedAt: body.syncedAt,
        raffleIds: body.raffleIds ?? [],
        missingRaffleIds: body.missingRaffleIds ?? [],
        stale: Boolean(body.stale),
      });
      if (body.failedEditors?.length) {
        setSheetError(
          `Sheet ready, but Google would not grant edit access to ${body.failedEditors.join(", ")}. Check the addresses in Settings → Google Sheets.`,
        );
      }
      if (tab && !tab.closed) tab.location.replace(body.url);
      router.refresh();
    } catch {
      tab?.close();
      setSheetError("Couldn't open the winners sheet. Try again.");
    } finally {
      setBusy(null);
    }
  }

  async function openReport(
    type: "addresses" | "full" | "winners" | "participants",
  ) {
    setSheetError(null);
    const tab = window.open("", "_blank");
    if (tab) tab.opener = null;
    setBusy(type);
    try {
      const res = await fetch(api("/export-sheet"), {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ type }),
      });
      const body = await res.json().catch(() => ({}));
      if (!res.ok || typeof body.url !== "string" || !body.url) {
        throw new Error(body.error ?? "Couldn't open the Google Sheet.");
      }
      if (body.failedEditors?.length) {
        setSheetError(
          `Sheet ready, but Google could not grant access to ${body.failedEditors.join(", ")}. Check Settings → Google Sheets.`,
        );
      }
      if (tab && !tab.closed) tab.location.replace(body.url);
      else setSheetError("Allow popups for this site, then try again.");
    } catch (error) {
      tab?.close();
      setSheetError(
        error instanceof Error
          ? error.message
          : "Couldn't open the Google Sheet. Try again.",
      );
    } finally {
      setBusy(null);
    }
  }

  async function endNow() {
    setBusy("end");
    setMsg(null);
    const res = await fetch(api(`/end`), { method: "POST" });
    setBusy(null);
    setMsg(
      res.ok
        ? "Ending now — the bot will draw winners in a few seconds."
        : "Failed to queue the end.",
    );
    router.refresh();
  }

  async function reroll() {
    const manual = mode === "manual";
    if (manual && (!winnerToReplace || !replacement)) return;
    const yes = await confirmHold(
      manual
        ? {
            title: `Replace ${winnerToReplace?.username} with ${replacement?.username}?`,
            body: `${winnerToReplace?.username} loses the win in raffle #${raffleId}.`,
            action: "replace",
          }
        : {
            title:
              mode === "all"
                ? "Draw every winner again?"
                : mode === "multiple"
                  ? `Draw ${count} winners again?`
                  : "Draw one winner again?",
            body: `The new draw replaces who won raffle #${raffleId}.`,
            action: "redraw",
          },
    );
    if (!yes) return;
    setBusy("reroll");
    setMsg(null);
    try {
      const res = await fetch(api("/reroll"), {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(
          manual
            ? { mode, winnerUserId, replacementUserId }
            : { mode, count: mode === "multiple" ? count : undefined },
        ),
      });
      const body = await res.json();
      if (!res.ok) {
        setMsg(body.error ?? "Couldn't queue the reroll.");
      } else {
        setWinnerUserId("");
        setReplacementUserId("");
      }
      router.refresh();
    } catch {
      setMsg("Couldn't queue the reroll.");
    } finally {
      setBusy(null);
    }
  }

  async function publishResults() {
    const yes = await confirmHold({
      title: "Publish the results?",
      body: "Winners get a message, the result is posted, and wallets and proof are sent out.",
      action: "publish",
      keep: "Not yet",
      danger: false,
    });
    if (!yes) return;
    setBusy("publish");
    setMsg(null);
    const res = await fetch(api("/publish-results"), { method: "POST" });
    const body = await res.json().catch(() => ({}));
    setBusy(null);
    setMsg(
      res.ok
        ? "Final results queued — the bot will publish them shortly."
        : (body.error ?? "Final results could not be queued."),
    );
    router.refresh();
  }

  async function repost() {
    setBusy("repost");
    setMsg(null);
    const res = await fetch(api("/repost"), { method: "POST" });
    const body = await res.json().catch(() => ({}));
    setBusy(null);
    setMsg(
      res.ok
        ? "Repost queued — the bot will publish it in a few seconds."
        : (body.error ?? "Couldn't queue the repost."),
    );
    router.refresh();
  }

  async function openTeamWalletModal(kind: "fill" | "release") {
    setTeamWalletModal(kind);
    setTeamWalletPreview(null);
    setTeamWalletError(null);
    setMsg(null);
    await loadTeamWalletPreview(null, null, true);
  }

  async function loadTeamWalletPreview(
    count: number | null,
    selectionMode: TeamWalletMode | null,
    closeOnError = false,
  ) {
    setTeamWalletPreviewLoading(true);
    setTeamWalletError(null);
    const search = new URLSearchParams();
    if (count !== null) search.set("count", String(count));
    if (selectionMode) search.set("selectionMode", selectionMode);
    const res = await fetch(
      api(`/team-wallets${search.size ? `?${search.toString()}` : ""}`),
    );
    const body = await res.json().catch(() => ({}));
    setTeamWalletPreviewLoading(false);
    if (!res.ok) {
      const error = body.error ?? "Couldn’t load your team wallets.";
      if (closeOnError) {
        setTeamWalletModal(null);
        setMsg(error);
      } else {
        setTeamWalletError(error);
      }
      return;
    }
    setTeamWalletPreview(body);
    setTeamWalletMode(body.selectionMode ?? "ROUND_ROBIN");
    setTeamWalletCount(body.selectedCount ?? 0);
  }

  async function confirmTeamWalletFill() {
    if (!teamWalletPreview) return;
    setBusy("team-wallets");
    setTeamWalletError(null);
    const res = await fetch(api("/team-wallets"), {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        selectionMode: teamWalletMode,
        count: teamWalletCount,
        wallets: teamWalletPreview.selectedWallets.map((wallet) => ({
          id: wallet.id,
          version: wallet.version,
        })),
      }),
    });
    const body = await res.json().catch(() => ({}));
    setBusy(null);
    if (!res.ok) {
      setTeamWalletError(body.error ?? "Team wallets could not be reserved.");
      return;
    }
    setTeamWalletModal(null);
    setMsg(
      body.selected
        ? `${body.selected} team wallet${body.selected === 1 ? "" : "s"} reserved. ${body.remaining} slot${body.remaining === 1 ? " remains" : "s remain"}.`
        : "This raffle already has all required wallets.",
    );
    router.refresh();
  }

  function updateTeamWalletCount(next: number) {
    if (
      !teamWalletPreview ||
      teamWalletPreview.maxSelectable === 0 ||
      !Number.isFinite(next)
    )
      return;
    setTeamWalletCount(
      Math.min(teamWalletPreview.maxSelectable, Math.max(1, next)),
    );
    setTeamWalletError(null);
  }

  async function confirmTeamWalletRelease() {
    setBusy("team-wallets");
    const res = await fetch(api("/team-wallets/release"), { method: "POST" });
    const body = await res.json().catch(() => ({}));
    setBusy(null);
    if (!res.ok) {
      setMsg(body.error ?? "Reserved wallets could not be released.");
      return;
    }
    setTeamWalletModal(null);
    setMsg(
      `${body.released} team wallet${body.released === 1 ? "" : "s"} released back to the pool.`,
    );
    router.refresh();
  }

  const canRepost = canEdit && status === "CANCELLED";
  const resultsPending = holdResults && !resultsPublishedAt;
  const canPublishResults =
    canEnd &&
    status === "ENDED" &&
    resultsPending &&
    !resultsPublishRequestedAt;
  const canShowTeamWalletFill =
    canFillTeamWallets && status === "ENDED" && !resultsPending;
  const canShowTeamWalletRelease =
    canReleaseTeamWallets && status === "CANCELLED";
  // Community winners plus every team wallet reserved or about to be. This can
  // exceed the raffle's spot count on purpose: spots are held back for the
  // team, so the pool's availability is the only real ceiling.
  const teamWalletTotal = teamWalletPreview
    ? teamWalletPreview.communityWallets +
      teamWalletPreview.teamWalletsReserved +
      (teamWalletModal === "fill" ? teamWalletCount : 0)
    : 0;
  const teamWalletPreviewIsCurrent = Boolean(
    teamWalletPreview &&
    teamWalletPreview.selectedCount === teamWalletCount &&
    teamWalletPreview.selectionMode === teamWalletMode,
  );
  const nothing =
    !canEnd &&
    !canPublishResults &&
    !canRepost &&
    !canReroll &&
    !canExportWallets &&
    !canExportReports &&
    !canShowTeamWalletFill &&
    !canShowTeamWalletRelease;
  if (nothing) return null;

  const canEndNow = canEnd && status !== "ENDED" && status !== "CANCELLED";
  // Winner sheets stay available early: a team may want the file set up first.
  const sheets = (
    [
      ["winners", "Winners"],
      ["full", "Winners and wallets"],
      ["addresses", "Addresses only"],
      ["participants", "Everyone who entered"],
    ] as const
  ).filter(([type]) =>
    type === "participants" ? canExportReports : canExportWallets,
  );

  return (
    <div className="space-y-8">
      {canPublishResults ||
      canRepost ||
      canEndNow ||
      canShowTeamWalletFill ||
      canShowTeamWalletRelease ? (
        <div className="space-y-2">
          {canPublishResults ? (
            <WorkButton
              className="kos-btn-primary min-h-12 w-full"
              onClick={() => void publishResults()}
              disabled={busy !== null || resultActionPending}
              busy={busy === "publish"}
              busyLabel="Publishing…"
            >
              Publish results
            </WorkButton>
          ) : null}
          {canRepost ? (
            <WorkButton
              className="kos-btn-primary min-h-12 w-full"
              onClick={repost}
              disabled={busy !== null}
              busy={busy === "repost"}
              busyLabel="Posting…"
            >
              Post it again
            </WorkButton>
          ) : null}
          {canEndNow ? (
            <HoldButton
              className="min-h-12 w-full"
              onConfirm={() => void endNow()}
              disabled={busy !== null}
              busy={busy === "end"}
              busyLabel="Ending…"
            >
              Hold to end now and draw winners
            </HoldButton>
          ) : null}
          {canShowTeamWalletFill ? (
            <button
              className="kos-btn min-h-12 w-full"
              onClick={() => void openTeamWalletModal("fill")}
              disabled={busy !== null}
            >
              Add team wallets
            </button>
          ) : null}
          {canShowTeamWalletRelease ? (
            <button
              className="kos-btn min-h-12 w-full"
              onClick={() => void openTeamWalletModal("release")}
              disabled={busy !== null}
            >
              Release team wallets
            </button>
          ) : null}
        </div>
      ) : null}

      {status === "ENDED" && resultsPending && resultsPublishRequestedAt ? (
        <p role="status" className="text-[15px] text-kos-warn">
          Publishing. Members see the results in a moment.
        </p>
      ) : null}
      {msg ? (
        <p role="status" className="text-[15px] text-kos-muted">
          {msg}
        </p>
      ) : null}

      {canReroll && status === "ENDED" ? (
        <section>
          <h2 className="text-lg font-semibold tracking-[-0.02em]">
            Change winners
          </h2>
          <div className="mt-3 space-y-3">
            <select
              aria-label="How to change winners"
              className="kos-input"
              value={mode}
              onChange={(e) => setMode(e.target.value as typeof mode)}
            >
              <option value="all">Draw everyone again</option>
              <option value="multiple">Draw some again</option>
              <option value="manual">Swap one winner</option>
            </select>
            {mode === "multiple" ? (
              <label className="block">
                <span className="kos-label">How many</span>
                <input
                  type="number"
                  min={1}
                  className="kos-input"
                  value={count}
                  onChange={(e) => setCount(Number(e.target.value))}
                />
              </label>
            ) : null}
            {mode === "manual" ? (
              <>
                <label className="block">
                  <span className="kos-label">Take out</span>
                  <select
                    className="kos-input"
                    value={winnerToReplace?.userId ?? ""}
                    onChange={(e) => setWinnerUserId(e.target.value)}
                  >
                    <option value="">Choose a winner</option>
                    {currentWinners.map((winner) => (
                      <option key={winner.userId} value={winner.userId}>
                        {winner.position}. {winner.username}
                      </option>
                    ))}
                  </select>
                </label>
                <div>
                  <label className="block">
                    <span className="kos-label">Put in</span>
                    <input
                      className="kos-input"
                      placeholder="Search entrants by name or ID"
                      maxLength={128}
                      value={entrantSearch}
                      onChange={(e) => {
                        setEntrantSearch(e.target.value);
                        setReplacementUserId("");
                      }}
                    />
                  </label>
                  <select
                    className="kos-input mt-2"
                    aria-label="Replacement entrant"
                    value={replacement?.userId ?? ""}
                    onChange={(e) => setReplacementUserId(e.target.value)}
                  >
                    <option value="">
                      {entrantError
                        ? "Couldn’t load entrants"
                        : !entrants
                          ? "Loading entrants…"
                          : entrants.length
                            ? "Choose an entrant"
                            : "No one matches"}
                    </option>
                    {entrants?.map((entrant) => (
                      <option key={entrant.userId} value={entrant.userId}>
                        {entrant.username}, {entrant.userId}
                      </option>
                    ))}
                  </select>
                  {entrantPage?.truncated ? (
                    <p className="mt-1.5 text-sm text-kos-muted">
                      Showing the first {entrants?.length}. Search to find
                      anyone else.
                    </p>
                  ) : null}
                </div>
              </>
            ) : null}
            <button
              className="kos-btn min-h-12 w-full"
              onClick={reroll}
              disabled={
                busy !== null ||
                resultActionPending ||
                (mode === "manual"
                  ? !winnerToReplace || !replacement
                  : currentWinners.length === 0)
              }
            >
              {busy === "reroll"
                ? "Sending…"
                : mode === "manual"
                  ? "Swap winner"
                  : "Draw again"}
            </button>
            {rerollRequestedAt ? (
              <p className="text-[15px] text-kos-muted" role="status">
                Changing winners. This page updates by itself.
              </p>
            ) : rerollError ? (
              <p className="text-[15px] text-kos-warn" role="status">
                The last change didn’t go through. {rerollError}
              </p>
            ) : null}
          </div>
        </section>
      ) : null}

      {sheets.length > 0 ? (
        <section>
          <h2 className="text-lg font-semibold tracking-[-0.02em]">
            Google Sheets
          </h2>
          {canExportWallets ? (
            <button
              className={`mt-3 min-h-12 w-full ${status === "ENDED" && !resultsPending ? "kos-btn-primary" : "kos-btn"}`}
              onClick={() => void openSheet(false)}
              disabled={busy !== null}
            >
              {busy === "sheet"
                ? sheet
                  ? "Opening…"
                  : "Building the sheet…"
                : sheet
                  ? "Open the winner sheet"
                  : "Make the winner sheet"}
            </button>
          ) : null}
          {canExportWallets && sheet ? (
            <div className="mt-2 text-sm text-kos-muted">
              <p>
                {sheet.rowCount}{" "}
                {sheet.rowCount === 1 ? "address" : "addresses"}
                {sheet.raffleIds.length > 1
                  ? ` from raffles ${sheet.raffleIds.map((id) => `#${id}`).join(" and ")}, GTD first`
                  : ""}
                , updated <LocalTime value={sheet.syncedAt} />
              </p>
              {sheet.stale || sheet.missingRaffleIds.length > 0 ? (
                <p className="mt-1 text-kos-warn">
                  {sheet.missingRaffleIds.length > 0
                    ? `${sheet.missingRaffleIds.length === 1 ? "Raffle" : "Raffles"} ${sheet.missingRaffleIds
                        .map((id) => `#${id}`)
                        .join(
                          ", ",
                        )} ${sheet.missingRaffleIds.length === 1 ? "was" : "were"} drawn after this sheet was made.`
                    : "Winners or wallets changed since this sheet was made."}
                </p>
              ) : null}
              <button
                className="kos-focus min-h-11 text-sm font-medium text-kos-fg underline underline-offset-4 disabled:opacity-50"
                onClick={() => void openSheet(true)}
                disabled={busy !== null}
              >
                {busy === "sheet"
                  ? "Working…"
                  : "Rewrite it from the current winners"}
              </button>
            </div>
          ) : null}
          {sheetError ? (
            <p role="alert" className="mt-2 text-sm text-kos-bad">
              {sheetError}
            </p>
          ) : null}
          <ul className="mt-3 border-b border-kos-border">
            {sheets.map(([type, label]) => (
              <li key={type} className="border-t border-kos-border">
                <button
                  className="kos-focus flex min-h-12 w-full items-center justify-between gap-3 text-left text-[15px] font-medium hover:text-kos-muted disabled:opacity-50"
                  disabled={busy !== null}
                  onClick={() => void openReport(type)}
                >
                  {label}
                  <span className="shrink-0 text-sm font-normal text-kos-muted">
                    {busy === type ? "Opening…" : "Open"}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {teamWalletModal
        ? // Outside the page: its fade-in would move a fixed window off screen.
          createPortal(
            <div
              role="dialog"
              aria-modal="true"
              aria-labelledby="team-wallet-modal-title"
              ref={walletWindow}
              tabIndex={-1}
              className="fixed inset-0 z-[150] flex items-end justify-center bg-black/70 p-3 outline-none sm:items-center sm:p-6"
              onMouseDown={(event) => {
                if (event.target === event.currentTarget && busy === null) {
                  setTeamWalletModal(null);
                }
              }}
            >
              <div className="max-h-[calc(100dvh-1.5rem)] w-full max-w-2xl overflow-y-auto border border-kos-border bg-kos-bg p-5 sm:p-6">
                <h2
                  id="team-wallet-modal-title"
                  className="text-2xl font-semibold tracking-[-0.03em]"
                >
                  {teamWalletModal === "fill"
                    ? "Add team wallets"
                    : "Release team wallets"}
                </h2>
                {!teamWalletPreview ? (
                  <div className="mt-4 text-[15px] text-kos-muted">
                    Checking which wallets are free…
                  </div>
                ) : (
                  <>
                    <dl className="mt-5 grid grid-cols-2 gap-x-6 gap-y-4 border-y border-kos-border py-4 sm:grid-cols-4">
                      {(
                        [
                          ["Spots", teamWalletPreview.requiredWallets],
                          ["From winners", teamWalletPreview.communityWallets],
                          [
                            "From the team",
                            teamWalletPreview.teamWalletsReserved +
                              (teamWalletModal === "fill"
                                ? teamWalletCount
                                : 0),
                          ],
                          ["Total", teamWalletTotal],
                        ] as const
                      ).map(([label, value]) => (
                        <div key={label}>
                          <dt className="text-sm text-kos-muted">{label}</dt>
                          <dd className="mt-0.5 text-2xl font-semibold tracking-[-0.03em] tabular-nums">
                            {value}
                          </dd>
                        </div>
                      ))}
                    </dl>

                    <p className="mt-3 text-sm text-kos-muted">
                      {teamWalletTotal > teamWalletPreview.requiredWallets
                        ? `${teamWalletTotal - teamWalletPreview.requiredWallets} more than the raffle’s ${teamWalletPreview.requiredWallets} spots. That’s normal when you hold spots back for the team.`
                        : teamWalletTotal === teamWalletPreview.requiredWallets
                          ? "Exactly one wallet for every spot."
                          : `${teamWalletPreview.requiredWallets - teamWalletTotal} of ${teamWalletPreview.requiredWallets} spots still have no wallet.`}
                    </p>

                    {teamWalletModal === "fill" ? (
                      <div className="mt-5 space-y-5">
                        <div>
                          <label
                            className="kos-label"
                            htmlFor="team-wallet-count"
                          >
                            Team wallets to add
                          </label>
                          <div className="grid grid-cols-[3rem_minmax(5rem,1fr)_3rem] gap-2 sm:max-w-xs">
                            <button
                              type="button"
                              className="kos-btn justify-center px-0 text-xl"
                              aria-label="Remove one team wallet"
                              disabled={
                                teamWalletPreviewLoading || teamWalletCount <= 1
                              }
                              onClick={() =>
                                updateTeamWalletCount(teamWalletCount - 1)
                              }
                            >
                              −
                            </button>
                            <input
                              id="team-wallet-count"
                              type="number"
                              className="kos-input text-center text-lg font-semibold"
                              min={teamWalletPreview.maxSelectable ? 1 : 0}
                              max={teamWalletPreview.maxSelectable}
                              disabled={teamWalletPreview.maxSelectable === 0}
                              value={teamWalletCount}
                              onChange={(event) =>
                                updateTeamWalletCount(
                                  Number(event.target.value),
                                )
                              }
                            />
                            <button
                              type="button"
                              className="kos-btn justify-center px-0 text-xl"
                              aria-label="Add one team wallet"
                              disabled={
                                teamWalletPreviewLoading ||
                                teamWalletCount >=
                                  teamWalletPreview.maxSelectable
                              }
                              onClick={() =>
                                updateTeamWalletCount(teamWalletCount + 1)
                              }
                            >
                              +
                            </button>
                          </div>
                        </div>

                        <div>
                          <label
                            className="kos-label"
                            htmlFor="team-wallet-mode"
                          >
                            How to choose them
                          </label>
                          <select
                            id="team-wallet-mode"
                            className="kos-input"
                            value={teamWalletMode}
                            onChange={(event) => {
                              setTeamWalletMode(
                                event.target.value as typeof teamWalletMode,
                              );
                              setTeamWalletError(null);
                            }}
                          >
                            <option value="ROUND_ROBIN">
                              Take turns between members
                            </option>
                            <option value="RANDOM">Random</option>
                            <option value="PRIORITY">Member priority</option>
                          </select>
                        </div>

                        <div className="border-y border-kos-border py-4">
                          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                            <div>
                              <div className="font-medium">
                                {teamWalletPreview.availableWallets} eligible
                                wallet
                                {teamWalletPreview.availableWallets === 1
                                  ? ""
                                  : "s"}{" "}
                                available
                              </div>
                              <p className="mt-1 text-sm text-kos-muted">
                                Leaves out winners’ own wallets, disabled
                                wallets and any already reserved or used here.
                              </p>
                            </div>
                            <button
                              type="button"
                              className="kos-btn shrink-0 justify-center"
                              disabled={
                                teamWalletPreviewLoading ||
                                teamWalletCount === 0
                              }
                              onClick={() =>
                                void loadTeamWalletPreview(
                                  teamWalletCount,
                                  teamWalletMode,
                                )
                              }
                            >
                              {teamWalletPreviewLoading
                                ? "Choosing…"
                                : teamWalletPreviewIsCurrent
                                  ? "Choose again"
                                  : "Show the selection"}
                            </button>
                          </div>
                          {teamWalletPreview.maxSelectable === 0 ? (
                            <p className="mt-3 text-sm text-kos-warn">
                              No eligible team wallets are available for this
                              raffle&apos;s chains right now.
                            </p>
                          ) : teamWalletPreview.maxSelectable <
                            teamWalletPreview.remainingWalletsNeeded ? (
                            <p className="mt-3 text-sm text-kos-warn">
                              Only {teamWalletPreview.maxSelectable} eligible
                              team wallet
                              {teamWalletPreview.maxSelectable === 1
                                ? " is"
                                : "s are"}{" "}
                              currently available, so that is the maximum for
                              this fill.
                            </p>
                          ) : null}
                        </div>

                        {teamWalletError ? (
                          <p role="alert" className="text-sm text-kos-bad">
                            {teamWalletError}
                          </p>
                        ) : null}

                        <div>
                          <div className="flex items-center justify-between gap-3">
                            <h3 className="font-semibold">Selected wallets</h3>
                            <span className="text-sm text-kos-muted">
                              {teamWalletCount} of{" "}
                              {teamWalletPreview.availableWallets}
                            </span>
                          </div>
                          {!teamWalletPreviewIsCurrent ? (
                            <p className="mt-1 text-sm text-kos-muted">
                              You changed the count or the way they’re chosen.
                              Show the selection again before you reserve.
                            </p>
                          ) : teamWalletPreview.selectedWallets.length ? (
                            <div className="mt-2 max-h-64 divide-y divide-kos-border overflow-y-auto border-y border-kos-border">
                              {teamWalletPreview.selectedWallets.map(
                                (wallet) => (
                                  <div
                                    key={wallet.id}
                                    className="flex items-center justify-between gap-3 py-2.5 text-sm"
                                  >
                                    <span
                                      className="min-w-0 truncate"
                                      title={wallet.address}
                                    >
                                      {shortWalletAddress(wallet.address)}
                                    </span>
                                    <span className="shrink-0 text-right text-kos-muted">
                                      {wallet.ownerName}
                                    </span>
                                  </div>
                                ),
                              )}
                            </div>
                          ) : null}
                        </div>
                      </div>
                    ) : (
                      <p className="mt-5 text-sm leading-6 text-kos-muted">
                        Wallets this cancelled raffle was holding go back to the
                        pool. The history stays.
                      </p>
                    )}

                    <div className="mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
                      <button
                        type="button"
                        className="kos-btn"
                        disabled={busy !== null}
                        onClick={() => setTeamWalletModal(null)}
                      >
                        Cancel
                      </button>
                      {teamWalletModal === "fill" ? (
                        <button
                          type="button"
                          className="kos-btn-primary"
                          disabled={
                            busy !== null ||
                            teamWalletPreviewLoading ||
                            teamWalletCount === 0 ||
                            !teamWalletPreviewIsCurrent
                          }
                          onClick={confirmTeamWalletFill}
                        >
                          {busy === "team-wallets"
                            ? "Reserving…"
                            : `Reserve ${teamWalletCount}`}
                        </button>
                      ) : (
                        <button
                          type="button"
                          className="kos-btn-primary"
                          disabled={
                            busy !== null ||
                            teamWalletPreview.teamWalletsReserved === 0
                          }
                          onClick={confirmTeamWalletRelease}
                        >
                          {busy === "team-wallets"
                            ? "Releasing…"
                            : `Release ${teamWalletPreview.teamWalletsReserved}`}
                        </button>
                      )}
                    </div>
                  </>
                )}
              </div>
            </div>,
            document.body,
          )
        : null}
    </div>
  );
}

function shortWalletAddress(address: string): string {
  return address.length > 18
    ? `${address.slice(0, 8)}…${address.slice(-8)}`
    : address;
}
