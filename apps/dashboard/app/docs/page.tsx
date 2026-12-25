import type { Metadata } from "next";
import { DocsShell } from "@/components/docs/DocsShell";
import {
  communityGroup,
  membersGroup,
  planningGroup,
  referenceGroup,
  telegramGroup,
} from "@/components/docs/pages-more";
import { rafflesGroup, startGroup } from "@/components/docs/pages-start";
import { DrawnArt } from "@/components/live/DrawnArt";

const title = "Mazli docs";
const description =
  "How to set up Mazli and run raffles, raids, campaigns and points on Discord, Telegram and the web.";

export const metadata: Metadata = {
  title,
  description,
  alternates: { canonical: "/docs" },
  openGraph: { title, description, url: "/docs" },
};

const GROUPS = [
  startGroup,
  rafflesGroup,
  communityGroup,
  planningGroup,
  telegramGroup,
  membersGroup,
  referenceGroup,
];

export default function DocsPage() {
  return (
    <DocsShell
      groups={GROUPS.map(({ title, art, pages }) => ({
        title,
        art,
        pages: pages.map(({ id, title }) => ({ id, title })),
      }))}
    >
      <header className="pt-6 lg:pt-8">
        <div className="kos-cut h-40 overflow-hidden [--cut:28px] sm:h-56">
          <DrawnArt name={startGroup.art} initials={false} />
        </div>
        <h1 className="-ml-[0.05em] mt-8 text-[clamp(52px,13vw,112px)] font-semibold leading-[0.93] tracking-[-0.06em]">
          Mazli docs
        </h1>
      </header>
      {GROUPS.map((group) =>
        group.pages.map((page) => (
          <section
            key={page.id}
            id={page.id}
            data-page
            aria-labelledby={`${page.id}-title`}
            className="max-w-[780px] scroll-mt-16 pt-16 sm:pt-20"
          >
            <p className="text-[15px] font-medium text-kos-muted">
              {group.title}
            </p>
            <h2
              id={`${page.id}-title`}
              className="-ml-[0.04em] mt-1 text-4xl font-semibold leading-[1.02] tracking-[-0.045em] sm:text-5xl"
            >
              {page.title}
            </h2>
            <div className="mt-5 space-y-6 text-[17px] leading-relaxed text-kos-muted">
              {page.body}
            </div>
          </section>
        )),
      )}
    </DocsShell>
  );
}
