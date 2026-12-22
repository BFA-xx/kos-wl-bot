import { lowerDay } from "./team-needs";
import { dayAndTime, shortTimeLeft } from "./member-raffles";
import type { OrgNavGroup } from "./org-nav";

export interface SearchResults {
  raffles: {
    id: number;
    projectName: string;
    title: string;
    status: string;
    entryCount: number;
    startAt: string;
    endAt: string;
    bannerUrl: string | null;
  }[];
  partners: { id: string; projectName: string; raffles: number }[];
  people: {
    userId: string;
    username: string;
    entered: number;
    won: number;
  }[];
}

export interface SearchItem {
  id: string;
  group: "Raffles" | "Partners" | "People" | "Go to" | "Do something";
  title: string;
  meta: string;
  /** Path inside the team, without the leading slug. */
  path: string;
  art?: { src: string | null; name: string };
}

/** Other words people type for a page. Its own name always works. */
const PAGE_WORDS: Record<string, string> = {
  dashboard: "home overview",
  raffles: "giveaways",
  calendar: "schedule dates",
  participants: "people entrants members",
  collabs: "collaborations partners",
  analytics: "stats numbers",
  wallets: "addresses",
  settings: "servers channels weights verification telegram google",
  team: "staff roles invites",
};

const plural = (value: number, one: string, many = `${one}s`) =>
  `${value.toLocaleString("en-US")} ${value === 1 ? one : many}`;

function raffleMeta(raffle: SearchResults["raffles"][number], now: number) {
  const entries = plural(raffle.entryCount, "entry", "entries");
  switch (raffle.status) {
    case "LIVE":
      return `Live, ${entries}, ${shortTimeLeft(raffle.endAt, now).toLowerCase()} left`;
    case "UPCOMING":
      return `Opens ${lowerDay(dayAndTime(raffle.startAt, now))}`;
    case "ENDED":
      return `Ended, ${entries}`;
    case "CANCELLED":
      return "Cancelled";
    default:
      return "Being posted";
  }
}

/** Everything the search box lists, best match first within each group. */
export function searchItems({
  query,
  results,
  pages,
  canCreate,
  canCollab,
  now,
}: {
  query: string;
  results: SearchResults | null;
  pages: OrgNavGroup[];
  canCreate: boolean;
  canCollab: boolean;
  now: number;
}): SearchItem[] {
  const text = query.trim();
  const words = text.toLowerCase();
  const flat = pages.flatMap((group) => group.items);
  const starts = (value: string) =>
    ` ${value.toLowerCase()}`.includes(` ${words}`);
  const goTo: SearchItem[] = flat
    .filter(
      (page) =>
        !words ||
        starts(page.label) ||
        starts(page.seg) ||
        starts(PAGE_WORDS[page.seg] ?? ""),
    )
    .map((page) => ({
      id: `page-${page.seg}`,
      group: "Go to",
      title: page.label,
      meta:
        pages.find((group) => group.items.includes(page))?.label === page.label
          ? ""
          : (pages.find((group) => group.items.includes(page))?.label ?? ""),
      path: page.seg,
    }));

  const newRaffle: SearchItem = {
    id: "new-raffle",
    group: "Do something",
    title: "New raffle",
    meta: "Start from a blank one",
    path: "raffles/new",
  };
  if (!words) return [...(canCreate ? [newRaffle] : []), ...goTo];

  const raffles = results?.raffles ?? [];
  const items: SearchItem[] = [
    ...raffles.map((raffle) => ({
      id: `raffle-${raffle.id}`,
      group: "Raffles" as const,
      title: raffle.projectName,
      meta: `#${raffle.id} ${raffle.title}. ${raffleMeta(raffle, now)}`,
      path: `raffles/${raffle.id}`,
      art: { src: raffle.bannerUrl, name: raffle.projectName },
    })),
    ...(results?.partners ?? []).map((partner) => ({
      id: `partner-${partner.id}`,
      group: "Partners" as const,
      title: partner.projectName,
      meta: partner.raffles
        ? `${plural(partner.raffles, "raffle")} together`
        : "No raffles together yet",
      path: `collabs/${partner.id}`,
    })),
    ...(results?.people ?? []).map((person) => ({
      id: `person-${person.userId}`,
      group: "People" as const,
      title: person.username,
      meta: `Entered ${plural(person.entered, "raffle")}, won ${person.won}`,
      path: `participants/${person.userId}`,
    })),
  ];

  const actions: SearchItem[] = [];
  if (canCreate && starts(newRaffle.title)) actions.push(newRaffle);
  if (canCreate && raffles[0])
    actions.push({
      id: "copy-raffle",
      group: "Do something",
      title: `New raffle like ${raffles[0].projectName}`,
      meta: `Copies the settings from #${raffles[0].id}`,
      path: `raffles/new?from=${raffles[0].id}`,
    });
  actions.push({
    id: "all-raffles",
    group: "Do something",
    title: `Search all raffles for “${text}”`,
    meta: "Opens the raffle list",
    path: `raffles?q=${encodeURIComponent(text)}`,
  });
  if (canCollab)
    actions.push({
      id: "all-partners",
      group: "Do something",
      title: `Search the Collab Hub for “${text}”`,
      meta: "Opens the partner list",
      path: `collabs?q=${encodeURIComponent(text)}`,
    });

  // Typing a page's name should open it, even if a raffle also matches.
  const exact = goTo.filter((page) =>
    [
      page.title.toLowerCase(),
      page.path,
      ...(PAGE_WORDS[page.path] ?? "").split(" "),
    ].some((name) => name === words || name === `${words}s`),
  );
  const rest = goTo.filter((page) => !exact.includes(page));
  return [...exact, ...items, ...rest, ...actions];
}
