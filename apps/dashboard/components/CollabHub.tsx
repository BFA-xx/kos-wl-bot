"use client";

import { upload as uploadBlob } from "@vercel/blob/client";
import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useParams, useSearchParams } from "next/navigation";
import useSWR from "swr";
import { Segmented } from "./Segmented";
import { NewRaffleModal } from "./NewRaffleModal";
import { PartnerMark, RaffleBanner } from "./CollabMedia";
import { ImageDrop } from "./ImageDrop";
import {
  IconArrowDown,
  IconArrowUp,
  IconBack,
  IconCheck,
  IconClose,
  IconPlus,
} from "./icons";
import { useCan } from "@/lib/org-context";
import { PERMISSIONS } from "@/lib/permissions";
import { collaborationChainLabels } from "@/lib/collab-presentation";
import type { CollabStatus } from "@/lib/collab-shared";
import { confirmHold } from "@/components/live/HoldDialog";
import { WorkButton } from "@/components/live/WorkButton";
import { Loading } from "@/components/live/Handoff";
import { SearchField } from "@/components/live/SearchField";
import { usePop } from "@/components/live/usePop";
import { useWindowKeys } from "@/components/live/useWindowKeys";

const fetcher = (url: string) =>
  fetch(url).then(async (response) => {
    const body = await response.json().catch(() => ({}));
    if (!response.ok)
      throw new Error(body.error ?? "That didn’t load. Try again.");
    return body;
  });

interface Person {
  id: string;
  name: string;
  avatarUrl: string | null;
  role: string;
}

interface Attachment {
  id: string;
  name: string;
  mimeType: string | null;
  size: number | null;
}

interface CollabRow {
  id: string;
  projectName: string;
  status: CollabStatus;
  priority: string;
  submissionStatus: string;
  whitelistAllocation: number;
  fcfsSpots: number;
  documentUrl: string | null;
  requirements: string | null;
  assignedToId: string | null;
  exportedAt: string | null;
  hostAt: string | null;
  walletSubmissionDeadline: string | null;
  completedAt: string | null;
  createdAt: string;
  updatedAt: string;
  partner: {
    id: string;
    name: string;
    logoUrl: string | null;
    bannerUrl: string | null;
    websiteUrl: string | null;
    discordUrl: string | null;
    xUrl: string | null;
    bio: string | null;
    xVerified: boolean;
    chain: string | null;
    category: string | null;
  };
  tags: { tag: { id: string; name: string; color: string } }[];
  attachments: Attachment[];
  raffles: {
    raffle: {
      id: number;
      projectName: string;
      title: string;
      status: string;
      bannerUrl: string | null;
      spots: number;
      entryCount: number;
      endAt: string;
      walletChains: string[];
      proof: {
        messageLink: string | null;
        artifactsStoredAt: string | null;
      } | null;
      _count: { winners: number };
    };
  }[];
  walletProgress: {
    total: number;
    collected: number;
    submitted: number;
    rejected: number;
    remaining: number;
    percent: number;
  };
}

interface HubData {
  collaborations: CollabRow[];
  team: Person[];
  tags: { id: string; name: string; color: string }[];
  summary?: {
    active: number;
    hostingToday: number;
    waitingForWallets: number;
    readyForSubmission: number;
    completedAllTime: number;
    totalWlSpots: number;
    linkedRafflesAllTime: number;
    unlinkedRaffles: number;
  };
  analytics?: {
    total: number;
    successRate: number;
    averageCompletionDays: number;
    wlCollected: number;
    wlHosted: number;
    pendingSubmissions: number;
  };
}

type SheetStatus =
  | "IDEAS"
  | "NOT_STARTED"
  | "READY"
  | "HOSTING"
  | "HOSTED"
  | "WALLETS_SUBMITTED"
  | "COMPLETED"
  | "CANCELLED";

const SHEET_STATUSES: SheetStatus[] = [
  "IDEAS",
  "NOT_STARTED",
  "READY",
  "HOSTING",
  "HOSTED",
  "WALLETS_SUBMITTED",
  "COMPLETED",
  "CANCELLED",
];

const STATUS_LABELS: Record<SheetStatus, string> = {
  IDEAS: "Ideas",
  NOT_STARTED: "Not started",
  READY: "Ready",
  HOSTING: "Hosting",
  HOSTED: "Hosted",
  WALLETS_SUBMITTED: "Wallets sent",
  COMPLETED: "Completed",
  CANCELLED: "Cancelled",
};

const STATUS_CANONICAL: Record<SheetStatus, CollabStatus> = {
  IDEAS: "LEAD",
  NOT_STARTED: "REACHED_OUT",
  READY: "CONFIRMED",
  HOSTING: "HOSTING",
  HOSTED: "COLLECTING_WALLETS",
  WALLETS_SUBMITTED: "SUBMITTED",
  COMPLETED: "COMPLETED",
  CANCELLED: "CANCELLED",
};

function sheetStatus(status: CollabStatus): SheetStatus {
  if (status === "LEAD") return "IDEAS";
  if (status === "REACHED_OUT" || status === "NEGOTIATING")
    return "NOT_STARTED";
  if (status === "CONFIRMED" || status === "SCHEDULED") return "READY";
  if (status === "HOSTING") return "HOSTING";
  if (status === "COLLECTING_WALLETS" || status === "READY_FOR_SUBMISSION")
    return "HOSTED";
  if (status === "SUBMITTED") return "WALLETS_SUBMITTED";
  if (status === "COMPLETED") return "COMPLETED";
  return "CANCELLED";
}

/** Only the statuses that need someone, or are over, get a colour. */
function statusTone(status: SheetStatus): string {
  if (status === "HOSTING") return "text-kos-ok";
  if (status === "HOSTED") return "text-kos-warn";
  if (status === "COMPLETED" || status === "CANCELLED") return "text-kos-muted";
  return "text-kos-fg";
}

function hostname(value: string): string {
  try {
    return new URL(value).hostname.replace(/^www\./, "");
  } catch {
    return "Open link";
  }
}

