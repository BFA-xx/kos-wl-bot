"use client";

import { useEffect, useState } from "react";

const day = (value: string, timeZone?: string) =>
  new Date(value).toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone,
  });

/** A day in the viewer's own time zone. The first paint is UTC. */
export function LocalDay({ value }: { value: string }) {
  const [text, setText] = useState(() => day(value, "UTC"));
  useEffect(() => setText(day(value)), [value]);
  return <time dateTime={value}>{text}</time>;
}
