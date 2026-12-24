import Link from "next/link";
import {
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
} from "react";
import { IconBack } from "@/components/icons";

/** Pinned above the thumb on phones, in place on wider screens. */
export function ActionBar({
  message,
  children,
}: {
  message?: string | null;
  children: ReactNode;
}) {
  const end = useRef<HTMLDivElement>(null);
  const [resting, setResting] = useState(false);
  const shown = Boolean(children);
  useEffect(() => {
    if (!end.current) return;
    const watch = new IntersectionObserver(([entry]) =>
      setResting(Boolean(entry?.isIntersecting)),
    );
    watch.observe(end.current);
    return () => watch.disconnect();
  }, [shown]);
  if (!shown) return null;
  return (
    <>
      <div
        data-resting={resting}
        className="fixed inset-x-0 bottom-0 z-20 kos-bar kos-dock border-t border-kos-border px-4 pb-[calc(16px+env(safe-area-inset-bottom))] pt-3 sm:px-6 md:sticky md:mt-3 md:border-0 md:px-0 md:py-4"
      >
        {message ? (
          <p role="alert" className="mb-2 text-sm text-kos-warn">
            {message}
          </p>
        ) : null}
        <div className="flex items-center gap-3">{children}</div>
      </div>
      <div ref={end} aria-hidden className="h-px" />
    </>
  );
}

export function BackLink({ className = "" }: { className?: string }) {
  return (
    <Link
      href="/me/raffles"
      aria-label="All raffles"
      className={`kos-focus kos-cut inline-flex h-11 w-11 items-center justify-center bg-kos-bg text-kos-fg [--cut:9px] md:-ml-1.5 md:w-auto md:gap-1 md:bg-transparent md:pr-3 md:text-[15px] md:font-medium md:text-kos-muted md:hover:text-kos-fg ${className}`}
    >
      <IconBack width={22} height={22} strokeWidth={2.25} />
      <span className="hidden md:inline">All raffles</span>
    </Link>
  );
}

/** How full the entry button is, from the steps done so far. */
export const fillStyle = (done: number, all: number) =>
  ({
    "--done": `${all ? Math.round((done / all) * 100) : 0}%`,
  }) as CSSProperties;