function escapeCsv(value: unknown): string {
  const text = String(value ?? "");
  return /[",\n]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text;
}

type SortKey =
  | "projectName"
  | "gtd"
  | "fcfs"
  | "host"
  | "status"
  | "winners"
  | "createdAt";

interface DraftRow {
  projectName: string;
  xUrl: string;
  logoUrl: string;
  bannerUrl: string;
  websiteUrl: string;
  bio: string;
  xVerified: boolean;
  discordUrl: string;
  documentUrl: string;
  gtd: number;
  fcfs: number;
  assignedToId: string;
  hostAt: string;
  status: SheetStatus;
  notes: string;
}

const EMPTY_DRAFT: DraftRow = {
  projectName: "",
  xUrl: "",
  logoUrl: "",
  bannerUrl: "",
  websiteUrl: "",
  bio: "",
  xVerified: false,
  discordUrl: "",
  documentUrl: "",
  gtd: 0,
  fcfs: 0,
  assignedToId: "",
  hostAt: "",
  status: "NOT_STARTED",
  notes: "",
};

type View = "TABLE" | "BOARD" | "CALENDAR";
type CalendarMode = "MONTH" | "WEEK" | "AGENDA";
type ColumnKey =
  | "project"
  | "x"
  | "discord"
  | "document"
  | "gtd"
  | "fcfs"
  | "host"
  | "status"
  | "winners"
  | "wallet"
  | "notes"
  | "hosting";

const COLUMNS: Record<
  ColumnKey,
  { label: string; width: number; sort?: SortKey }
> = {
  project: { label: "Project", width: 250, sort: "projectName" },
  status: { label: "Status", width: 155, sort: "status" },
  gtd: { label: "GTD", width: 72, sort: "gtd" },
  fcfs: { label: "FCFS", width: 72, sort: "fcfs" },
  host: { label: "Host", width: 145, sort: "host" },
  hosting: { label: "Hosting date", width: 165 },
  winners: { label: "Winners", width: 170, sort: "winners" },
  wallet: { label: "Wallets", width: 180 },
  notes: { label: "Notes", width: 240 },
  x: { label: "X", width: 170 },
  discord: { label: "Discord", width: 170 },
  document: { label: "Document", width: 210 },
};
const COLUMN_ORDER = Object.keys(COLUMNS) as ColumnKey[];
const DEFAULT_COLUMN_WIDTHS = Object.fromEntries(
  COLUMN_ORDER.map((column) => [column, COLUMNS[column].width]),
) as Record<ColumnKey, number>;
const ACTIONS_WIDTH = 160;

interface XProfileMetadata {
  displayName: string;
  username: string;
  avatarUrl: string | null;
  bannerUrl: string | null;
  bio: string | null;
  websiteUrl: string | null;
  verified: boolean;
  profileUrl: string;
}

const BOARD_COLUMNS: {
  id: string;
  label: string;
  status: CollabStatus;
}[] = [
  {
    id: "NOT_STARTED",
    label: "Not started",
    status: "REACHED_OUT",
  },
  {
    id: "HOSTING",
    label: "Hosting",
    status: "HOSTING",
  },
  {
    id: "HOSTED",
    label: "Hosted",
    status: "COLLECTING_WALLETS",
  },
  {
    id: "WALLETS_SUBMITTED",
    label: "Wallets sent",
    status: "SUBMITTED",
  },
  {
    id: "COMPLETED",
    label: "Completed",
    status: "COMPLETED",
  },
];

function boardColumn(status: CollabStatus): string | null {
  const visible = sheetStatus(status);
  if (visible === "IDEAS" || visible === "NOT_STARTED" || visible === "READY")
    return "NOT_STARTED";
  if (visible === "HOSTING") return "HOSTING";
  if (visible === "HOSTED") return "HOSTED";
  if (visible === "WALLETS_SUBMITTED") return "WALLETS_SUBMITTED";
  if (visible === "COMPLETED") return "COMPLETED";
  return null;
}

function projectBanner(row: CollabRow): string | null {
  if (row.partner.bannerUrl) return row.partner.bannerUrl;
  const raffle = [...row.raffles].sort(
    (left, right) =>
      new Date(right.raffle.endAt).getTime() -
      new Date(left.raffle.endAt).getTime(),
  )[0];
  return raffle?.raffle.bannerUrl ?? null;
}

function xUsername(value: string | null): string | null {
  if (!value) return null;
  try {
    return new URL(value).pathname.split("/").filter(Boolean)[0] ?? null;
  } catch {
    return value.replace(/^@/u, "") || null;
  }
}

export function CollabHub() {
  const { org } = useParams<{ org: string }>();
  const canCreate = useCan(PERMISSIONS.COLLAB_CREATE);
  const canEdit = useCan(PERMISSIONS.COLLAB_EDIT);
  const canAssign = useCan(PERMISSIONS.COLLAB_ASSIGN);
  const canArchive = useCan(PERMISSIONS.COLLAB_ARCHIVE);
  const canExport = useCan(PERMISSIONS.COLLAB_EXPORT);
  const canCreateRaffle = useCan(PERMISSIONS.RAFFLE_CREATE);
  const { data, error, isLoading, mutate } = useSWR<HubData>(
    `/api/${org}/collaborations?sort=createdAt&direction=desc`,
    fetcher,
  );
  const asked = useSearchParams().get("q") ?? "";
  const [search, setSearch] = useState(asked);
  const [statusFilter, setStatusFilter] = useState("");
  const [hostFilter, setHostFilter] = useState("");
  const [projectFilter, setProjectFilter] = useState("");
  const [tagFilter, setTagFilter] = useState("");
  const [dateFilter, setDateFilter] = useState("");
  const [sortKey, setSortKey] = useState<SortKey>("createdAt");
  const [sortDirection, setSortDirection] = useState<"asc" | "desc">("desc");
  const [view, setView] = useState<View>("TABLE");
  const [calendarMode, setCalendarMode] = useState<CalendarMode>("MONTH");
  const [calendarDate, setCalendarDate] = useState(() => new Date());
  const [columnWidths, setColumnWidths] = useState(DEFAULT_COLUMN_WIDTHS);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [adding, setAdding] = useState(false);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [draft, setDraft] = useState<DraftRow>(EMPTY_DRAFT);
  const [busy, setBusy] = useState<string | null>(null);
  const [uploading, setUploading] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [raffleRow, setRaffleRow] = useState<CollabRow | null>(null);
  const [brandingRow, setBrandingRow] = useState<CollabRow | null>(null);
  const searchRef = useRef<HTMLInputElement>(null);

  // The team search box can send a new search while this page is open.
  useEffect(() => setSearch(asked), [asked]);

  useEffect(() => {
    const saved = window.localStorage.getItem(
      `kos-collab-view:${org}`,
    ) as View | null;
    if (saved && ["TABLE", "BOARD", "CALENDAR"].includes(saved)) {
      setView(saved);
    }
    const onKeyDown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      const typing = ["INPUT", "TEXTAREA", "SELECT"].includes(
        target?.tagName ?? "",
      );
      if (event.key === "/" && !typing) {
        event.preventDefault();
        searchRef.current?.focus();
      }
      if (event.key.toLowerCase() === "n" && !typing && canCreate) {
        event.preventDefault();
        setAdding(true);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [canCreate, org]);

  const teamById = useMemo(
    () => new Map((data?.team ?? []).map((person) => [person.id, person])),
    [data?.team],
  );

  const projects = useMemo(
    () =>
      [
        ...new Set((data?.collaborations ?? []).map((row) => row.projectName)),
      ].sort((a, b) => a.localeCompare(b)),
    [data?.collaborations],
  );

  const rows = useMemo(() => {
    const normalized = search.trim().toLocaleLowerCase();
    return [...(data?.collaborations ?? [])]
      .filter((row) => {
        const visibleStatus = sheetStatus(row.status);
        const host = row.assignedToId
          ? (teamById.get(row.assignedToId)?.name ?? "")
          : "";
        const searchable = [
          row.projectName,
          row.partner.name,
          row.partner.xUrl,
          row.partner.websiteUrl,
          row.partner.bio,
          row.partner.discordUrl,
          row.documentUrl,
          row.requirements,
          host,
          ...row.tags.map(({ tag }) => tag.name),
        ]
          .filter(Boolean)
          .join(" ")
          .toLocaleLowerCase();
        return (
          (!normalized || searchable.includes(normalized)) &&
          (!statusFilter || visibleStatus === statusFilter) &&
          (!hostFilter || row.assignedToId === hostFilter) &&
          (!projectFilter || row.projectName === projectFilter) &&
          (!tagFilter || row.tags.some(({ tag }) => tag.id === tagFilter)) &&
          (!dateFilter || row.createdAt.slice(0, 10) === dateFilter)
        );
      })
      .sort((a, b) => {
        const hostName = (row: CollabRow) =>
          row.assignedToId ? (teamById.get(row.assignedToId)?.name ?? "") : "";
        const winners = (row: CollabRow) =>
          row.raffles.reduce(
            (total, link) => total + link.raffle._count.winners,
            0,
          );
        const value = (row: CollabRow): string | number => {
          if (sortKey === "projectName") return row.projectName.toLowerCase();
          if (sortKey === "gtd") return row.whitelistAllocation;
          if (sortKey === "fcfs") return row.fcfsSpots;
          if (sortKey === "host") return hostName(row).toLowerCase();
          if (sortKey === "status")
            return SHEET_STATUSES.indexOf(sheetStatus(row.status));
          if (sortKey === "winners") return winners(row);
          return new Date(row.createdAt).getTime();
        };
        const av = value(a);
        const bv = value(b);
        const result = av < bv ? -1 : av > bv ? 1 : 0;
        return sortDirection === "asc" ? result : -result;
      });
  }, [
    data?.collaborations,
    dateFilter,
    hostFilter,
    projectFilter,
    search,
    sortDirection,
    sortKey,
    statusFilter,
    tagFilter,
    teamById,
  ]);

  const metrics = useMemo(() => {
    const all = data?.collaborations ?? [];
    return {
      total: all.length,
      hosting: all.filter((row) => sheetStatus(row.status) === "HOSTING")
        .length,
      hosted: all.filter((row) => sheetStatus(row.status) === "HOSTED").length,
      completed: all.filter((row) => sheetStatus(row.status) === "COMPLETED")
        .length,
      totalSpots: all.reduce(
        (total, row) =>
          total + row.whitelistAllocation + Math.max(0, row.fcfsSpots),
        0,
      ),
      averageDays: data?.analytics?.averageCompletionDays ?? 0,
    };
  }, [data?.analytics?.averageCompletionDays, data?.collaborations]);

  function changeView(next: View) {
    setView(next);
    window.localStorage.setItem(`kos-collab-view:${org}`, next);
  }

  function startColumnResize(
    column: ColumnKey,
    event: React.PointerEvent<HTMLButtonElement>,
  ) {
    event.preventDefault();
    event.stopPropagation();
    const startX = event.clientX;
    const startWidth = columnWidths[column];
    const onMove = (moveEvent: PointerEvent) => {
      const next = Math.max(
        column === "project" ? 200 : 72,
        Math.min(520, startWidth + moveEvent.clientX - startX),
      );
      setColumnWidths((current) => ({ ...current, [column]: next }));
    };
    const onEnd = () => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onEnd);
    };
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onEnd);
  }

  function toggleSort(key: SortKey) {
    if (sortKey === key) {
      setSortDirection((current) => (current === "asc" ? "desc" : "asc"));
    } else {
      setSortKey(key);
      setSortDirection("asc");
    }
  }

  function toggleSelected(id: string) {
    setSelected((current) => {
      const next = new Set(current);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  function toggleAll() {
    setSelected((current) =>
      rows.length && rows.every((row) => current.has(row.id))
        ? new Set()
        : new Set(rows.map((row) => row.id)),
    );
  }

  async function updateRow(row: CollabRow, patch: Record<string, unknown>) {
    if (!canEdit) return;
    setBusy(row.id);
    setMessage(null);
    const previous = data;
    await mutate(
      (current) =>
        current
          ? {
              ...current,
              collaborations: current.collaborations.map((item) =>
                item.id === row.id
                  ? ({ ...item, ...patch } as CollabRow)
                  : item,
              ),
            }
          : current,
      false,
    );
    const response = await fetch(`/api/${org}/collaborations/${row.id}`, {
      method: "PATCH",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(patch),
    });
    const body = await response.json().catch(() => ({}));
    if (!response.ok) {
      setMessage(body.error ?? "Couldn’t save that change.");
      await mutate(previous, false);
    } else {
      await mutate();
    }
    setBusy(null);
  }

  async function createRow() {
    if (!draft.projectName.trim() && !draft.xUrl.trim()) {
      setMessage("Add a project name or paste its X profile.");
      return;
    }
    setBusy("new");
    setMessage(null);
    const response = await fetch(`/api/${org}/collaborations`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        projectName: draft.projectName,
        xUrl: draft.xUrl,
        logoUrl: draft.logoUrl,
        bannerUrl: draft.bannerUrl,
        websiteUrl: draft.websiteUrl,
        discordUrl: draft.discordUrl,
        documentUrl: draft.documentUrl,
        whitelistAllocation: Number(draft.gtd),
        fcfsSpots: Number(draft.fcfs),
        assignedToId: draft.assignedToId || null,
        status: STATUS_CANONICAL[draft.status],
        requirements: draft.notes,
        hostAt: draft.hostAt
          ? new Date(`${draft.hostAt}T12:00:00`).toISOString()
          : null,
      }),
    });
    const body = await response.json().catch(() => ({}));
    if (!response.ok) {
      setMessage(body.error ?? "Couldn’t add that collab.");
    } else {
      setDraft(EMPTY_DRAFT);
      setAdding(false);
      setMessage("Collab added.");
      await mutate();
    }
    setBusy(null);
  }

  async function duplicateRow(row: CollabRow) {
    setBusy(row.id);
    const response = await fetch(`/api/${org}/collaborations/${row.id}`, {
      method: "POST",
    });
    const body = await response.json().catch(() => ({}));
    if (!response.ok) setMessage(body.error ?? "Couldn’t duplicate it.");
    else setMessage(`${row.projectName} duplicated.`);
    await mutate();
    setBusy(null);
  }

  async function archiveRow(row: CollabRow) {
    setBusy(row.id);
    const response = await fetch(`/api/${org}/collaborations/${row.id}`, {
      method: "DELETE",
    });
    const body = await response.json().catch(() => ({}));
    if (!response.ok) setMessage(body.error ?? "Couldn’t archive it.");
    else setMessage(`${row.projectName} archived.`);
    await mutate();
    setBusy(null);
  }

  async function deleteRow(row: CollabRow) {
    const yes = await confirmHold({
      title: `Delete ${row.projectName} for good?`,
      body: "Its raffles stay, but this collab can’t be brought back.",
      action: "delete",
    });
    if (!yes) return;
    setBusy(row.id);
    const response = await fetch(
      `/api/${org}/collaborations/${row.id}?permanent=1`,
      { method: "DELETE" },
    );
    const body = await response.json().catch(() => ({}));
    if (!response.ok) setMessage(body.error ?? "Couldn’t delete it.");
    else setMessage(`${row.projectName} deleted.`);
    await mutate();
    setBusy(null);
  }

  async function bulkAction(
    action: "archive" | "delete" | "assign" | "status",
    value?: string,
  ) {
    const ids = [...selected];
    if (!ids.length) return;
    if (
      action === "delete" &&
      !(await confirmHold({
        title: `Delete ${ids.length} ${ids.length === 1 ? "collab" : "collabs"} for good?`,
        body: "This can’t be undone.",
        action: "delete",
      }))
    )
      return;
    setBusy("bulk");
    const response = await fetch(`/api/${org}/collaborations/bulk`, {
      method: "PATCH",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        ids,
        action,
        ...(action === "assign" ? { assignedToId: value } : {}),
        ...(action === "status" && value
          ? { status: STATUS_CANONICAL[value as SheetStatus] }
          : {}),
      }),
    });
    const body = await response.json().catch(() => ({}));
    if (!response.ok)
      setMessage(body.error ?? "Couldn’t change those collabs.");
    else {
      setMessage(
        `${body.count} ${body.count === 1 ? "collab" : "collabs"} updated.`,
      );
      setSelected(new Set());
      await mutate();
    }
    setBusy(null);
  }

  function exportSelected() {
    const chosen = (data?.collaborations ?? []).filter((row) =>
      selected.has(row.id),
    );
    if (!chosen.length) return;
    const header = [
      "Project",
      "Project X Link",
      "Discord Invite",
      "Collab Document",
      "GTD Spots",
      "FCFS Spots",
      "Host",
      "Status",
      "Winners",
      "Wallet Export",
      "Notes",
      "Hosting Date",
    ];
    const lines = chosen.map((row) => {
      const winners = row.raffles.reduce(
        (total, link) => total + link.raffle._count.winners,
        0,
      );
      const walletState = row.exportedAt
        ? "Exported"
        : row.walletProgress.collected > 0
          ? "Ready"
          : "Pending";
      return [
        row.projectName,
        row.partner.xUrl,
        row.partner.discordUrl,
        row.documentUrl,
        row.whitelistAllocation,
        row.fcfsSpots,
        row.assignedToId ? teamById.get(row.assignedToId)?.name : "",
        STATUS_LABELS[sheetStatus(row.status)],
        winners,
        walletState,
        row.requirements,
        row.hostAt,
      ]
        .map(escapeCsv)
        .join(",");
    });
    const blob = new Blob(
      [[header.map(escapeCsv).join(","), ...lines].join("\n")],
      { type: "text/csv;charset=utf-8" },
    );
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = `KOS-collabs-${new Date().toISOString().slice(0, 10)}.csv`;
    anchor.click();
    URL.revokeObjectURL(url);
  }

  async function uploadDocument(row: CollabRow, file?: File) {
    if (!file) return;
    if (file.size > 15 * 1024 * 1024) {
      setMessage("Files must be 15 MB or smaller.");
      return;
    }
    setUploading(row.id);
    setMessage(null);
    const safeName =
      file.name.replace(/[^a-z0-9._-]+/gi, "-").slice(-100) || "file";
    try {
      const blob = await uploadBlob(
        `orgs/${org}/collaborations/${row.id}/${Date.now()}-${safeName}`,
        file,
        {
          access: "private",
          handleUploadUrl: `/api/${org}/collaborations/${row.id}/attachments`,
          contentType: file.type,
          multipart: file.size > 5 * 1024 * 1024,
        },
      );
      const response = await fetch(
        `/api/${org}/collaborations/${row.id}/attachments`,
        {
          method: "PUT",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ url: blob.url, name: file.name }),
        },
      );
      const body = await response.json().catch(() => ({}));
      if (!response.ok)
        throw new Error(body.error ?? "That didn’t upload. Try again.");
      setMessage(`${file.name} attached.`);
      await mutate();
    } catch (uploadError) {
      setMessage(
        uploadError instanceof Error
          ? uploadError.message
          : "That didn’t upload. Try again.",
      );
    } finally {
      setUploading(null);
    }
  }

  const allVisibleSelected =
    rows.length > 0 && rows.every((row) => selected.has(row.id));
  const activeFilters = [
    statusFilter,
    hostFilter,
    projectFilter,
    dateFilter,
    tagFilter,
  ].filter(Boolean).length;

  function clearFilters() {
    setSearch("");
    setStatusFilter("");
    setHostFilter("");
    setProjectFilter("");
    setDateFilter("");
    setTagFilter("");
  }

  const rowProps = (row: CollabRow): RowProps => ({
    row,
    org,
    host: row.assignedToId ? (teamById.get(row.assignedToId) ?? null) : null,
    selected: selected.has(row.id),
    busy: busy === row.id,
    canEdit,
    canCreate,
    canArchive,
    canExport,
    canCreateRaffle,
    onSelect: () => toggleSelected(row.id),
    onUpdate: (patch) => void updateRow(row, patch),
    onCreateRaffle: () => setRaffleRow(row),
    onEditBranding: () => setBrandingRow(row),
    onDuplicate: () => void duplicateRow(row),
    onArchive: () => void archiveRow(row),
    onDelete: () => void deleteRow(row),
    onWalletExported: () => window.setTimeout(() => void mutate(), 1200),
  });

  const header = { active: sortKey, direction: sortDirection };

  return (
    <div data-testid="collab-hub-workspace" className="min-w-0 pb-10">
      <header className="flex flex-wrap items-center gap-3">
        <h1 className="mr-auto text-3xl font-semibold tracking-[-0.04em] sm:text-4xl">
          Collab Hub
        </h1>
        <ViewSwitcher value={view} onChange={changeView} />
        {canCreate ? (
          <button
            className="kos-btn-primary kos-focus min-h-11 w-full whitespace-nowrap sm:w-auto"
            onClick={() => setAdding(true)}
          >
            <IconPlus strokeWidth={2.25} /> Add collab
          </button>
        ) : null}
      </header>

      <div className="mt-6 grid grid-cols-2 gap-x-6 gap-y-4 border-y border-kos-border py-4 sm:grid-cols-3 lg:grid-cols-6">
        {(
          [
            ["All collabs", metrics.total, ""],
            ["Hosting now", metrics.hosting, "HOSTING"],
            ["Waiting for wallets", metrics.hosted, "HOSTED"],
            ["Completed", metrics.completed, "COMPLETED"],
          ] as const
        ).map(([label, value, status]) => (
          <button
            key={label}
            type="button"
            aria-pressed={statusFilter === status}
            onClick={() => setStatusFilter(status)}
            className="kos-focus group rounded-lg text-left"
          >
            <span
              className={`block text-sm underline-offset-4 group-hover:underline ${
                statusFilter === status
                  ? "text-kos-fg underline"
                  : "text-kos-muted"
              }`}
            >
              {label}
            </span>
            <span className="mt-1 block text-2xl font-semibold tracking-[-0.03em] tabular-nums">
              {data ? value.toLocaleString("en-US") : "–"}
            </span>
          </button>
        ))}
        {(
          [
            ["Spots in total", metrics.totalSpots.toLocaleString("en-US")],
            [
              "Average to finish",
              `${metrics.averageDays} ${metrics.averageDays === 1 ? "day" : "days"}`,
            ],
          ] as const
        ).map(([label, value]) => (
          <div key={label}>
            <span className="block text-sm text-kos-muted">{label}</span>
            <span className="mt-1 block text-2xl font-semibold tracking-[-0.03em] tabular-nums">
              {data ? value : "–"}
            </span>
          </div>
        ))}
      </div>

      <section
        data-testid="collab-controls"
        aria-label="Find collabs"
        className="mt-5"
      >
        <div className="flex gap-2">
          <SearchField
            ref={searchRef}
            pageSearch
            label="Search collabs"
            placeholder="Project, X handle or host"
            value={search}
            onChange={setSearch}
          />
          <button
            type="button"
            className="kos-btn kos-focus min-h-11 whitespace-nowrap"
            aria-expanded={filtersOpen}
            onClick={() => setFiltersOpen((open) => !open)}
          >
            Filters{activeFilters ? ` (${activeFilters})` : ""}
          </button>
        </div>
        {filtersOpen ? (
          <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
            <label>
              <span className="kos-label">Status</span>
              <select
                className="kos-input"
                value={statusFilter}
                onChange={(event) => setStatusFilter(event.target.value)}
              >
                <option value="">Any status</option>
                {SHEET_STATUSES.map((item) => (
                  <option key={item} value={item}>
                    {STATUS_LABELS[item]}
                  </option>
                ))}
              </select>
            </label>
            <label>
              <span className="kos-label">Host</span>
              <select
                className="kos-input"
                value={hostFilter}
                onChange={(event) => setHostFilter(event.target.value)}
              >
                <option value="">Anyone</option>
                {(data?.team ?? []).map((person) => (
                  <option key={person.id} value={person.id}>
                    {person.name}
                  </option>
                ))}
              </select>
            </label>
            <label>
              <span className="kos-label">Project</span>
              <select
                className="kos-input"
                value={projectFilter}
                onChange={(event) => setProjectFilter(event.target.value)}
              >
                <option value="">Any project</option>
                {projects.map((project) => (
                  <option key={project} value={project}>
                    {project}
                  </option>
                ))}
              </select>
            </label>
            <label>
              <span className="kos-label">Tag</span>
              <select
                className="kos-input"
                value={tagFilter}
                onChange={(event) => setTagFilter(event.target.value)}
              >
                <option value="">Any tag</option>
                {(data?.tags ?? []).map((tag) => (
                  <option key={tag.id} value={tag.id}>
                    {tag.name}
                  </option>
                ))}
              </select>
            </label>
            <label>
              <span className="kos-label">Date added</span>
              <input
                type="date"
                className="kos-input"
                value={dateFilter}
                onChange={(event) => setDateFilter(event.target.value)}
              />
            </label>
          </div>
        ) : null}
        {data && (activeFilters || search.trim()) ? (
          <p className="mt-2 text-sm text-kos-muted">
            Showing {rows.length} of {data.collaborations.length}.{" "}
            <button
              type="button"
              className="kos-focus min-h-9 font-medium text-kos-fg underline underline-offset-4"
              onClick={clearFilters}
            >
              Show all
            </button>
          </p>
        ) : null}
      </section>

      {message ? (
        <div
          role="status"
          className="mt-4 flex items-center justify-between gap-4 border-l-4 border-kos-primary bg-kos-card py-1 pl-4 pr-1 text-[15px]"
        >
          <span className="py-2">{message}</span>
          <button
            className="kos-focus flex h-11 w-11 shrink-0 items-center justify-center text-kos-muted hover:text-kos-fg"
            onClick={() => setMessage(null)}
            aria-label="Dismiss message"
          >
            <IconClose className="h-4 w-4" />
          </button>
        </div>
      ) : null}

      {adding ? (
        <NewCollabForm
          draft={draft}
          org={org}
          team={data?.team ?? []}
          canAssign={canAssign}
          busy={busy === "new"}
          onChange={(patch) =>
            setDraft((current) => ({ ...current, ...patch }))
          }
          onSave={createRow}
          onCancel={() => {
            setDraft(EMPTY_DRAFT);
            setAdding(false);
          }}
        />
      ) : null}

      {selected.size ? (
        <BulkBar
          count={selected.size}
          team={data?.team ?? []}
          canEdit={canEdit}
          canAssign={canAssign}
          canArchive={canArchive}
          busy={busy === "bulk"}
          onStatus={(value) => bulkAction("status", value)}
          onAssign={(value) => bulkAction("assign", value)}
          onExport={exportSelected}
          onArchive={() => bulkAction("archive")}
          onDelete={() => bulkAction("delete")}
          onClear={() => setSelected(new Set())}
        />
      ) : null}

      <div className="mt-6">
        {isLoading ? (
          <Loading label="Loading collabs" rows={7} art />
        ) : error ? (
          <p role="alert" className="text-[15px] text-kos-bad">
            {error.message || "Couldn’t load your collabs."}
          </p>
        ) : view === "BOARD" ? (
          <BoardView
            rows={rows}
            org={org}
            canEdit={canEdit}
            teamById={teamById}
            onMove={(row, status) => updateRow(row, { status })}
          />
        ) : view === "CALENDAR" ? (
          <CalendarView
            rows={rows}
            org={org}
            mode={calendarMode}
            date={calendarDate}
            onModeChange={setCalendarMode}
            onDateChange={setCalendarDate}
          />
        ) : !rows.length ? (
          <p className="text-[15px] text-kos-muted">
            {data?.collaborations.length
              ? "Nothing matches that search."
              : canCreate
                ? "No collabs yet. Add the first one and it shows up here."
                : "No collabs yet."}
          </p>
        ) : (
          <>
            {/* A sheet of 12 columns can't fit a phone, so list the projects. */}
            <ul className="border-b border-kos-border md:hidden">
              {rows.map((row) => (
                <CollabListRow key={row.id} {...rowProps(row)} />
              ))}
            </ul>
            <div className="isolate hidden max-h-[calc(100dvh-120px)] overflow-auto overscroll-x-contain border-y border-kos-border bg-kos-bg md:block">
              <table
                className="w-full table-fixed border-separate border-spacing-0 text-left text-sm"
                style={{
                  minWidth:
                    44 +
                    ACTIONS_WIDTH +
                    Object.values(columnWidths).reduce(
                      (total, width) => total + width,
                      0,
                    ),
                }}
              >
                <colgroup>
                  <col className="w-11" />
                  {COLUMN_ORDER.map((column) => (
                    <col key={column} style={{ width: columnWidths[column] }} />
                  ))}
                  <col style={{ width: ACTIONS_WIDTH }} />
                </colgroup>
                <thead className="sticky top-0 z-30 bg-kos-bg text-sm text-kos-muted">
                  <tr>
                    <th className="sticky left-0 z-40 border-b border-kos-border bg-kos-bg px-3 py-3">
                      <input
                        type="checkbox"
                        checked={allVisibleSelected}
                        onChange={toggleAll}
                        aria-label="Select every collab shown"
                      />
                    </th>
                    {COLUMN_ORDER.map((column) => (
                      <ColumnHeader
                        key={column}
                        column={column}
                        {...header}
                        onSort={toggleSort}
                        onResize={startColumnResize}
                      />
                    ))}
                    <th className="sticky right-0 z-40 border-b border-l border-kos-border bg-kos-bg px-4 py-3 font-medium">
                      Raffle
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((row) => (
                    <CollabTableRow
                      key={row.id}
                      {...rowProps(row)}
                      team={data?.team ?? []}
                      uploading={uploading === row.id}
                      canAssign={canAssign}
                      onUpload={(file) => void uploadDocument(row, file)}
                    />
                  ))}
                </tbody>
              </table>
            </div>
            {canEdit ? (
              <p className="mt-3 hidden text-sm text-kos-muted md:block">
                Click any cell to change it. Enter saves, Escape cancels.
              </p>
            ) : null}
          </>
        )}
      </div>

      {raffleRow ? (
        <NewRaffleModal
          onClose={() => setRaffleRow(null)}
          collaborationId={raffleRow.id}
          prefill={{
            projectName: raffleRow.projectName,
            description: raffleRow.requirements ?? undefined,
            externalUrl: raffleRow.partner.xUrl ?? undefined,
            spots: Math.max(
              1,
              raffleRow.whitelistAllocation + raffleRow.fcfsSpots,
            ),
          }}
        />
      ) : null}
      {brandingRow ? (
        <BrandingOverrideModal
          row={brandingRow}
          org={org}
          onClose={() => setBrandingRow(null)}
          onSave={async (patch) => {
            await updateRow(brandingRow, patch);
            setBrandingRow(null);
          }}
        />
      ) : null}
    </div>
  );
}

