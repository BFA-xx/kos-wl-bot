"use client";

import { useState } from "react";
import { SearchField } from "@/components/live/SearchField";
import { useMore } from "@/components/live/useMore";
import { useNow } from "@/components/member/useMemberRaffles";
import { Empty, Segmented } from "@/components/ui";
import { ago, statusWord } from "@/lib/format";

export interface LogLine {
  id: string;
  action: string;
  detail: string;
  at: string;
}

/** What happened on KOS, newest first. Search looks through the loaded rows. */
export function LogsView({ teams, bot }: { teams: LogLine[]; bot: LogLine[] }) {
  const [view, setView] = useState<"teams" | "bot">("teams");
  const [query, setQuery] = useState("");
  const now = useNow(60_000);
  const wanted = query.trim().toLowerCase();
  const rows = (view === "teams" ? teams : bot).filter(
    (row) =>
      !wanted ||
      `${row.action} ${statusWord(row.action)} ${row.detail}`
        .toLowerCase()
        .includes(wanted),
  );
  const { shown, more } = useMore(rows, 20, `${view} ${wanted}`);
  return (
    <>
      <div className="mb-6 flex flex-wrap items-center gap-4">
        <Segmented
          value={view}
          onChange={setView}
          options={[
            { key: "teams", label: "Teams" },
            { key: "bot", label: "Bot" },
          ]}
        />
        <SearchField
          value={query}
          onChange={setQuery}
          label="Search the logs"
          placeholder="Search"
          pageSearch
        />
      </div>
      {rows.length === 0 ? (
        <Empty>
          {wanted ? `Nothing matches “${query.trim()}”.` : "Nothing yet."}
        </Empty>
      ) : (
        <>
          <ul className="divide-y divide-kos-border border-t border-kos-border">
            {shown.map((row) => (
              <li
                key={row.id}
                className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-0.5 py-3"
              >
                <span className="font-semibold">{statusWord(row.action)}</span>
                <time
                  dateTime={row.at}
                  title={row.at}
                  className="text-sm tabular-nums text-kos-muted"
                >
                  {now === null ? "" : ago(row.at, now)}
                </time>
                <span className="w-full break-words text-[15px] text-kos-muted">
                  {row.detail}
                </span>
              </li>
            ))}
          </ul>
          {more}
        </>
      )}
    </>
  );
}
