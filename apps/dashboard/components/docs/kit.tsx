import type { ReactNode } from "react";

/** One page of the guide. Its id is the address people share: /docs#raids. */
export interface DocsPage {
  id: string;
  title: string;
  body: ReactNode;
}

export interface DocsGroup {
  title: string;
  /** Any text; the page takes its colours from the drawing with this name. */
  art: string;
  pages: DocsPage[];
}

/** The line under a title that answers the page in one go. */
export function Lead({ children }: { children: ReactNode }) {
  return (
    <p className="max-w-[58ch] text-xl leading-snug tracking-[-0.01em] text-kos-muted">
      {children}
    </p>
  );
}

export function H({ children }: { children: ReactNode }) {
  return (
    <h3 className="pt-6 text-2xl font-semibold leading-tight tracking-[-0.03em] text-kos-fg">
      {children}
    </h3>
  );
}

export function P({ children }: { children: ReactNode }) {
  return <p className="max-w-[66ch]">{children}</p>;
}

/** Something typed or pressed exactly as written. */
export function C({ children }: { children: ReactNode }) {
  return (
    <code className="whitespace-nowrap rounded-md bg-white/[0.08] px-1.5 py-0.5 font-mono text-[0.86em] font-medium text-kos-fg">
      {children}
    </code>
  );
}

/** A link to another part of the guide, or out of it. */
export function A({ to, children }: { to: string; children: ReactNode }) {
  const out = to.startsWith("http");
  return (
    <a
      href={to}
      {...(out ? { target: "_blank", rel: "noreferrer" } : {})}
      className="kos-focus rounded-sm font-medium text-kos-fg underline underline-offset-4"
    >
      {children}
    </a>
  );
}

export function Steps({
  items,
}: {
  items: [title: string, body: ReactNode][];
}) {
  return (
    <ol className="border-b border-kos-border">
      {items.map(([title, body], index) => (
        <li
          key={title}
          className="grid grid-cols-[2.75rem_1fr] border-t border-kos-border py-5 sm:grid-cols-[4rem_1fr]"
        >
          <span
            aria-hidden
            className="text-4xl font-semibold leading-[0.8] tracking-[-0.06em] text-kos-primary sm:text-5xl sm:leading-[0.8]"
          >
            {index + 1}
          </span>
          <div className="min-w-0">
            <p className="text-lg font-semibold leading-snug tracking-[-0.02em] text-kos-fg">
              {title}
            </p>
            <div className="mt-1 max-w-[60ch]">{body}</div>
          </div>
        </li>
      ))}
    </ol>
  );
}

/** Names on the left, what they mean on the right. */
export function Rows({
  label,
  items,
  wide = false,
}: {
  label: string;
  items: [name: ReactNode, body: ReactNode][];
  /** For long names, such as whole commands. */
  wide?: boolean;
}) {
  return (
    <dl aria-label={label} className="border-b border-kos-border">
      {items.map(([name, body], index) => (
        <div
          key={index}
          className={`grid gap-x-6 gap-y-1 border-t border-kos-border py-3.5 sm:items-baseline ${
            wide
              ? "sm:grid-cols-[minmax(0,15rem)_1fr]"
              : "sm:grid-cols-[minmax(0,12rem)_1fr]"
          }`}
        >
          <dt className="min-w-0 font-semibold leading-snug text-kos-fg">
            {name}
          </dt>
          <dd className="min-w-0 leading-snug">{body}</dd>
        </div>
      ))}
    </dl>
  );
}

/** One thing worth knowing before going on. */
export function Note({ children }: { children: ReactNode }) {
  return (
    <div className="kos-cut max-w-[66ch] bg-kos-primary px-5 py-4 font-medium leading-snug text-kos-on [--cut:14px] [&_a]:text-kos-on [&_code]:bg-black/10 [&_code]:text-kos-on">
      {children}
    </div>
  );
}
