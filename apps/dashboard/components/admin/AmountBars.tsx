import type { CSSProperties } from "react";

/** A few amounts next to each other, each with a bar and its number. */
export function AmountBars({
  rows,
}: {
  rows: { name: string; about?: string; value: number; says?: string }[];
}) {
  const most = Math.max(1, ...rows.map((row) => row.value));
  return (
    <ul className="divide-y divide-kos-border border-t border-kos-border">
      {rows.map((row) => (
        <li key={row.name} className="py-3.5">
          <span className="flex items-baseline justify-between gap-4">
            <span className="min-w-0">
              <span className="font-semibold">{row.name}</span>
              {row.about ? (
                <span className="ml-2.5 text-sm text-kos-muted">
                  {row.about}
                </span>
              ) : null}
            </span>
            <span className="shrink-0 text-lg font-semibold tabular-nums tracking-[-0.02em]">
              {row.says ?? row.value.toLocaleString("en-US")}
            </span>
          </span>
          <span
            aria-hidden
            className="kos-share mt-2"
            style={
              { "--share": `${(row.value / most) * 100}%` } as CSSProperties
            }
          >
            <span />
          </span>
        </li>
      ))}
    </ul>
  );
}