function Choices<T extends string>({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: T;
  options: readonly (readonly [T, string])[];
  onChange: (value: T) => void;
}) {
  return (
    <div role="group" aria-label={label} className="min-w-0">
      <Segmented
        value={value}
        onChange={onChange}
        options={options.map(([key, text]) => ({ key, label: text }))}
      />
    </div>
  );
}

function ViewSwitcher({
  value,
  onChange,
}: {
  value: View;
  onChange: (view: View) => void;
}) {
  return (
    <Choices
      label="Collab view"
      value={value}
      options={[
        ["TABLE", "Table"],
        ["BOARD", "Board"],
        ["CALENDAR", "Calendar"],
      ]}
      onChange={onChange}
    />
  );
}

type ResizeStart = (
  column: ColumnKey,
  event: React.PointerEvent<HTMLButtonElement>,
) => void;

function ColumnHeader({
  column,
  active,
  direction,
  onSort,
  onResize,
}: {
  column: ColumnKey;
  active: SortKey;
  direction: "asc" | "desc";
  onSort: (key: SortKey) => void;
  onResize: ResizeStart;
}) {
  const { label, sort } = COLUMNS[column];
  const pinned = column === "project";
  const sorted = Boolean(sort) && active === sort;
  return (
    <th
      aria-sort={
        sorted ? (direction === "asc" ? "ascending" : "descending") : undefined
      }
      className={`border-b border-kos-border px-3 py-3 font-medium ${
        pinned ? "sticky left-11 z-40 border-r bg-kos-bg" : "relative"
      }`}
    >
      {sort ? (
        <button
          className={`kos-focus inline-flex items-center gap-1.5 hover:text-kos-fg ${sorted ? "text-kos-fg" : ""}`}
          onClick={() => onSort(sort)}
        >
          {label}
          {sorted ? (
            direction === "asc" ? (
              <IconArrowUp className="h-3.5 w-3.5" />
            ) : (
              <IconArrowDown className="h-3.5 w-3.5" />
            )
          ) : null}
        </button>
      ) : (
        label
      )}
      <button
        className="absolute inset-y-0 right-0 z-10 w-2 cursor-col-resize touch-none opacity-0 transition-opacity hover:opacity-100 focus:opacity-100"
        onPointerDown={(event) => onResize(column, event)}
        aria-label={`Resize the ${label} column`}
        title="Drag to resize"
      >
        <span className="mx-auto block h-5 w-0.5 bg-kos-primary" />
      </button>
    </th>
  );
}

