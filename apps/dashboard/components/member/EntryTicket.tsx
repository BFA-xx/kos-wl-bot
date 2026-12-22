"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { burst } from "@/components/live/burst";
import { RaffleArt } from "./RaffleArt";

/** What someone holds once they have entered. It lands when they press Enter. */
export function EntryTicket({
  src,
  name,
  detail,
  fresh,
  children,
}: {
  src: string | null;
  name: string;
  detail: ReactNode;
  /** True just after entering, not when coming back to the page. */
  fresh: boolean;
  children?: ReactNode;
}) {
  const ticket = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (fresh) burst(ticket.current);
  }, [fresh]);
  return (
    <div className="my-5">
      <div
        ref={ticket}
        className={`kos-ticket flex min-h-[132px] bg-kos-primary text-kos-on ${fresh ? "kos-stamp" : ""}`}
      >
        <div className="flex w-[70%] min-w-0 flex-col justify-between gap-3 py-4 pl-6 pr-4">
          <span
            role="status"
            className="text-[34px] font-semibold leading-none tracking-[-0.045em]"
          >
            You’re in
          </span>
          <span className="min-w-0">
            <span className="block break-words font-semibold leading-tight">
              {name}
            </span>
            <span className="mt-0.5 block text-sm">{detail}</span>
          </span>
        </div>
        <RaffleArt
          src={src}
          name={name}
          lively
          className="min-h-full w-[30%]"
        />
      </div>
      {children}
    </div>
  );
}
