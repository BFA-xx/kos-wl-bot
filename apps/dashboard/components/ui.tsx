import type { ReactNode } from "react";
import { statusTone, statusWord } from "@/lib/format";
import { Bone } from "./live/Handoff";
import { Rolling } from "./live/Rolling";
export { Segmented } from "./Segmented";

export interface FigureItem {
  label: string;
  /** Leave undefined while it loads: an outline takes its place. */
  value: ReactNode;
  hint?: ReactNode;
  tone?: "ok" | "warn" | "hot";
}

const COLUMNS: Record<number, string> = {
  1: "grid-cols-1",
  2: "grid-cols-2 sm:grid-cols-3",
  3: "grid-cols-3",
  4: "grid-cols-2 lg:grid-cols-4",
  5: "grid-cols-2 sm:grid-cols-3 lg:grid-cols-5",
  6: "grid-cols-2 sm:grid-cols-3 xl:grid-cols-6",
};
const FIGURE_TONES = {
  ok: "text-kos-ok",
  warn: "text-kos-warn",
  hot: "text-kos-hot",
};

/** The page's main numbers in one line. Counts roll to their value. */
export function Figures({
  items,
  className = "mb-9",
}: {
  items: FigureItem[];
  className?: string;
}) {
  return (
    <dl
      className={`grid gap-x-5 gap-y-5 border-y border-kos-border py-5 sm:gap-x-8 ${COLUMNS[Math.min(items.length, 6)]} ${className}`}
    >
      {items.map((item) => (
        <div key={item.label} className="min-w-0">
          <dt className="text-sm text-kos-muted">{item.label}</dt>
          <dd
            className={`mt-1 break-words text-2xl font-semibold leading-tight tracking-[-0.03em] tabular-nums sm:text-3xl ${item.tone ? FIGURE_TONES[item.tone] : ""}`}
          >
            {item.value === undefined ? (
              <Bone className="my-1 h-7 w-14" />
            ) : typeof item.value === "number" ? (
              <Rolling value={item.value} />
            ) : (
              item.value
            )}
          </dd>
          {item.hint ? (
            <dd className="mt-0.5 text-sm text-kos-muted">{item.hint}</dd>
          ) : null}
        </div>
      ))}
    </dl>
  );
}

const DOTS = {
  ok: "bg-kos-ok",
  warn: "bg-kos-warn",
  bad: "bg-kos-bad",
  next: "bg-kos-primary",
  quiet: "bg-kos-muted/60",
};

/** A coloured dot and the word. The word alone says it too. */
export function StatusBadge({
  status,
  word,
}: {
  status: string;
  word?: string;
}) {
  const tone = statusTone(status);
  return (
    <span className="inline-flex items-center gap-2 whitespace-nowrap text-sm font-medium">
      <span
        aria-hidden
        className={`h-2 w-2 shrink-0 rounded-full ${DOTS[tone]} ${status === "LIVE" ? "kos-pulse" : ""}`}
      />
      {word ?? statusWord(status)}
    </span>
  );
}

export function PageTitle({
  title,
  subtitle,
  eyebrow,
  action,
}: {
  title: string;
  subtitle?: ReactNode;
  eyebrow?: string;
  action?: ReactNode;
}) {
  return (
    <div className="mb-6 sm:mb-8 sm:flex sm:items-end sm:justify-between sm:gap-6">
      <div className="min-w-0">
        {eyebrow ? (
          <div className="mb-2 text-sm font-medium text-kos-muted">
            {eyebrow}
          </div>
        ) : null}
        <h1 className="break-words text-3xl font-semibold tracking-[-0.04em] sm:text-4xl">
          {title}
        </h1>
        {subtitle ? (
          <p className="mt-2 max-w-2xl text-[15px] leading-relaxed text-kos-muted">
            {subtitle}
          </p>
        ) : null}
      </div>
      {action ? <div className="kos-page-actions">{action}</div> : null}
    </div>
  );
}

/** Nothing here yet, and what to do about it. */
export function Empty({
  children,
  action,
}: {
  children: ReactNode;
  action?: ReactNode;
}) {
  return (
    <div className="py-4">
      <div className="max-w-xl text-[15px] leading-relaxed text-kos-muted">
        {children}
      </div>
      {action ? <div className="mt-4">{action}</div> : null}
    </div>
  );
}

/** One part of a page. A line above it is the only frame it gets. */
export function Section({
  title,
  about,
  action,
  children,
  className = "",
}: {
  title?: ReactNode;
  about?: ReactNode;
  action?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section className={`min-w-0 border-t border-kos-border pt-6 ${className}`}>
      {title ? <SectionTitle action={action}>{title}</SectionTitle> : null}
      {about ? (
        <p className="-mt-1 mb-4 max-w-2xl text-[15px] leading-relaxed text-kos-muted">
          {about}
        </p>
      ) : null}
      {children}
    </section>
  );
}

export function SectionTitle({
  children,
  action,
}: {
  children: ReactNode;
  action?: ReactNode;
}) {
  return (
    <div className="mb-3 flex min-h-9 flex-wrap items-center justify-between gap-x-4 gap-y-2">
      <h2 className="text-lg font-semibold tracking-[-0.02em] text-kos-fg">
        {children}
      </h2>
      {action}
    </div>
  );
}

/** For data that really is a table. It hangs out so its text lines up. */
export function TableShell({ children }: { children: ReactNode }) {
  return (
    <div className="kos-table-wrap">
      <div className="kos-table-scroll">{children}</div>
    </div>
  );
}

/** What a form has to say after it was sent. Read out when it changes. */
export function Said({
  children,
  bad = false,
}: {
  children: ReactNode;
  bad?: boolean;
}) {
  return (
    <span
      role={bad ? "alert" : "status"}
      className={`text-[15px] ${bad ? "text-kos-hot" : "text-kos-muted"}`}
    >
      {children}
    </span>
  );
}
