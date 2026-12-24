"use client";

import Link from "next/link";
import { useEffect, useRef } from "react";
import { burst } from "@/components/live/burst";
import { StepHead } from "./SetupParts";

/** The end: what was set up, and the first raffle one press away. */
export function ReadyStep({
  slug,
  name,
  facts,
  hasServer,
  first,
}: {
  slug: string;
  name: string;
  facts: { label: string; value: string }[];
  hasServer: boolean;
  /** No raffle has run here yet. */
  first: boolean;
}) {
  const start = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const timer = window.setTimeout(() => burst(start.current), 250);
    return () => window.clearTimeout(timer);
  }, []);
  return (
    <>
      <StepHead
        title={`${name} is ready`}
        about={
          hasServer
            ? "Make a raffle and Mazli posts it, draws it and announces the winners."
            : "Add your Discord server when you want to run raffles."
        }
      />
      {facts.length > 0 ? (
        <dl className="mt-8 max-w-xl divide-y divide-kos-border border-y border-kos-border">
          {facts.map((fact) => (
            <div
              key={fact.label}
              className="flex min-h-12 items-baseline justify-between gap-6 py-3"
            >
              <dt className="shrink-0 text-[15px] text-kos-muted">
                {fact.label}
              </dt>
              <dd className="min-w-0 break-words text-right font-semibold">
                {fact.value}
              </dd>
            </div>
          ))}
        </dl>
      ) : null}
      <div ref={start} className="mt-8 flex max-w-xl flex-wrap gap-3">
        <Link
          href={
            hasServer ? `/${slug}/raffles/new` : `/onboarding?org=${slug}&add=1`
          }
          data-magnetic
          className="kos-btn-primary min-h-14 px-7 text-lg max-sm:w-full"
        >
          {!hasServer
            ? "Add a Discord server"
            : first
              ? "Make your first raffle"
              : "Make a raffle"}
        </Link>
        <Link
          href={`/${slug}/dashboard`}
          className="kos-btn min-h-14 px-6 text-base max-sm:w-full"
        >
          Open the dashboard
        </Link>
      </div>
    </>
  );
}