interface RowProps {
  row: CollabRow;
  org: string;
  host: Person | null;
  selected: boolean;
  busy: boolean;
  canEdit: boolean;
  canCreate: boolean;
  canArchive: boolean;
  canExport: boolean;
  canCreateRaffle: boolean;
  onSelect: () => void;
  onUpdate: (patch: Record<string, unknown>) => void;
  onCreateRaffle: () => void;
  onEditBranding: () => void;
  onDuplicate: () => void;
  onArchive: () => void;
  onDelete: () => void;
  onWalletExported: () => void;
}

const CELL = "border-b border-kos-border px-3 py-3";
/** Cells look like text until the pointer or keyboard reaches them. */
const FIELD =
  "rounded-lg border border-transparent bg-transparent px-2 py-1.5 text-sm outline-none enabled:hover:border-kos-border focus:border-kos-primary focus:bg-kos-panel";
const CELL_LINK =
  "font-medium underline decoration-kos-muted underline-offset-4 hover:decoration-kos-fg";

const winnerTotal = (row: CollabRow) =>
  row.raffles.reduce((total, link) => total + link.raffle._count.winners, 0);

const spotsLine = (row: CollabRow) =>
  [
    row.whitelistAllocation ? `${row.whitelistAllocation} GTD` : null,
    row.fcfsSpots ? `${row.fcfsSpots} FCFS` : null,
  ]
    .filter(Boolean)
    .join(", ") || "No spots set";

const walletLine = (row: CollabRow) =>
  row.walletProgress.total
    ? `${row.walletProgress.collected} of ${row.walletProgress.total} wallets`
    : "No wallets yet";

function CollabTableRow({
  team,
  uploading,
  canAssign,
  onUpload,
  ...props
}: RowProps & {
  team: Person[];
  uploading: boolean;
  canAssign: boolean;
  onUpload: (file?: File) => void;
}) {
  const { row, org, host, selected, busy, canEdit, canExport, onUpdate } =
    props;
  const status = sheetStatus(row.status);
  const winners = winnerTotal(row);
  const raffle = row.raffles[0]?.raffle;
  const pinned = `sticky z-20 ${selected ? "bg-kos-card" : "bg-kos-bg group-hover:bg-kos-card"}`;
  return (
    <tr
      className={`group ${selected ? "bg-kos-card" : "hover:bg-kos-card"} ${busy ? "opacity-60" : ""}`}
    >
      <td className={`${CELL} left-0 ${pinned}`}>
        <input
          type="checkbox"
          checked={selected}
          onChange={props.onSelect}
          aria-label={`Select ${row.projectName}`}
        />
      </td>
      <td className={`${CELL} left-11 border-r ${pinned}`}>
        <ProjectIdentityCell
          row={row}
          org={org}
          hostName={host?.name ?? "Unassigned"}
          disabled={!canEdit}
          onSave={(value) => onUpdate({ projectName: value })}
        />
      </td>
      <td className={CELL}>
        <select
          className={`${FIELD} w-full font-medium ${statusTone(status)}`}
          value={status}
          disabled={!canEdit}
          onChange={(event) =>
            onUpdate({
              status: STATUS_CANONICAL[event.target.value as SheetStatus],
            })
          }
          aria-label={`Status for ${row.projectName}`}
        >
          {SHEET_STATUSES.map((item) => (
            <option key={item} value={item}>
              {STATUS_LABELS[item]}
            </option>
          ))}
        </select>
      </td>
      <td className={CELL}>
        <NumberCell
          value={row.whitelistAllocation}
          label={`GTD spots for ${row.projectName}`}
          disabled={!canEdit}
          onSave={(value) => onUpdate({ whitelistAllocation: value })}
        />
      </td>
      <td className={CELL}>
        <NumberCell
          value={row.fcfsSpots}
          label={`FCFS spots for ${row.projectName}`}
          disabled={!canEdit}
          onSave={(value) => onUpdate({ fcfsSpots: value })}
        />
      </td>
      <td className={CELL}>
        <select
          className={`${FIELD} w-full`}
          value={row.assignedToId ?? ""}
          disabled={!canEdit || !canAssign}
          onChange={(event) => onUpdate({ assignedToId: event.target.value })}
          aria-label={`Host for ${row.projectName}`}
        >
          <option value="">Unassigned</option>
          {team.map((person) => (
            <option key={person.id} value={person.id}>
              {person.name}
            </option>
          ))}
        </select>
      </td>
      <td className={CELL}>
        <DateCell
          value={row.hostAt}
          disabled={!canEdit}
          onSave={(value) => onUpdate({ hostAt: value })}
        />
      </td>
      <td className={CELL}>
        {raffle ? (
          <>
            <div className="font-medium">
              {winners
                ? `${winners} ${winners === 1 ? "winner" : "winners"}`
                : raffleStatusText(raffle.status)}
            </div>
            <div className="mt-1 flex flex-wrap gap-x-3 gap-y-1">
              {winners ? (
                <Link
                  href={`/${org}/raffles/${raffle.id}`}
                  className={CELL_LINK}
                >
                  View
                </Link>
              ) : null}
              {raffle.proof?.artifactsStoredAt && canExport ? (
                <a
                  href={`/api/${org}/collaborations/${row.id}/artifacts/${raffle.id}/csv`}
                  className={CELL_LINK}
                >
                  CSV
                </a>
              ) : null}
              <ProofLink row={row} org={org} className={CELL_LINK} />
            </div>
          </>
        ) : (
          <span className="text-kos-muted">No raffle</span>
        )}
      </td>
      <td className={CELL}>
        <div>
          {walletLine(row)}
          {row.exportedAt ? (
            <span className="text-kos-muted">, exported</span>
          ) : null}
        </div>
        {row.walletProgress.collected > 0 && canExport ? (
          <div className="mt-1 flex gap-3">
            {(
              [
                ["CSV", "csv"],
                ["TXT", "txt"],
                ["Excel", "xlsx"],
              ] as const
            ).map(([label, format]) => (
              <a
                key={format}
                href={`/api/${org}/collaborations/${row.id}/wallets/export?format=${format}`}
                className={CELL_LINK}
                onClick={props.onWalletExported}
              >
                {label}
              </a>
            ))}
          </div>
        ) : null}
      </td>
      <td className={CELL}>
        <InlineText
          value={row.requirements ?? ""}
          placeholder={canEdit ? "Add a note" : "No note"}
          disabled={!canEdit}
          multiline
          onSave={(value) => onUpdate({ requirements: value })}
        />
      </td>
      <td className={CELL}>
        <InlineUrl
          value={row.partner.xUrl}
          text={row.partner.xUrl ? `@${xUsername(row.partner.xUrl)}` : null}
          label="Add X link"
          disabled={!canEdit}
          onSave={(value) => onUpdate({ xUrl: value })}
        />
      </td>
      <td className={CELL}>
        <InlineUrl
          value={row.partner.discordUrl}
          label="Add invite"
          disabled={!canEdit}
          onSave={(value) => onUpdate({ discordUrl: value })}
        />
      </td>
      <td className={CELL}>
        <DocumentCell
          row={row}
          org={org}
          disabled={!canEdit}
          uploading={uploading}
          onSave={(value) => onUpdate({ documentUrl: value })}
          onUpload={onUpload}
        />
      </td>
      <td className={`${CELL} right-0 border-l ${pinned}`}>
        <div className="flex items-center gap-2">
          {raffle ? (
            <Link
              href={`/${org}/raffles/${raffle.id}`}
              className="kos-btn flex-1 whitespace-nowrap px-3"
            >
              Open
            </Link>
          ) : props.canCreateRaffle ? (
            <button
              className="kos-btn flex-1 whitespace-nowrap px-3"
              onClick={props.onCreateRaffle}
            >
              Create
            </button>
          ) : (
            <span className="flex-1" />
          )}
          <RowMenu {...props} />
        </div>
      </td>
    </tr>
  );
}

