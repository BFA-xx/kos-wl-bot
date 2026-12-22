"use client";

import useSWR from "swr";
import Link from "next/link";
import { useDeferredValue, useState } from "react";
import { useParams } from "next/navigation";
import { IconCheck } from "@/components/icons";
import { Empty, PageTitle } from "@/components/ui";
import { useCan } from "@/lib/org-context";
import { PERMISSIONS } from "@/lib/permissions";
import { ago, plural } from "@/lib/format";
import { Loading } from "@/components/live/Handoff";
import { RowMenu } from "@/components/live/RowMenu";
import { SearchField } from "@/components/live/SearchField";
import { useMore } from "@/components/live/useMore";
import { RaffleArt } from "@/components/member/RaffleArt";
import { useNow } from "@/components/member/useMemberRaffles";

const fetcher = (url: string) => fetch(url).then((r) => r.json());

interface Report {
  id: number;
  projectName: string;
  title: string;
  bannerUrl: string | null;
  spots: number;
  entryCount: number;
  winners: number;
  endedAt: string | null;
  verified: boolean;
  messageLink: string | null;
  hasProof: boolean;
}

export default function ReportsPage() {
  const { org } = useParams<{ org: string }>();
  const canExport = useCan(PERMISSIONS.REPORT_EXPORT);
  const canExportWallets = useCan(PERMISSIONS.WALLET_EXPORT);
  const [query, setQuery] = useState("");
  const words = useDeferredValue(query.trim().toLowerCase());
  const now = useNow(60_000);
  const { data } = useSWR<{ reports: Report[]; error?: string }>(
    `/api/${org}/reports`,
    fetcher,
  );
  const reports = data?.reports ?? [];
  const found = words
    ? reports.filter((report) =>
        `${report.projectName} ${report.title} #${report.id}`
          .toLowerCase()
          .includes(words),
      )
    : reports;
  const { shown, more } = useMore(found, 15, words);

  return (
    <>
      <PageTitle
        title="Reports"
        subtitle="Every finished raffle, with its winners and the proof of how they were drawn."
        action={
          reports.length > 5 ? (
            <SearchField
              value={query}
              onChange={setQuery}
              label="Search reports"
              placeholder="Project, title or number"
            />
          ) : null
        }
      />

      {data?.error ? (
        <Empty>You don’t have permission to see reports.</Empty>
      ) : !data ? (
        <Loading label="Loading reports" art />
      ) : found.length === 0 ? (
        <Empty>
          {words
            ? `Nothing here matches “${query.trim()}”.`
            : "No raffle has finished yet. Its report shows up here when it does."}
        </Empty>
      ) : (
        <>
          <ul className="divide-y divide-kos-border border-t border-kos-border">
            {shown.map((report) => (
              <li key={report.id} className="flex items-center gap-3 py-3">
                <Link
                  href={`/${org}/raffles/${report.id}`}
                  className="kos-focus group flex min-w-0 flex-1 items-center gap-4 rounded-xl"
                >
                  <RaffleArt
                    src={report.bannerUrl}
                    name={report.projectName}
                    className="kos-cut h-16 w-16 shrink-0 transition-transform duration-300 [--cut:12px] group-hover:-rotate-3 group-hover:scale-105"
                  />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-lg font-semibold leading-tight tracking-[-0.02em] underline-offset-4 group-hover:underline">
                      {report.projectName}
                    </span>
                    <span className="mt-0.5 block truncate text-sm text-kos-muted">
                      {report.title}
                      {report.endedAt && now !== null
                        ? `, ended ${ago(report.endedAt, now)}`
                        : ""}
                    </span>
                    <span className="mt-0.5 block text-sm">
                      {plural(report.winners, "winner")} from{" "}
                      {plural(report.entryCount, "entry", "entries")}
                    </span>
                  </span>
                </Link>
                {report.verified ? (
                  <span
                    className="hidden items-center gap-1.5 text-sm font-medium text-kos-ok md:inline-flex"
                    title="The random draw was locked in before the winners were picked, so anyone can check it"
                  >
                    <IconCheck width={16} height={16} strokeWidth={2.5} /> Draw
                    can be checked
                  </span>
                ) : null}
                {report.messageLink ? (
                  <a
                    className="kos-btn hidden min-h-11 sm:inline-flex"
                    href={report.messageLink}
                    target="_blank"
                    rel="noreferrer"
                  >
                    Proof in Discord
                  </a>
                ) : null}
                <RowMenu
                  label={`Files for ${report.projectName}`}
                  items={[
                    canExport && {
                      label: "Winners (CSV)",
                      href: `/api/${org}/raffles/${report.id}/export?type=winners`,
                      download: true,
                    },
                    canExportWallets && {
                      label: "Addresses (Excel)",
                      href: `/api/${org}/raffles/${report.id}/export-xlsx?mode=addresses`,
                      download: true,
                    },
                    Boolean(report.messageLink) && {
                      label: "Proof in Discord",
                      href: report.messageLink!,
                      download: true,
                    },
                  ]}
                />
              </li>
            ))}
          </ul>
          {more}
        </>
      )}
    </>
  );
}
