"use client";

import Link from "next/link";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { IconClose, IconMenu, IconSearch } from "@/components/icons";
import { LiveColour } from "@/components/live/LiveColour";
import { MazliLogo } from "@/components/MazliLogo";
import { ThemePicker } from "@/components/ThemePicker";

export interface DocsMenuGroup {
  title: string;
  art: string;
  pages: { id: string; title: string }[];
}

const plain = (value: string) =>
  value.toLowerCase().replace(/[’']/gu, "").replace(/\s+/gu, " ").trim();

/** Every word has to be somewhere on the page, in any order. */
const holds = (page: string, query: string) =>
  query.split(" ").every((word) => page.includes(word));

/** The bar, the menu with its search, and the colours of the guide. */
export function DocsShell({
  groups,
  children,
}: {
  groups: DocsMenuGroup[];
  children: ReactNode;
}) {
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const [current, setCurrent] = useState(groups[0]!.pages[0]!.id);
  const [words, setWords] = useState<Record<string, string>>({});
  const content = useRef<HTMLElement>(null);
  const search = useRef<HTMLInputElement>(null);
  const menu = useRef<HTMLElement>(null);

  // The page being read is the last one whose title has passed the bar.
  useEffect(() => {
    const pages = [
      ...(content.current?.querySelectorAll<HTMLElement>("[data-page]") ?? []),
    ];
    setWords(
      Object.fromEntries(
        pages.map((page) => [page.id, plain(page.textContent ?? "")]),
      ),
    );
    let frame = 0;
    const look = () => {
      frame = 0;
      const line = Math.min(220, window.innerHeight * 0.3);
      const passed = pages.filter(
        (page) => page.getBoundingClientRect().top <= line,
      );
      const atEnd =
        window.innerHeight + window.scrollY >=
        document.documentElement.scrollHeight - 4;
      const page = atEnd ? pages.at(-1) : (passed.at(-1) ?? pages[0]);
      if (page) setCurrent(page.id);
    };
    const queue = () => {
      frame ||= requestAnimationFrame(look);
    };
    look();
    window.addEventListener("scroll", queue, { passive: true });
    window.addEventListener("resize", queue);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("scroll", queue);
      window.removeEventListener("resize", queue);
    };
  }, []);

  // Keep the open page in sight in the menu without moving the guide itself.
  useEffect(() => {
    const box = menu.current;
    const link = box?.querySelector<HTMLElement>("[aria-current]");
    if (!box || !link || box.scrollHeight <= box.clientHeight) return;
    const above = link.offsetTop - 80;
    const below = link.offsetTop + link.offsetHeight + 80 - box.clientHeight;
    if (box.scrollTop > above) box.scrollTop = above;
    else if (box.scrollTop < below) box.scrollTop = below;
  }, [current]);

  useEffect(() => {
    const press = (event: KeyboardEvent) => {
      const typing = (event.target as HTMLElement | null)?.closest(
        "input, textarea, select, [contenteditable]",
      );
      if (event.key === "/" && !typing && !event.metaKey && !event.ctrlKey) {
        event.preventDefault();
        setOpen(true);
        search.current?.focus();
      }
      if (event.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", press);
    return () => window.removeEventListener("keydown", press);
  }, []);

  const wanted = plain(query);
  const found = groups
    .map((group) => ({
      ...group,
      pages: wanted
        ? group.pages.filter((page) =>
            holds(`${plain(page.title)} ${words[page.id] ?? ""}`, wanted),
          )
        : group.pages,
    }))
    .filter((group) => group.pages.length > 0);
  const art = groups.find((group) =>
    group.pages.some((page) => page.id === current),
  )?.art;

  function go(id: string) {
    setOpen(false);
    setQuery("");
    setCurrent(id);
  }

  return (
    <div className="min-h-dvh">
      <LiveColour name={art ?? groups[0]!.art} />
      <header className="kos-bar sticky top-0 z-30 border-b border-kos-border">
        <div className="mx-auto flex h-16 max-w-[1360px] items-center gap-3 px-4 sm:px-6 lg:px-8">
          <Link
            href="/"
            aria-label="Mazli home"
            className="kos-focus inline-flex h-11 items-center"
          >
            <MazliLogo className="h-5 sm:h-6" />
          </Link>
          <span className="border-l border-kos-border pl-3 text-[17px] font-medium text-kos-muted">
            Docs
          </span>
          <div className="ml-auto flex items-center gap-2">
            <ThemePicker />
            <Link
              href="/login"
              className="kos-btn kos-focus hidden min-h-11 px-5 sm:inline-flex"
            >
              Open Mazli
            </Link>
            <button
              type="button"
              aria-expanded={open}
              aria-controls="docs-menu"
              onClick={() => setOpen(!open)}
              className="kos-btn kos-focus min-h-11 lg:hidden"
            >
              {open ? <IconClose /> : <IconMenu />}
              Menu
            </button>
          </div>
        </div>
      </header>

      <div className="mx-auto max-w-[1360px] px-4 sm:px-6 lg:grid lg:grid-cols-[272px_minmax(0,1fr)] lg:gap-x-14 lg:px-8 xl:gap-x-24">
        <aside
          id="docs-menu"
          className={`${
            open
              ? "fixed inset-x-0 bottom-0 top-16 z-20 flex bg-kos-bg px-4 sm:px-6"
              : "hidden"
          } flex-col lg:sticky lg:top-16 lg:z-auto lg:flex lg:h-[calc(100dvh-4rem)] lg:self-start lg:bg-transparent lg:px-0`}
        >
          <form
            role="search"
            className="shrink-0 pt-6"
            onSubmit={(event) => {
              event.preventDefault();
              const first = wanted ? found[0]?.pages[0] : null;
              if (!first) return;
              go(first.id);
              location.hash = first.id;
              search.current?.blur();
            }}
          >
            <label className="relative block">
              <IconSearch
                width={18}
                height={18}
                className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-kos-muted"
              />
              <input
                ref={search}
                type="search"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                aria-label="Search the docs"
                placeholder="Search the docs"
                autoComplete="off"
                enterKeyHint="search"
                className="kos-input min-h-12 !pl-11 !text-base lg:!text-[15px]"
              />
            </label>
          </form>
          <nav
            ref={menu}
            aria-label="Docs"
            className="relative min-h-0 flex-1 space-y-6 overflow-y-auto overscroll-contain pb-10 pt-4 [mask-image:linear-gradient(transparent,#000_16px,#000_calc(100%-32px),transparent)] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
          >
            {found.map((group) => (
              <div key={group.title}>
                <p className="mb-1 px-3 text-[15px] font-semibold tracking-[-0.01em] text-kos-fg">
                  {group.title}
                </p>
                {group.pages.map((page) => {
                  const here = page.id === current;
                  return (
                    <a
                      key={page.id}
                      href={`#${page.id}`}
                      onClick={() => go(page.id)}
                      aria-current={here ? "location" : undefined}
                      className={`kos-focus flex min-h-11 items-center rounded-lg px-3 text-[15px] font-medium leading-snug transition-colors lg:min-h-9 ${
                        here
                          ? "bg-kos-primary text-kos-on"
                          : "text-kos-muted hover:bg-white/[0.06] hover:text-kos-fg"
                      }`}
                    >
                      {page.title}
                    </a>
                  );
                })}
              </div>
            ))}
            {found.length === 0 ? (
              <p className="px-3 text-[15px] text-kos-muted">
                Nothing here matches “{query.trim()}”.
              </p>
            ) : null}
          </nav>
        </aside>

        <main ref={content} className="min-w-0 pb-24">
          {children}
        </main>
      </div>
    </div>
  );
}
