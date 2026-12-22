"use client";

import { useRouter } from "next/navigation";
import { Fragment, useEffect, useId, useRef, useState } from "react";
import { createPortal } from "react-dom";
import useSWR from "swr";
import {
  IconCalendar,
  IconPlus,
  IconSearch,
  IconTag,
  IconTicket,
  IconUser,
} from "@/components/icons";
import { RaffleArt } from "@/components/member/RaffleArt";
import { fetchJson, useNow } from "@/components/member/useMemberRaffles";
import { useCan, useOrg } from "@/lib/org-context";
import { visibleOrgNav } from "@/lib/org-nav";
import { PERMISSIONS } from "@/lib/permissions";
import {
  searchItems,
  type SearchItem,
  type SearchResults,
} from "@/lib/team-search";
import { usePop } from "@/components/live/usePop";

/** Search raffles, partners and people, or jump to a page. */
export function CommandMenu({ onClose }: { onClose: () => void }) {
  const org = useOrg();
  const router = useRouter();
  const listId = useId();
  const now = useNow(60_000);
  const canCreate = useCan(PERMISSIONS.RAFFLE_CREATE);
  const canCollab = useCan(PERMISSIONS.COLLAB_VIEW);
  const [query, setQuery] = useState("");
  const [asked, setAsked] = useState("");
  const [active, setActive] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const boxRef = usePop<HTMLDivElement>(true).ref;
  const activeRef = useRef<HTMLLIElement>(null);

  useEffect(() => {
    const timer = window.setTimeout(() => setAsked(query.trim()), 160);
    return () => window.clearTimeout(timer);
  }, [query]);

  const { data, error } = useSWR<Partial<SearchResults> & { error?: string }>(
    asked ? `/api/${org.slug}/search?q=${encodeURIComponent(asked)}` : null,
    fetchJson,
    { revalidateOnFocus: false, keepPreviousData: true },
  );
  const typed = query.trim();
  const waiting = typed !== "" && (asked !== typed || (!data && !error));
  const failed = Boolean(error || data?.error);
  const items = searchItems({
    query,
    results:
      typed && data?.raffles && data.partners && data.people
        ? {
            raffles: data.raffles,
            partners: data.partners,
            people: data.people,
          }
        : null,
    pages: visibleOrgNav(org),
    canCreate,
    canCollab,
    now: now ?? 0,
  });
  const index = Math.min(active, items.length - 1);

  // Lock the page, start in the box, and hand focus back when it closes.
  useEffect(() => {
    const before = document.activeElement;
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    inputRef.current?.focus();
    return () => {
      document.body.style.overflow = overflow;
      if (before instanceof HTMLElement) before.focus();
    };
  }, []);

  useEffect(() => {
    activeRef.current?.scrollIntoView({ block: "nearest" });
  }, [index, typed]);

  function open(item: SearchItem | undefined) {
    if (!item) return;
    onClose();
    router.push(`/${org.slug}/${item.path}`);
  }

  function onKeyDown(event: React.KeyboardEvent) {
    // Single-key shortcuts of the page behind must not run.
    if (!event.metaKey && !event.ctrlKey) event.stopPropagation();
    if (event.key === "Escape") {
      event.preventDefault();
      onClose();
    } else if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      const move = event.key === "ArrowDown" ? 1 : -1;
      setActive((index + move + items.length) % items.length);
    } else if (event.key === "Enter" && !event.nativeEvent.isComposing) {
      if (event.target !== inputRef.current) return;
      event.preventDefault();
      // Wait for the answer to what was typed, not the one before it.
      if (!waiting || failed) open(items[index]);
    } else if (event.key === "Tab") {
      const stops = boxRef.current?.querySelectorAll<HTMLElement>(
        "input, button[data-stop]",
      );
      const last = stops?.[stops.length - 1];
      const edge = event.shiftKey ? inputRef.current : last;
      if (event.target !== edge) return;
      event.preventDefault();
      (event.shiftKey ? last : inputRef.current)?.focus();
    }
  }

  return createPortal(
    <div
      className="kos-scrim fixed inset-0 z-[120] flex items-start justify-center sm:px-4 sm:pt-[10vh]"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div
        ref={boxRef}
        role="dialog"
        aria-modal="true"
        aria-label="Search"
        onKeyDown={onKeyDown}
        className="kos-menu kos-cut flex h-dvh w-full max-w-2xl flex-col bg-kos-bg p-3 text-kos-fg [--cut:0px] sm:h-auto sm:max-h-[76vh] sm:bg-kos-card sm:p-4 sm:[--cut:26px]"
      >
        <div className="flex items-center gap-3 border-b border-kos-border px-3">
          <IconSearch
            width={22}
            height={22}
            className="shrink-0 text-kos-muted"
          />
          <input
            ref={inputRef}
            role="combobox"
            aria-expanded="true"
            aria-controls={listId}
            aria-activedescendant={
              items[index] ? `${listId}-${items[index].id}` : undefined
            }
            aria-label="Search raffles, partners and people"
            autoComplete="off"
            spellCheck={false}
            placeholder="Raffle, partner, person or page"
            value={query}
            onChange={(event) => {
              setQuery(event.target.value);
              setActive(0);
            }}
            className="h-16 min-w-0 flex-1 bg-transparent text-xl font-medium tracking-[-0.02em] outline-none placeholder:text-kos-muted"
          />
          <button
            type="button"
            data-stop
            onClick={onClose}
            className="kos-focus min-h-11 shrink-0 rounded-lg px-1 text-sm font-medium text-kos-muted hover:text-kos-fg"
          >
            Close
          </button>
        </div>
        <p role="status" className="sr-only">
          {waiting ? "Searching" : `${items.length} results`}
        </p>
        {failed ? (
          <p role="alert" className="px-3 pt-3 text-sm text-kos-warn">
            Couldn’t search raffles and people. Pages still work.
          </p>
        ) : null}
        <ul
          id={listId}
          role="listbox"
          aria-label="Results"
          className="min-h-0 flex-1 overflow-y-auto overscroll-contain pb-1"
        >
          {items.map((item, position) => {
            const on = position === index;
            const heading =
              position === 0 || items[position - 1]!.group !== item.group;
            return (
              <Fragment key={item.id}>
                {heading ? (
                  <li
                    role="presentation"
                    className="px-3 pb-1.5 pt-4 text-sm font-medium text-kos-muted"
                  >
                    {item.group}
                  </li>
                ) : null}
                <li
                  ref={on ? activeRef : undefined}
                  id={`${listId}-${item.id}`}
                  role="option"
                  aria-selected={on}
                  onMouseMove={() => setActive(position)}
                  onClick={() => open(item)}
                  className={`flex min-h-14 scroll-my-10 cursor-pointer items-center gap-3.5 px-3 py-1.5 ${
                    on ? "kos-cut bg-kos-primary text-kos-on [--cut:10px]" : ""
                  }`}
                >
                  <Lead item={item} />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-semibold leading-snug">
                      {item.title}
                    </span>
                    {item.meta ? (
                      <span
                        className={`block truncate text-sm ${on ? "" : "text-kos-muted"}`}
                      >
                        {item.meta}
                      </span>
                    ) : null}
                  </span>
                  {on ? (
                    <span aria-hidden className="hidden text-sm sm:block">
                      Enter
                    </span>
                  ) : null}
                </li>
              </Fragment>
            );
          })}
        </ul>
      </div>
    </div>,
    document.body,
  );
}

function Lead({ item }: { item: SearchItem }) {
  const box = "kos-cut h-10 w-10 shrink-0 [--cut:7px]";
  if (item.art)
    return (
      <RaffleArt src={item.art.src} name={item.art.name} className={box} />
    );
  const Icon =
    item.group === "Partners"
      ? IconTag
      : item.group === "People"
        ? IconUser
        : item.path.startsWith("raffles/new")
          ? IconPlus
          : item.path === "calendar"
            ? IconCalendar
            : item.path.startsWith("raffles")
              ? IconTicket
              : IconSearch;
  return (
    <span
      className={`${box} flex items-center justify-center bg-kos-border text-kos-fg`}
    >
      <Icon width={19} height={19} />
    </span>
  );
}
