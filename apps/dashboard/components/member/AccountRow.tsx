import type { ReactNode } from "react";

/** One account a member can connect, and what they can do with it. */
export function AccountRow({
  mark,
  name,
  detail,
  children,
  below,
}: {
  mark: ReactNode;
  name: string;
  detail: string;
  children?: ReactNode;
  /** What just happened, under the row. */
  below?: ReactNode;
}) {
  return (
    <li className="py-3">
      <div className="flex min-h-12 items-center gap-3.5">
        <span
          aria-hidden
          className="kos-cut flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden bg-kos-card [--cut:9px]"
        >
          {mark}
        </span>
        <span className="min-w-0 flex-1">
          <span className="block font-semibold">{name}</span>
          <span className="block break-words text-sm text-kos-muted">
            {detail}
          </span>
        </span>
        {children}
      </div>
      {below}
    </li>
  );
}