/** One collab as a list line, for screens too narrow for the sheet. */
function CollabListRow(props: RowProps) {
  const { row, org, host, selected, busy } = props;
  const status = sheetStatus(row.status);
  return (
    <li
      className={`flex items-center gap-1 border-t border-kos-border py-3 ${busy ? "opacity-60" : ""}`}
    >
      <Link
        href={`/${org}/collabs/${row.id}`}
        className="kos-focus flex min-w-0 flex-1 items-center gap-3.5 rounded-lg"
      >
        <PartnerMark
          name={row.projectName}
          src={row.partner.logoUrl ?? projectBanner(row)}
          className="kos-cut h-14 w-14 text-lg [--cut:10px]"
        />
        <span className="min-w-0">
          <span className="block truncate text-[17px] font-semibold leading-snug tracking-[-0.01em]">
            {row.projectName}
          </span>
          <span className="block truncate text-sm text-kos-muted">
            <span className={statusTone(status)}>{STATUS_LABELS[status]}</span>
            {host ? `, ${host.name}` : ""}
          </span>
          <span className="block truncate text-sm text-kos-muted">
            {spotsLine(row)}
          </span>
        </span>
      </Link>
      <RowMenu {...props} />
      <label className="flex h-11 w-9 shrink-0 items-center justify-end">
        <input
          type="checkbox"
          className="h-5 w-5"
          checked={selected}
          onChange={props.onSelect}
          aria-label={`Select ${row.projectName}`}
        />
      </label>
    </li>
  );
}

function raffleStatusText(status: string): string {
  return `Raffle ${status === "LIVE" ? "is live" : status === "ENDED" ? "ended" : status.toLowerCase()}`;
}

function ProofLink({
  row,
  org,
  className,
}: {
  row: CollabRow;
  org: string;
  className: string;
}) {
  const raffle = row.raffles[0]?.raffle;
  if (!raffle?.proof) return null;
  const { messageLink, artifactsStoredAt } = raffle.proof;
  if (messageLink)
    return (
      <a
        href={messageLink}
        target="_blank"
        rel="noreferrer"
        className={className}
      >
        Proof
      </a>
    );
  return artifactsStoredAt ? (
    <a
      href={`/api/${org}/collaborations/${row.id}/artifacts/${raffle.id}/pdf`}
      className={className}
    >
      Proof
    </a>
  ) : null;
}

/** Drawn outside the sheet, which would cut the menu off at its edges. */
function RowMenu({
  row,
  org,
  canEdit,
  canCreate,
  canArchive,
  canExport,
  canCreateRaffle,
  onCreateRaffle,
  onEditBranding,
  onDuplicate,
  onArchive,
  onDelete,
  onWalletExported,
}: RowProps) {
  const [place, setPlace] = useState<React.CSSProperties | null>(null);
  const button = useRef<HTMLButtonElement>(null);
  const pop = usePop<HTMLDivElement>(Boolean(place), button);
  const menu = pop.ref;
  // Where it was, while it shrinks back.
  const last = useRef(place);
  if (place) last.current = place;
  const raffle = row.raffles[0]?.raffle;
  const close = () => setPlace(null);

  useEffect(() => {
    if (!place) return;
    menu.current?.querySelector<HTMLElement>("a, button")?.focus();
    const onPointer = (event: PointerEvent) => {
      const target = event.target as Node;
      if (!menu.current?.contains(target) && !button.current?.contains(target))
        close();
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      close();
      button.current?.focus();
    };
    // Only once the row really moves: the last of an earlier scroll can still
    // be arriving when the menu opens.
    const start = button.current?.getBoundingClientRect();
    const onScroll = () => {
      const now = button.current?.getBoundingClientRect();
      if (!start || !now) return;
      if (Math.abs(now.top - start.top) + Math.abs(now.left - start.left) > 4)
        close();
    };
    document.addEventListener("pointerdown", onPointer);
    document.addEventListener("keydown", onKey);
    window.addEventListener("scroll", onScroll, true);
    window.addEventListener("resize", close);
    return () => {
      document.removeEventListener("pointerdown", onPointer);
      document.removeEventListener("keydown", onKey);
      window.removeEventListener("scroll", onScroll, true);
      window.removeEventListener("resize", close);
    };
  }, [place]);

  const item =
    "kos-focus flex min-h-11 w-full items-center rounded-lg px-3 text-left text-[15px] hover:bg-white/[0.06]";
  const run = (action: () => void) => () => {
    close();
    action();
  };

  return (
    <>
      <button
        ref={button}
        type="button"
        aria-label={`More for ${row.projectName}`}
        aria-haspopup="menu"
        aria-expanded={Boolean(place)}
        className="kos-focus flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-lg font-semibold leading-none text-kos-muted hover:bg-white/[0.06] hover:text-kos-fg md:h-[38px] md:w-[38px]"
        onClick={(event) => {
          if (place) return close();
          const box = event.currentTarget.getBoundingClientRect();
          const right = window.innerWidth - box.right;
          // Open towards the roomier side of the button.
          setPlace(
            box.top > window.innerHeight / 2
              ? { right, bottom: window.innerHeight - box.top + 6 }
              : { right, top: box.bottom + 6 },
          );
        }}
      >
        ···
      </button>
      {pop.mounted && last.current
        ? createPortal(
            <div
              ref={menu}
              role="menu"
              data-leaving={pop.leaving || undefined}
              aria-label={`Actions for ${row.projectName}`}
              style={last.current}
              className="kos-menu fixed z-[90] w-60 rounded-xl border border-kos-border bg-kos-card p-1.5"
            >
              <Link
                role="menuitem"
                className={item}
                href={`/${org}/collabs/${row.id}`}
              >
                Open collab page
              </Link>
              {raffle ? (
                <Link
                  role="menuitem"
                  className={item}
                  href={`/${org}/raffles/${raffle.id}`}
                >
                  Open raffle
                </Link>
              ) : canCreateRaffle ? (
                <button
                  role="menuitem"
                  className={item}
                  onClick={run(onCreateRaffle)}
                >
                  Create raffle
                </button>
              ) : null}
              <ProofLink row={row} org={org} className={item} />
              {row.partner.xUrl ? (
                <button
                  role="menuitem"
                  className={item}
                  onClick={run(() => {
                    void navigator.clipboard.writeText(row.partner.xUrl!);
                  })}
                >
                  Copy project link
                </button>
              ) : null}
              {row.walletProgress.collected > 0 && canExport ? (
                <a
                  role="menuitem"
                  className={item}
                  href={`/api/${org}/collaborations/${row.id}/wallets/export?format=csv`}
                  onClick={run(onWalletExported)}
                >
                  Download wallets
                </a>
              ) : null}
              {canEdit ? (
                <button
                  role="menuitem"
                  className={item}
                  onClick={run(onEditBranding)}
                >
                  Change logo and banner
                </button>
              ) : null}
              {canCreate ? (
                <button
                  role="menuitem"
                  className={item}
                  onClick={run(onDuplicate)}
                >
                  Duplicate
                </button>
              ) : null}
              {canArchive ? (
                <>
                  <button
                    role="menuitem"
                    className={item}
                    onClick={run(onArchive)}
                  >
                    Archive
                  </button>
                  <button
                    role="menuitem"
                    className={`${item} text-kos-bad`}
                    onClick={run(onDelete)}
                  >
                    Delete for good
                  </button>
                </>
              ) : null}
            </div>,
            document.body,
          )
        : null}
    </>
  );
}

function VerifiedMark() {
  return (
    <span
      role="img"
      aria-label="Verified on X"
      title="Verified on X"
      className="inline-flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-kos-primary text-kos-on"
    >
      <IconCheck className="h-2.5 w-2.5" strokeWidth={3} />
    </span>
  );
}

function ProjectIdentityCell({
  row,
  org,
  hostName,
  disabled,
  onSave,
}: {
  row: CollabRow;
  org: string;
  hostName: string;
  disabled: boolean;
  onSave: (value: string) => void;
}) {
  const [preview, setPreview] = useState<{ top: number; left: number } | null>(
    null,
  );
  const timer = useRef<number | null>(null);
  const handle = xUsername(row.partner.xUrl);
  const about = [
    handle ? `@${handle}` : null,
    collaborationChainLabels(row.raffles, row.partner.chain)[0] ?? null,
  ]
    .filter(Boolean)
    .join(", ");

  const cancel = () => {
    if (timer.current) window.clearTimeout(timer.current);
  };
  const scheduleClose = () => {
    cancel();
    timer.current = window.setTimeout(() => setPreview(null), 110);
  };
  // Waits a moment, so passing over the sheet doesn't throw up cards.
  const scheduleOpen = (element: HTMLElement) => {
    cancel();
    timer.current = window.setTimeout(() => {
      const rect = element.getBoundingClientRect();
      const width = 320;
      setPreview({
        top: Math.max(12, Math.min(rect.top - 20, window.innerHeight - 440)),
        left:
          rect.right + width + 18 <= window.innerWidth
            ? rect.right + 10
            : Math.max(12, rect.left - width - 10),
      });
    }, 350);
  };
  useEffect(() => cancel, []);

  return (
    <>
      <div
        className="flex min-w-0 items-center gap-3"
        onMouseEnter={(event) => scheduleOpen(event.currentTarget)}
        onMouseLeave={scheduleClose}
      >
        <PartnerMark
          name={row.projectName}
          src={row.partner.logoUrl ?? projectBanner(row)}
          className="kos-cut h-11 w-11 [--cut:8px]"
        />
        <div className="min-w-0 flex-1">
          <ProjectNameCell
            value={row.projectName}
            href={`/${org}/collabs/${row.id}`}
            verified={row.partner.xVerified}
            disabled={disabled}
            onSave={onSave}
          />
          {about ? (
            <div className="truncate text-sm text-kos-muted">{about}</div>
          ) : null}
        </div>
      </div>
      {preview && typeof document !== "undefined"
        ? createPortal(
            <ProjectHoverPreview
              row={row}
              org={org}
              hostName={hostName}
              position={preview}
              onMouseEnter={cancel}
              onMouseLeave={scheduleClose}
            />,
            document.body,
          )
        : null}
    </>
  );
}

function ProjectHoverPreview({
  row,
  org,
  hostName,
  position,
  onMouseEnter,
  onMouseLeave,
}: {
  row: CollabRow;
  org: string;
  hostName: string;
  position: { top: number; left: number };
  onMouseEnter: () => void;
  onMouseLeave: () => void;
}) {
  const raffle = row.raffles[0]?.raffle;
  const status = sheetStatus(row.status);
  return (
    <aside
      className="fixed z-[90] w-80 overflow-hidden rounded-xl border border-kos-border bg-kos-card"
      style={position}
      onMouseEnter={onMouseEnter}
      onMouseLeave={onMouseLeave}
    >
      <RaffleBanner
        name={row.projectName}
        src={projectBanner(row) ?? row.partner.logoUrl}
        compact
        className="h-28 w-full"
      />
      <div className="p-4">
        <div className="flex items-center gap-1.5">
          <h3 className="truncate text-lg font-semibold tracking-[-0.02em]">
            {row.projectName}
          </h3>
          {row.partner.xVerified ? <VerifiedMark /> : null}
        </div>
        <p className="text-sm text-kos-muted">
          <span className={statusTone(status)}>{STATUS_LABELS[status]}</span>,
          hosted by {hostName}
        </p>
        <p className="mt-1 text-sm text-kos-muted">
          {spotsLine(row)}. {walletLine(row)}.
        </p>
        {row.partner.bio ? (
          <p className="mt-2 line-clamp-3 text-sm leading-relaxed">
            {row.partner.bio}
          </p>
        ) : null}
        <div className="mt-3 flex flex-wrap gap-2">
          {row.partner.xUrl ? (
            <a
              className="kos-btn px-3"
              href={row.partner.xUrl}
              target="_blank"
              rel="noreferrer"
            >
              Open X
            </a>
          ) : null}
          {raffle ? (
            <Link
              className="kos-btn px-3"
              href={`/${org}/raffles/${raffle.id}`}
            >
              Open raffle
            </Link>
          ) : null}
        </div>
      </div>
    </aside>
  );
}

