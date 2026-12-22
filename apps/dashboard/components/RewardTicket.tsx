import { DrawnArt } from "@/components/live/DrawnArt";

/** A reward: its art and its price. */
export function RewardTicket({
  title,
  cost,
  dim = false,
  className = "",
}: {
  title: string;
  cost: number;
  dim?: boolean;
  className?: string;
}) {
  return (
    <div className={`group relative ${className}`}>
      <div
        className={`kos-art kos-cut aspect-[5/4] w-full transition-[transform,filter,opacity] duration-300 [--cut:22px] group-hover:-translate-y-1 ${dim ? "opacity-50 grayscale" : ""}`}
      >
        <DrawnArt name={title} initials={false} />
      </div>
      <span className="absolute bottom-0 right-0 bg-kos-bg px-3 pb-0.5 pt-1.5 text-xl font-semibold tabular-nums tracking-[-0.02em]">
        {cost.toLocaleString("en-US")}
        <span className="ml-1 text-sm font-medium tracking-normal text-kos-muted">
          pts
        </span>
      </span>
    </div>
  );
}
