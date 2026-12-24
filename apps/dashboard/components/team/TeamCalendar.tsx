"use client";

import Link from "next/link";
import { Calendar } from "@/components/calendar/Calendar";
import { IconPlus } from "@/components/icons";
import { useCan, useOrg } from "@/lib/org-context";
import { PERMISSIONS } from "@/lib/permissions";

export function TeamCalendar() {
  const { slug, name } = useOrg();
  const canCreate = useCan(PERMISSIONS.RAFFLE_CREATE);
  return (
    <Calendar
      source={`/api/${slug}/calendar`}
      base={`/${slug}/`}
      name={name}
      slug={slug}
      shareNote="Shows raffles only. Drafts, raids and campaigns stay with your team. The link opens for anyone signed in to Mazli and keeps itself up to date."
    >
      {canCreate ? (
        <Link
          href={`/${slug}/raffles/new`}
          className="kos-btn-primary kos-focus min-h-11"
        >
          <IconPlus strokeWidth={2.25} /> New raffle
        </Link>
      ) : null}
    </Calendar>
  );
}
