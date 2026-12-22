"use client";

import { useEffect, useState } from "react";
import { dayAndTime } from "@/lib/member-raffles";
import { lowerDay } from "@/lib/team-needs";

/**
 * A date in the viewer's own time. The server doesn't know their time zone, so
 * the first paint is UTC and says so.
 */
export function LocalTime({
  value,
  inline = false,
}: {
  value: string;
  /** In the middle of a sentence: "today at 14:00". */
  inline?: boolean;
}) {
  const [text, setText] = useState<string | null>(null);
  useEffect(() => {
    const said = dayAndTime(value, Date.now());
    setText(inline ? lowerDay(said) : said);
  }, [value, inline]);
  return (
    <time dateTime={value}>
      {text ??
        `${new Date(value).toLocaleString("en-GB", {
          day: "numeric",
          month: "short",
          hour: "2-digit",
          minute: "2-digit",
          timeZone: "UTC",
        })} UTC`}
    </time>
  );
}
