import Link from "next/link";
import { RaffleArt } from "@/components/member/RaffleArt";
import {
  dayMoments,
  dayRunning,
  dayStart,
  itemNote,
  type CalendarItem,
} from "@/lib/team-calendar";

export function dayName(day: number, today: number): string {
  if (day === today) return "Today";
  if (day === dayStart(today, 1)) return "Tomorrow";
  return new Date(day).toLocaleDateString("en-GB", {
    weekday: "long",
    day: "numeric",
    month: "long",
  });
}

/** One day: what opens and closes, in order, then what just stays open. */
export function DayList({
  items,
  day,
  now,
  base,
}: {
  items: CalendarItem[];
  day: number;
  now: number;
  /** What an item's path hangs off: "/kos/" for the team, "/" for everyone. */
  base: string;
}) {
  const moments = dayMoments(items, day);
  const running = dayRunning(items, day);
  return (
    <>
      {moments.length === 0 ? (
        <p className="border-t border-kos-border py-3 text-[15px] text-kos-muted">
          Nothing opens or closes.
        </p>
      ) : (
        <ul className="divide-y divide-kos-border border-t border-kos-border">
          {moments.map(({ time, item, text }) => (
            <li key={`${item.id}-${time}`}>
              <Row
                href={`${base}${item.path}`}
                item={item}
                title={text}
                note={
                  item.kind === "raffle"
                    ? item.detail
                    : item.kind === "raid"
                      ? "Raid"
                      : "Campaign"
                }
                time={
                  <span
                    className={`w-12 shrink-0 text-[17px] font-semibold tabular-nums ${time < now ? "text-kos-muted" : ""}`}
                  >
                    {new Date(time).toLocaleTimeString("en-GB", {
                      hour: "2-digit",
                      minute: "2-digit",
                    })}
                  </span>
                }
              />
            </li>
          ))}
        </ul>
      )}
      {running.length > 0 ? (
        <>
          <h3 className="mb-1 mt-4 text-sm font-medium text-kos-muted">
            On all day
          </h3>
          <ul className="divide-y divide-kos-border border-t border-kos-border">
            {running.map((item) => (
              <li key={item.id}>
                <Row
                  href={`${base}${item.path}`}
                  item={item}
                  title={item.name}
                  note={itemNote(item, now)}
                />
              </li>
            ))}
          </ul>
        </>
      ) : null}
    </>
  );
}

function Row({
  href,
  item,
  title,
  note,
  time,
}: {
  href: string;
  item: CalendarItem;
  title: string;
  note: string;
  time?: React.ReactNode;
}) {
  return (
    <Link
      href={href}
      className="kos-focus group flex min-h-16 items-center gap-3.5 rounded-lg py-2.5"
    >
      {time}
      <RaffleArt
        src={item.bannerUrl}
        name={item.name}
        className="kos-cut h-11 w-11 shrink-0 [--cut:8px]"
      />
      <span className="min-w-0">
        <span className="block break-words font-semibold leading-snug underline-offset-4 group-hover:underline">
          {title}
        </span>
        <span className="block truncate text-sm text-kos-muted">{note}</span>
      </span>
    </Link>
  );
}