function ProjectNameCell({
  value,
  href,
  verified,
  disabled,
  onSave,
}: {
  value: string;
  href: string;
  verified: boolean;
  disabled: boolean;
  onSave: (value: string) => void;
}) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(value);
  if (editing && !disabled) {
    return (
      <input
        autoFocus
        aria-label="Project name"
        className="w-full rounded-lg border border-kos-primary bg-kos-panel px-2 py-1 font-semibold outline-none"
        value={draft}
        onChange={(event) => setDraft(event.target.value)}
        onBlur={() => {
          setEditing(false);
          if (draft.trim() && draft.trim() !== value) onSave(draft.trim());
          else setDraft(value);
        }}
        onKeyDown={(event) => {
          if (event.key === "Enter") event.currentTarget.blur();
          if (event.key === "Escape") {
            setDraft(value);
            setEditing(false);
          }
        }}
      />
    );
  }
  return (
    <div className="flex min-w-0 items-center gap-1.5">
      <Link
        href={href}
        className="kos-focus truncate text-[15px] font-semibold underline-offset-4 hover:underline"
      >
        {value}
      </Link>
      {verified ? <VerifiedMark /> : null}
      {!disabled ? (
        <button
          className="kos-focus ml-auto shrink-0 text-sm text-kos-muted opacity-0 hover:text-kos-fg focus-visible:opacity-100 group-hover:opacity-100"
          onClick={() => {
            setDraft(value);
            setEditing(true);
          }}
          aria-label={`Rename ${value}`}
        >
          Rename
        </button>
      ) : null}
    </div>
  );
}

const CELL_EDITOR =
  "w-full rounded-lg border border-kos-primary bg-kos-panel px-2 py-1.5 text-sm outline-none";

function InlineText({
  value,
  placeholder,
  disabled,
  multiline = false,
  onSave,
}: {
  value: string;
  placeholder: string;
  disabled: boolean;
  multiline?: boolean;
  onSave: (value: string) => void;
}) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(value);
  const finish = () => {
    setEditing(false);
    if (draft.trim() !== value) onSave(draft.trim());
  };
  if (!editing || disabled) {
    return (
      <button
        className={`block w-full rounded-lg border border-transparent px-2 py-1.5 text-left enabled:hover:border-kos-border ${
          value ? "text-kos-fg" : "text-kos-muted"
        }`}
        disabled={disabled}
        onClick={() => {
          setDraft(value);
          setEditing(true);
        }}
      >
        <span className={multiline ? "line-clamp-2 leading-5" : "truncate"}>
          {value || placeholder}
        </span>
      </button>
    );
  }
  return multiline ? (
    <textarea
      autoFocus
      className={`${CELL_EDITOR} min-h-16 resize-none leading-5`}
      value={draft}
      onChange={(event) => setDraft(event.target.value)}
      onBlur={finish}
      onKeyDown={(event) => {
        if (event.key === "Enter" && !event.shiftKey) {
          event.preventDefault();
          event.currentTarget.blur();
        }
        if (event.key === "Escape") {
          setDraft(value);
          setEditing(false);
        }
      }}
    />
  ) : (
    <input
      autoFocus
      className={CELL_EDITOR}
      value={draft}
      onChange={(event) => setDraft(event.target.value)}
      onBlur={finish}
      onKeyDown={(event) => {
        if (event.key === "Enter") event.currentTarget.blur();
        if (event.key === "Escape") {
          setDraft(value);
          setEditing(false);
        }
      }}
    />
  );
}

function InlineUrl({
  value,
  text,
  label,
  disabled,
  onSave,
}: {
  value: string | null;
  /** Shown for the link instead of its site name. */
  text?: string | null;
  label: string;
  disabled: boolean;
  onSave: (value: string) => void;
}) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(value ?? "");
  const edit = () => {
    setDraft(value ?? "");
    setEditing(true);
  };
  if (editing && !disabled) {
    return (
      <input
        autoFocus
        type="url"
        aria-label={label}
        className={CELL_EDITOR}
        placeholder="https://"
        value={draft}
        onChange={(event) => setDraft(event.target.value)}
        onBlur={() => {
          setEditing(false);
          if (draft.trim() !== (value ?? "")) onSave(draft.trim());
        }}
        onKeyDown={(event) => {
          if (event.key === "Enter") event.currentTarget.blur();
          if (event.key === "Escape") {
            setDraft(value ?? "");
            setEditing(false);
          }
        }}
      />
    );
  }
  if (!value)
    return disabled ? (
      <span className="text-kos-muted">None</span>
    ) : (
      <button
        className="block w-full rounded-lg border border-transparent px-2 py-1.5 text-left text-kos-muted hover:border-kos-border"
        onClick={edit}
      >
        {label}
      </button>
    );
  return (
    <div className="flex min-w-0 items-center gap-2 px-2">
      <a
        href={value}
        target="_blank"
        rel="noreferrer"
        className={`min-w-0 truncate ${CELL_LINK}`}
      >
        {text ?? hostname(value)}
      </a>
      {!disabled ? (
        <button
          className="kos-focus ml-auto shrink-0 text-kos-muted opacity-0 hover:text-kos-fg focus-visible:opacity-100 group-hover:opacity-100"
          onClick={edit}
        >
          Edit
        </button>
      ) : null}
    </div>
  );
}

function NumberCell({
  value,
  label,
  disabled,
  onSave,
}: {
  value: number;
  label: string;
  disabled: boolean;
  onSave: (value: number) => void;
}) {
  const [draft, setDraft] = useState(String(value));
  const cancelled = useRef(false);
  useEffect(() => setDraft(String(value)), [value]);
  return (
    <input
      type="number"
      min={0}
      max={1_000_000}
      aria-label={label}
      className={`${FIELD} w-full font-medium tabular-nums [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none`}
      value={draft}
      disabled={disabled}
      onChange={(event) => setDraft(event.target.value)}
      onBlur={() => {
        if (cancelled.current) {
          cancelled.current = false;
          return;
        }
        const next = Math.max(0, Number.parseInt(draft || "0", 10));
        setDraft(String(next));
        if (next !== value) onSave(next);
      }}
      onKeyDown={(event) => {
        if (event.key === "Enter") event.currentTarget.blur();
        if (event.key === "Escape") {
          cancelled.current = true;
          setDraft(String(value));
          event.currentTarget.blur();
        }
      }}
    />
  );
}

function DateCell({
  value,
  disabled,
  onSave,
}: {
  value: string | null;
  disabled: boolean;
  onSave: (value: string | null) => void;
}) {
  const dateValue = value ? new Date(value).toISOString().slice(0, 10) : "";
  const [draft, setDraft] = useState(dateValue);
  const cancelled = useRef(false);
  useEffect(() => setDraft(dateValue), [dateValue]);
  return (
    <input
      type="date"
      className={`${FIELD} w-full ${draft ? "" : "text-kos-muted"}`}
      value={draft}
      disabled={disabled}
      onChange={(event) => setDraft(event.target.value)}
      onBlur={() => {
        if (cancelled.current) {
          cancelled.current = false;
          return;
        }
        if (draft === dateValue) return;
        onSave(draft ? new Date(`${draft}T12:00:00`).toISOString() : null);
      }}
      onKeyDown={(event) => {
        if (event.key === "Enter") event.currentTarget.blur();
        if (event.key === "Escape") {
          cancelled.current = true;
          setDraft(dateValue);
          event.currentTarget.blur();
        }
      }}
      aria-label="Hosting date"
    />
  );
}

function DocumentCell({
  row,
  org,
  disabled,
  uploading,
  onSave,
  onUpload,
}: {
  row: CollabRow;
  org: string;
  disabled: boolean;
  uploading: boolean;
  onSave: (value: string) => void;
  onUpload: (file?: File) => void;
}) {
  const file = row.attachments[0];
  return (
    <>
      <InlineUrl
        value={row.documentUrl}
        label="Add a link"
        disabled={disabled}
        onSave={onSave}
      />
      <div className="flex min-w-0 items-center gap-2 px-2">
        {file ? (
          <a
            href={`/api/${org}/collaborations/${row.id}/attachments?attachmentId=${file.id}`}
            target="_blank"
            rel="noreferrer"
            className={`min-w-0 truncate ${CELL_LINK}`}
          >
            {file.name}
          </a>
        ) : null}
        {!disabled ? (
          <label className="relative shrink-0 cursor-pointer rounded-lg text-kos-muted focus-within:ring-2 focus-within:ring-kos-primary hover:text-kos-fg">
            {uploading ? "Uploading…" : file ? "Replace" : "Upload a file"}
            <input
              type="file"
              className="sr-only"
              accept=".pdf,.doc,.docx,.txt,.csv,.xls,.xlsx,image/*"
              disabled={uploading}
              onChange={(event) => onUpload(event.target.files?.[0])}
            />
          </label>
        ) : null}
      </div>
    </>
  );
}

function BulkBar({
  count,
  team,
  canEdit,
  canAssign,
  canArchive,
  busy,
  onStatus,
  onAssign,
  onExport,
  onArchive,
  onDelete,
  onClear,
}: {
  count: number;
  team: Person[];
  canEdit: boolean;
  canAssign: boolean;
  canArchive: boolean;
  busy: boolean;
  onStatus: (value: string) => void;
  onAssign: (value: string) => void;
  onExport: () => void;
  onArchive: () => void;
  onDelete: () => void;
  onClear: () => void;
}) {
  return (
    <div
      role="region"
      aria-label="Selected collabs"
      className="sticky top-20 z-[15] mt-4 flex flex-wrap items-center gap-2 rounded-xl border border-kos-border bg-kos-card p-2.5"
    >
      <span className="px-2 text-[15px] font-semibold">{count} selected</span>
      {canEdit ? (
        <select
          aria-label="Change status"
          className="kos-input w-auto min-w-40"
          defaultValue=""
          disabled={busy}
          onChange={(event) => {
            if (event.target.value) onStatus(event.target.value);
            event.target.value = "";
          }}
        >
          <option value="">Change status</option>
          {SHEET_STATUSES.map((status) => (
            <option key={status} value={status}>
              {STATUS_LABELS[status]}
            </option>
          ))}
        </select>
      ) : null}
      {canAssign ? (
        <select
          aria-label="Assign host"
          className="kos-input w-auto min-w-36"
          defaultValue=""
          disabled={busy}
          onChange={(event) => {
            if (event.target.value) onAssign(event.target.value);
            event.target.value = "";
          }}
        >
          <option value="">Assign host</option>
          {team.map((person) => (
            <option key={person.id} value={person.id}>
              {person.name}
            </option>
          ))}
        </select>
      ) : null}
      <button className="kos-btn" onClick={onExport}>
        Download CSV
      </button>
      {canArchive ? (
        <>
          <button className="kos-btn" disabled={busy} onClick={onArchive}>
            Archive
          </button>
          <button
            className="kos-btn text-kos-bad"
            disabled={busy}
            onClick={onDelete}
          >
            Delete
          </button>
        </>
      ) : null}
      <button
        className="kos-focus ml-auto min-h-10 px-2 text-sm font-medium text-kos-muted hover:text-kos-fg"
        onClick={onClear}
      >
        Unselect all
      </button>
    </div>
  );
}

