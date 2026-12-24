import type { ReactNode } from "react";
import { Crest } from "@/components/Face";
import { IconGlobe, IconX } from "@/components/icons";
import { Rolling } from "@/components/live/Rolling";
import {
  paragraphs,
  type RaffleFact,
  type RaffleProject,
} from "@/lib/raffle-project";
import { RaffleArt } from "./RaffleArt";

/** The shape most banners are, so most fill it. */
export const RAFFLE_FRAME =
  "kos-cut aspect-[3/1] w-full [--cut:20px] md:[--cut:32px]";

/**
 * A raffle's page. The banner and the project are on the left, and what the
 * visitor does is beside them, with the small print under it. Narrower screens get
 * one column: the banner, what to do, the project, then the small print.
 */
export function RafflePage({
  art,
  name,
  head,
  panel,
  notes,
  children,
  stickAt,
}: {
  art: string | null;
  name: string;
  head: ReactNode;
  panel: ReactNode;
  notes?: ReactNode;
  children?: ReactNode;
  /** Where the right side stops while the left scrolls: a `lg:top-*` class. */
  stickAt: string;
}) {
  return (
    <article className="flex flex-col lg:grid lg:grid-cols-[minmax(0,1.35fr)_minmax(340px,1fr)] lg:grid-rows-[auto_auto_1fr] lg:gap-x-16">
      <RaffleArt lively whole src={art} name={name} className={RAFFLE_FRAME} />
      <div className="min-w-0 pt-6 md:pt-8 lg:col-start-1">{head}</div>
      <div
        className={`contents min-w-0 lg:sticky lg:col-start-2 lg:row-span-3 lg:row-start-1 lg:block lg:self-start ${stickAt}`}
      >
        <div className="min-w-0 [&>*:first-child]:lg:mt-0">{panel}</div>
        {notes ? (
          <div className="order-2 min-w-0 pt-9 lg:pt-8">{notes}</div>
        ) : null}
      </div>
      <div className="order-1 min-w-0 pt-9 empty:hidden lg:order-none lg:col-start-1 lg:pt-8">
        {children}
      </div>
    </article>
  );
}

/** Whose raffle it is, and the numbers people look for first. */
export function RaffleHead({
  name,
  logoUrl,
  host,
  facts,
}: {
  name: string;
  logoUrl: string | null;
  host: ReactNode;
  facts: RaffleFact[];
}) {
  return (
    <>
      <div className="flex items-center gap-4 md:gap-5">
        {logoUrl ? (
          <Crest
            name={name}
            src={logoUrl}
            className="h-16 w-16 [--cut:12px] md:h-20 md:w-20 md:[--cut:15px]"
          />
        ) : null}
        <div className="min-w-0">
          <h1 className="break-words text-[36px] font-semibold leading-none tracking-[-0.04em] md:text-[52px]">
            {name}
          </h1>
          <p className="mt-2 text-[15px] text-kos-muted md:text-base">{host}</p>
        </div>
      </div>
      <dl
        className={`mt-6 grid border-y border-kos-border ${
          facts.length === 3
            ? "grid-cols-[repeat(3,auto)]"
            : facts.length > 3
              ? "grid-cols-2 sm:grid-cols-[repeat(4,auto)]"
              : "grid-cols-2"
        }`}
      >
        {facts.map((fact, index) => (
          <div
            key={fact.label}
            className={`min-w-0 py-3.5 pr-3 ${factEdge(index, facts.length)}`}
          >
            <dt className="text-sm text-kos-muted">{fact.label}</dt>
            <dd className="mt-0.5 break-words text-lg font-semibold leading-snug tracking-[-0.02em] tabular-nums">
              {typeof fact.value === "number" ? (
                <Rolling value={fact.value} />
              ) : (
                fact.value
              )}
            </dd>
          </div>
        ))}
      </dl>
    </>
  );
}

/** Hairlines between facts, which sit two by two on a phone when there are four. */
function factEdge(index: number, count: number): string {
  if (index === 0) return "";
  if (count <= 3 || index % 2 === 1)
    return `border-l border-kos-border pl-4 ${index > 1 && count > 3 ? "border-t sm:border-t-0" : ""}`;
  return "border-t border-kos-border sm:border-l sm:border-t-0 sm:pl-4";
}

/** What the project is, in its own words and the team's. */
export function AboutProject({
  name,
  project,
  description,
}: {
  name: string;
  project: RaffleProject;
  description: string | null;
}) {
  const said = paragraphs(description, name);
  const bio = said.join("\n").includes(project.bio ?? "")
    ? []
    : paragraphs(project.bio, name);
  if (!said.length && !bio.length && !project.links.length) return null;
  return (
    <section>
      <h2 className="text-lg font-semibold tracking-[-0.02em]">About {name}</h2>
      <div className="mt-2.5 max-w-[62ch] space-y-3 whitespace-pre-line break-words text-base leading-relaxed empty:hidden md:text-[17px]">
        {[...bio, ...said].map((text, index) => (
          <p key={index} className={index > 0 ? "text-kos-muted" : undefined}>
            {text}
          </p>
        ))}
      </div>
      {project.links.length ? (
        <div className="mt-5 flex flex-wrap gap-2.5">
          {project.links.map((link) => (
            <a
              key={link.href}
              href={link.href}
              target="_blank"
              rel="noreferrer"
              className="kos-btn min-h-11 max-w-full gap-2.5 px-4 text-[15px]"
            >
              {link.kind === "x" ? (
                <IconX width={15} height={15} aria-hidden />
              ) : (
                <IconGlobe width={18} height={18} aria-hidden />
              )}
              <span className="truncate">{link.label}</span>
            </a>
          ))}
        </div>
      ) : null}
    </section>
  );
}