function NewCollabForm({
  draft,
  org,
  team,
  canAssign,
  busy,
  onChange,
  onSave,
  onCancel,
}: {
  draft: DraftRow;
  org: string;
  team: Person[];
  canAssign: boolean;
  busy: boolean;
  onChange: (patch: Partial<DraftRow>) => void;
  onSave: () => void;
  onCancel: () => void;
}) {
  const [metadataState, setMetadataState] = useState<
    "idle" | "loading" | "success" | "unavailable"
  >("idle");
  const lastFetched = useRef("");

  useEffect(() => {
    const xUrl = draft.xUrl.trim();
    if (
      !/(?:^|\.)x\.com\/[A-Za-z0-9_]{1,15}\/?(?:[?#].*)?$/iu.test(
        xUrl.replace(/^https?:\/\//iu, ""),
      ) ||
      lastFetched.current === xUrl
    ) {
      if (!xUrl) setMetadataState("idle");
      return;
    }
    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      setMetadataState("loading");
      try {
        const response = await fetch(
          `/api/${org}/collaborations/x-profile?url=${encodeURIComponent(xUrl)}`,
          { signal: controller.signal },
        );
        const body = (await response.json().catch(() => ({}))) as {
          profile?: XProfileMetadata;
        };
        if (!response.ok || !body.profile) {
          setMetadataState("unavailable");
          return;
        }
        lastFetched.current = body.profile.profileUrl;
        onChange({
          projectName: draft.projectName.trim()
            ? draft.projectName
            : body.profile.displayName,
          xUrl: body.profile.profileUrl,
          logoUrl: body.profile.avatarUrl ?? "",
          bannerUrl: body.profile.bannerUrl ?? "",
          websiteUrl: body.profile.websiteUrl ?? "",
          bio: body.profile.bio ?? "",
          xVerified: body.profile.verified,
        });
        setMetadataState("success");
      } catch (metadataError) {
        if (
          !(metadataError instanceof DOMException) ||
          metadataError.name !== "AbortError"
        ) {
          setMetadataState("unavailable");
        }
      }
    }, 450);
    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
    // This fetch is intentionally keyed only to the pasted X URL.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [draft.xUrl, org]);

  return (
    <form
      aria-label="Add a collab"
      className="mt-5 rounded-xl border border-kos-border p-4 sm:p-5"
      onSubmit={(event) => {
        event.preventDefault();
        onSave();
      }}
      onKeyDown={(event) => {
        if (event.key === "Escape") onCancel();
      }}
    >
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <label className="lg:col-span-2">
          <span className="kos-label">X profile</span>
          <input
            autoFocus
            type="url"
            className="kos-input"
            placeholder="https://x.com/project"
            value={draft.xUrl}
            onChange={(event) => onChange({ xUrl: event.target.value })}
          />
          <span
            role="status"
            className={`mt-1.5 block text-sm ${metadataState === "success" ? "text-kos-ok" : "text-kos-muted"}`}
          >
            {metadataState === "loading"
              ? "Getting the name, logo and banner…"
              : metadataState === "success"
                ? "Name, logo and banner added"
                : metadataState === "unavailable"
                  ? "Couldn’t read that profile. Fill in the name yourself."
                  : "Paste it first to fill in the name, logo and banner"}
          </span>
        </label>
        <label className="lg:col-span-2">
          <span className="kos-label">Project name</span>
          <input
            className="kos-input"
            value={draft.projectName}
            onChange={(event) => onChange({ projectName: event.target.value })}
          />
        </label>
        <label>
          <span className="kos-label">GTD spots</span>
          <input
            type="number"
            min={0}
            className="kos-input"
            value={draft.gtd}
            onChange={(event) => onChange({ gtd: Number(event.target.value) })}
          />
        </label>
        <label>
          <span className="kos-label">FCFS spots</span>
          <input
            type="number"
            min={0}
            className="kos-input"
            value={draft.fcfs}
            onChange={(event) => onChange({ fcfs: Number(event.target.value) })}
          />
        </label>
        <label>
          <span className="kos-label">Host</span>
          <select
            className="kos-input"
            value={draft.assignedToId}
            disabled={!canAssign}
            onChange={(event) => onChange({ assignedToId: event.target.value })}
          >
            <option value="">Unassigned</option>
            {team.map((person) => (
              <option key={person.id} value={person.id}>
                {person.name}
              </option>
            ))}
          </select>
        </label>
        <label>
          <span className="kos-label">Hosting date</span>
          <input
            type="date"
            className="kos-input"
            value={draft.hostAt}
            onChange={(event) => onChange({ hostAt: event.target.value })}
          />
        </label>
        <label className="lg:col-span-2">
          <span className="kos-label">Discord invite</span>
          <input
            type="url"
            className="kos-input"
            placeholder="https://discord.gg/"
            value={draft.discordUrl}
            onChange={(event) => onChange({ discordUrl: event.target.value })}
          />
        </label>
        <label className="lg:col-span-2">
          <span className="kos-label">Document</span>
          <input
            type="url"
            className="kos-input"
            placeholder="Google Doc, Notion or PDF link"
            value={draft.documentUrl}
            onChange={(event) => onChange({ documentUrl: event.target.value })}
          />
        </label>
        <label className="sm:col-span-2 lg:col-span-4">
          <span className="kos-label">Note</span>
          <input
            className="kos-input"
            value={draft.notes}
            onChange={(event) => onChange({ notes: event.target.value })}
          />
        </label>
      </div>
      <div className="mt-5 flex gap-2">
        <WorkButton
          busy={busy}
          busyLabel="Adding…"
          type="submit"
          className="kos-btn-primary"
          disabled={busy}
        >
          Add collab
        </WorkButton>
        <button
          type="button"
          className="kos-btn"
          disabled={busy}
          onClick={onCancel}
        >
          Cancel
        </button>
      </div>
    </form>
  );
}

function BoardView({
  rows,
  org,
  canEdit,
  teamById,
  onMove,
}: {
  rows: CollabRow[];
  org: string;
  canEdit: boolean;
  teamById: Map<string, Person>;
  onMove: (row: CollabRow, status: CollabStatus) => void;
}) {
  const [dragging, setDragging] = useState<string | null>(null);
  const cancelled = rows.filter((row) => !boardColumn(row.status)).length;
  return (
    <section data-testid="collab-board" aria-label="Board">
      <div className="grid gap-8 md:grid-cols-[repeat(5,minmax(168px,1fr))] md:gap-4 md:overflow-x-auto md:pb-3">
        {BOARD_COLUMNS.map((column) => {
          const items = rows.filter(
            (row) => boardColumn(row.status) === column.id,
          );
          return (
            <section
              key={column.id}
              aria-label={column.label}
              className={`min-w-0 border-t-2 pt-3 transition-colors md:min-h-[360px] ${
                dragging
                  ? "border-kos-primary bg-kos-card"
                  : "border-kos-border"
              }`}
              onDragOver={(event) => {
                if (canEdit) event.preventDefault();
              }}
              onDrop={(event) => {
                event.preventDefault();
                const id =
                  event.dataTransfer.getData("text/kos-collaboration") ||
                  dragging;
                const row = rows.find((item) => item.id === id);
                if (row && canEdit && boardColumn(row.status) !== column.id) {
                  void onMove(row, column.status);
                }
                setDragging(null);
              }}
            >
              <h2 className="flex items-baseline justify-between gap-2 text-base font-semibold tracking-[-0.01em]">
                {column.label}
                <span className="font-normal text-kos-muted tabular-nums">
                  {items.length}
                </span>
              </h2>
              <div className="mt-3 space-y-3">
                {items.map((row) => (
                  <BoardCard
                    key={row.id}
                    row={row}
                    org={org}
                    host={
                      row.assignedToId
                        ? (teamById.get(row.assignedToId) ?? null)
                        : null
                    }
                    column={column.id}
                    canMove={canEdit}
                    dragging={dragging === row.id}
                    onMove={(status) => void onMove(row, status)}
                    onDragStart={(event) => {
                      event.dataTransfer.effectAllowed = "move";
                      event.dataTransfer.setData(
                        "text/kos-collaboration",
                        row.id,
                      );
                      setDragging(row.id);
                    }}
                    onDragEnd={() => setDragging(null)}
                  />
                ))}
              </div>
            </section>
          );
        })}
      </div>
      <p className="mt-3 text-sm text-kos-muted">
        {canEdit ? (
          <span className="hidden md:inline">
            Drag a project to change its status.{" "}
          </span>
        ) : null}
        {cancelled
          ? `${cancelled} cancelled ${cancelled === 1 ? "collab is" : "collabs are"} only in the table.`
          : null}
      </p>
    </section>
  );
}

function BoardCard({
  row,
  org,
  host,
  column,
  canMove,
  dragging,
  onMove,
  onDragStart,
  onDragEnd,
}: {
  row: CollabRow;
  org: string;
  host: Person | null;
  column: string;
  canMove: boolean;
  dragging: boolean;
  onMove: (status: CollabStatus) => void;
  onDragStart: (event: React.DragEvent<HTMLElement>) => void;
  onDragEnd: () => void;
}) {
  return (
    <article
      draggable={canMove}
      onDragStart={onDragStart}
      onDragEnd={onDragEnd}
      className={`md:kos-cut md:bg-kos-card md:[--cut:14px] ${dragging ? "opacity-45" : ""} ${canMove ? "md:cursor-grab md:active:cursor-grabbing" : ""}`}
    >
      <Link
        href={`/${org}/collabs/${row.id}`}
        draggable={false}
        className="kos-focus group flex items-center gap-3.5 rounded-lg focus-visible:ring-inset md:block"
      >
        <RaffleBanner
          name={row.projectName}
          src={projectBanner(row) ?? row.partner.logoUrl}
          compact
          className="kos-cut h-16 w-16 shrink-0 [--cut:10px] md:h-24 md:w-full md:[clip-path:none]"
        />
        <span className="block min-w-0 md:p-3">
          <span className="block truncate text-[15px] font-semibold underline-offset-4 group-hover:underline">
            {row.projectName}
          </span>
          <span className="block text-sm text-kos-muted">{spotsLine(row)}</span>
          <span className="block text-sm text-kos-muted">
            {walletLine(row)}
          </span>
          <span className="block truncate text-sm text-kos-muted">
            {host?.name ?? "No host"}
          </span>
        </span>
      </Link>
      {canMove ? (
        <select
          aria-label={`Move ${row.projectName}`}
          className="kos-input mt-2 md:hidden"
          value={column}
          onChange={(event) => {
            const next = BOARD_COLUMNS.find(
              (item) => item.id === event.target.value,
            );
            if (next) onMove(next.status);
          }}
        >
          {BOARD_COLUMNS.map((item) => (
            <option key={item.id} value={item.id}>
              {item.label}
            </option>
          ))}
        </select>
      ) : null}
    </article>
  );
}

type CalendarEventTone = "hosting" | "wallets" | "done";

interface CollaborationCalendarEvent {
  id: string;
  date: Date;
  label: string;
  tone: CalendarEventTone;
  row: CollabRow;
}

function calendarEvents(rows: CollabRow[]): CollaborationCalendarEvent[] {
  return rows
    .flatMap((row) => {
      const events: CollaborationCalendarEvent[] = [];
      if (row.hostAt) {
        events.push({
          id: `${row.id}-hosting`,
          date: new Date(row.hostAt),
          label: "Hosting",
          tone: "hosting",
          row,
        });
      }
      if (row.walletSubmissionDeadline) {
        events.push({
          id: `${row.id}-wallets`,
          date: new Date(row.walletSubmissionDeadline),
          label: "Wallets due",
          tone: "wallets",
          row,
        });
      }
      row.raffles.forEach(({ raffle }) => {
        if (raffle.status === "ENDED") {
          events.push({
            id: `${row.id}-raffle-${raffle.id}`,
            date: new Date(raffle.endAt),
            label: "Raffle ended",
            tone: "done",
            row,
          });
        }
      });
      if (
        row.status === "COMPLETED" &&
        row.completedAt &&
        !events.some(
          (event) =>
            event.tone === "done" &&
            event.date.toDateString() ===
              new Date(row.completedAt!).toDateString(),
        )
      ) {
        events.push({
          id: `${row.id}-completed`,
          date: new Date(row.completedAt),
          label: "Completed",
          tone: "done",
          row,
        });
      }
      return events;
    })
    .filter((event) => !Number.isNaN(event.date.getTime()))
    .sort((left, right) => left.date.getTime() - right.date.getTime());
}

function dateKey(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function startOfCalendarWeek(value: Date): Date {
  const start = new Date(
    value.getFullYear(),
    value.getMonth(),
    value.getDate(),
  );
  start.setDate(start.getDate() - start.getDay());
  return start;
}

function CalendarView({
  rows,
  org,
  mode,
  date,
  onModeChange,
  onDateChange,
}: {
  rows: CollabRow[];
  org: string;
  mode: CalendarMode;
  date: Date;
  onModeChange: (mode: CalendarMode) => void;
  onDateChange: (date: Date) => void;
}) {
  const events = useMemo(() => calendarEvents(rows), [rows]);
  const byDay = useMemo(() => {
    const grouped = new Map<string, CollaborationCalendarEvent[]>();
    events.forEach((event) => {
      const key = dateKey(event.date);
      grouped.set(key, [...(grouped.get(key) ?? []), event]);
    });
    return grouped;
  }, [events]);
  const weekStart = startOfCalendarWeek(date);
  const weekDays = Array.from({ length: 7 }, (_, index) => {
    const day = new Date(weekStart);
    day.setDate(day.getDate() + index);
    return day;
  });
  const firstOfMonth = new Date(date.getFullYear(), date.getMonth(), 1);
  const monthGridStart = startOfCalendarWeek(firstOfMonth);
  const monthDays = Array.from({ length: 42 }, (_, index) => {
    const day = new Date(monthGridStart);
    day.setDate(day.getDate() + index);
    return day;
  });
  const shown =
    mode === "WEEK"
      ? weekDays.flatMap((day) => byDay.get(dateKey(day)) ?? [])
      : mode === "MONTH"
        ? events.filter(
            (event) =>
              event.date.getMonth() === date.getMonth() &&
              event.date.getFullYear() === date.getFullYear(),
          )
        : events;
  const label =
    mode === "AGENDA"
      ? "Every date"
      : mode === "WEEK"
        ? `${weekDays[0]!.toLocaleDateString("en-GB", {
            day: "numeric",
            month: "short",
          })} to ${weekDays[6]!.toLocaleDateString("en-GB", {
            day: "numeric",
            month: "short",
          })}`
        : date.toLocaleDateString("en-GB", { month: "long", year: "numeric" });
  const navigate = (direction: number) => {
    const next = new Date(date);
    if (mode === "WEEK") next.setDate(next.getDate() + direction * 7);
    else next.setMonth(next.getMonth() + direction);
    onDateChange(next);
  };
  const today = dateKey(new Date());
  const step =
    "kos-focus flex h-11 w-11 items-center justify-center rounded-xl border border-kos-border hover:bg-white/[0.06]";
  const unit = mode === "WEEK" ? "week" : "month";

  return (
    <section data-testid="collab-calendar" aria-label="Calendar">
      <div className="flex flex-wrap items-center gap-2">
        <div className="flex min-h-11 w-full items-center gap-2 sm:mr-auto sm:w-auto">
          <h2 className="mr-auto text-2xl font-semibold tracking-[-0.03em] sm:mr-3">
            {label}
          </h2>
          {mode !== "AGENDA" ? (
            <>
              <button
                className={step}
                onClick={() => navigate(-1)}
                aria-label={`Previous ${unit}`}
              >
                <IconBack width={20} height={20} />
              </button>
              <button
                className={step}
                onClick={() => navigate(1)}
                aria-label={`Next ${unit}`}
              >
                <IconBack width={20} height={20} className="rotate-180" />
              </button>
            </>
          ) : null}
        </div>
        {mode !== "AGENDA" ? (
          <button
            className="kos-btn kos-focus min-h-11"
            onClick={() => onDateChange(new Date())}
          >
            Today
          </button>
        ) : null}
        <Choices
          label="Calendar range"
          value={mode}
          options={[
            ["MONTH", "Month"],
            ["WEEK", "Week"],
            ["AGENDA", "List"],
          ]}
          onChange={onModeChange}
        />
      </div>

      {mode === "MONTH" ? (
        <div className="mt-5 hidden md:block">
          <div className="grid grid-cols-7 pb-2 text-sm text-kos-muted">
            {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map((day) => (
              <div key={day} className="px-2">
                {day}
              </div>
            ))}
          </div>
          <div className="grid grid-cols-7 border-l border-t border-kos-border">
            {monthDays.map((day) => {
              const key = dateKey(day);
              const dayEvents = byDay.get(key) ?? [];
              const inMonth = day.getMonth() === date.getMonth();
              return (
                <div
                  key={key}
                  aria-current={key === today ? "date" : undefined}
                  className={`min-h-28 min-w-0 border-b border-r border-kos-border p-1.5 ${key === today ? "bg-kos-card" : ""}`}
                >
                  <div
                    className={`mb-1 px-1 text-sm font-medium ${
                      key === today
                        ? "text-kos-hot"
                        : inMonth
                          ? ""
                          : "text-kos-muted"
                    }`}
                  >
                    {day.getDate()}
                  </div>
                  <div className="space-y-1">
                    {dayEvents.slice(0, 3).map((event) => (
                      <CalendarEventPill
                        key={event.id}
                        event={event}
                        org={org}
                      />
                    ))}
                    {dayEvents.length > 3 ? (
                      <button
                        className="kos-focus px-1 text-xs text-kos-muted underline underline-offset-2 hover:text-kos-fg"
                        onClick={() => {
                          onDateChange(day);
                          onModeChange("WEEK");
                        }}
                      >
                        {dayEvents.length - 3} more
                      </button>
                    ) : null}
                  </div>
                </div>
              );
            })}
          </div>
          <p className="mt-3 text-sm text-kos-muted">
            Solid is a hosting day. Outlined is a wallet deadline. Plain is
            finished.
          </p>
        </div>
      ) : mode === "WEEK" ? (
        <div className="mt-5 hidden min-h-[320px] grid-cols-7 md:grid">
          {weekDays.map((day) => {
            const key = dateKey(day);
            const dayEvents = byDay.get(key) ?? [];
            return (
              <div
                key={key}
                aria-current={key === today ? "date" : undefined}
                className={`min-w-0 border-l border-kos-border p-2 ${key === today ? "bg-kos-card" : ""}`}
              >
                <div
                  className={`mb-3 text-center ${key === today ? "text-kos-hot" : ""}`}
                >
                  <div
                    className={`text-sm ${key === today ? "" : "text-kos-muted"}`}
                  >
                    {day.toLocaleDateString("en-GB", { weekday: "short" })}
                  </div>
                  <div className="text-[22px] font-semibold leading-tight tracking-[-0.03em]">
                    {day.getDate()}
                  </div>
                </div>
                <div className="space-y-1.5">
                  {dayEvents.map((event) => (
                    <CalendarEventPill
                      key={event.id}
                      event={event}
                      org={org}
                      roomy
                    />
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      ) : null}

      <div className={mode === "AGENDA" ? "mt-5" : "mt-5 md:hidden"}>
        {shown.length ? (
          <ul className="border-b border-kos-border">
            {shown.map((event) => (
              <li key={event.id} className="border-t border-kos-border">
                <Link
                  href={`/${org}/collabs/${event.row.id}`}
                  className="kos-focus group flex min-h-16 items-center gap-4 rounded-lg py-2.5"
                >
                  <span className="w-16 shrink-0 text-[15px] font-semibold tabular-nums">
                    {event.date.toLocaleDateString("en-GB", {
                      day: "numeric",
                      month: "short",
                    })}
                  </span>
                  <PartnerMark
                    name={event.row.projectName}
                    src={event.row.partner.logoUrl ?? projectBanner(event.row)}
                    className="kos-cut h-11 w-11 [--cut:8px]"
                  />
                  <span className="min-w-0">
                    <span className="block truncate font-semibold underline-offset-4 group-hover:underline">
                      {event.row.projectName}
                    </span>
                    <span
                      className={`block text-sm ${event.tone === "wallets" ? "text-kos-warn" : "text-kos-muted"}`}
                    >
                      {event.label}
                    </span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-[15px] text-kos-muted">
            {mode === "AGENDA"
              ? "No dates yet. Hosting dates and wallet deadlines show up here."
              : `Nothing is planned for this ${unit}.`}
          </p>
        )}
      </div>
    </section>
  );
}

function CalendarEventPill({
  event,
  org,
  roomy = false,
}: {
  event: CollaborationCalendarEvent;
  org: string;
  roomy?: boolean;
}) {
  const tone =
    event.tone === "hosting"
      ? "border-transparent bg-kos-primary text-kos-on"
      : event.tone === "wallets"
        ? "border-kos-warn text-kos-warn"
        : "border-transparent bg-kos-border text-kos-fg";
  return (
    <Link
      href={`/${org}/collabs/${event.row.id}`}
      title={`${event.label}: ${event.row.projectName}`}
      className={`kos-focus block rounded border px-1.5 text-xs font-medium underline-offset-2 hover:underline ${roomy ? "py-1.5 leading-snug" : "truncate py-0.5"} ${tone}`}
    >
      {event.row.projectName}
      {roomy ? (
        <span className="block font-normal">{event.label}</span>
      ) : (
        <span className="sr-only">, {event.label}</span>
      )}
    </Link>
  );
}

function BrandingOverrideModal({
  row,
  org,
  onClose,
  onSave,
}: {
  row: CollabRow;
  org: string;
  onClose: () => void;
  onSave: (patch: Record<string, unknown>) => Promise<void>;
}) {
  const [logoUrl, setLogoUrl] = useState(row.partner.logoUrl ?? "");
  const [bannerUrl, setBannerUrl] = useState(row.partner.bannerUrl ?? "");
  const [busy, setBusy] = useState(false);
  const [fetching, setFetching] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const box = useWindowKeys<HTMLDivElement>(true, onClose);

  async function refreshFromX() {
    if (!row.partner.xUrl) return;
    setFetching(true);
    setMessage(null);
    const response = await fetch(
      `/api/${org}/collaborations/x-profile?url=${encodeURIComponent(
        row.partner.xUrl,
      )}`,
    );
    const body = (await response.json().catch(() => ({}))) as {
      profile?: XProfileMetadata;
      error?: string;
    };
    if (body.profile) {
      setLogoUrl(body.profile.avatarUrl ?? logoUrl);
      setBannerUrl(body.profile.bannerUrl ?? bannerUrl);
      setMessage("Got the latest from X. Save to use it.");
    } else {
      setMessage(body.error ?? "Couldn’t read the X profile.");
    }
    setFetching(false);
  }

  return createPortal(
    <div
      className="fixed inset-0 z-[100] flex items-end justify-center bg-black/75 sm:items-center sm:p-5"
      role="presentation"
      onMouseDown={(event) => {
        if (event.currentTarget === event.target) onClose();
      }}
    >
      <div
        ref={box}
        tabIndex={-1}
        className="max-h-[95dvh] w-full max-w-xl overflow-y-auto border border-kos-border bg-kos-bg p-5 outline-none sm:p-6"
        role="dialog"
        aria-modal="true"
        aria-label={`Logo and banner for ${row.projectName}`}
      >
        <div className="mb-6 flex items-start justify-between gap-4">
          <div>
            <h2 className="text-2xl font-semibold tracking-[-0.03em]">
              {row.projectName}
            </h2>
            <p className="mt-1 text-[15px] text-kos-muted">
              These come from X. Anything you upload here is used instead.
            </p>
          </div>
          <button
            className="kos-focus -mr-2 -mt-1 flex h-11 w-11 shrink-0 items-center justify-center text-kos-muted hover:text-kos-fg"
            onClick={onClose}
            aria-label="Close"
          >
            <IconClose className="h-5 w-5" />
          </button>
        </div>
        <div className="space-y-5">
          <ImageDrop
            square
            label="Logo"
            value={logoUrl}
            onChange={setLogoUrl}
          />
          <ImageDrop label="Banner" value={bannerUrl} onChange={setBannerUrl} />
        </div>
        {message ? (
          <p role="status" className="mt-4 text-[15px] text-kos-muted">
            {message}
          </p>
        ) : null}
        <div className="mt-6 flex flex-wrap items-center gap-2">
          {row.partner.xUrl ? (
            <button
              className="kos-btn mr-auto"
              disabled={fetching || busy}
              onClick={refreshFromX}
            >
              {fetching ? "Getting them from X…" : "Get them from X again"}
            </button>
          ) : null}
          <button className="kos-btn" disabled={busy} onClick={onClose}>
            Cancel
          </button>
          <WorkButton
            type="submit"
            busy={busy}
            busyLabel="Saving…"
            className="kos-btn-primary"
            disabled={busy}
            onClick={async () => {
              setBusy(true);
              await onSave({ logoUrl, bannerUrl });
              setBusy(false);
            }}
          >
            Save
          </WorkButton>
        </div>
      </div>
    </div>,
    document.body,
  );
}
