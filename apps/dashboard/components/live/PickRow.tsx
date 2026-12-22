"use client";

import type { ReactNode } from "react";

/** One thing in a list that can be ticked. The whole line is the target. */
export function PickRow({
  checked,
  onChange,
  title,
  hint,
  art,
  disabled,
}: {
  checked: boolean;
  onChange: (checked: boolean) => void;
  title: ReactNode;
  hint?: ReactNode;
  art?: ReactNode;
  disabled?: boolean;
}) {
  return (
    <label className="kos-pick">
      <input
        type="checkbox"
        className="kos-check"
        checked={checked}
        disabled={disabled}
        onChange={(event) => onChange(event.target.checked)}
      />
      {art}
      <span className="min-w-0 flex-1">
        <span className="block break-words font-medium leading-snug">
          {title}
        </span>
        {hint ? (
          <span className="block text-sm text-kos-muted">{hint}</span>
        ) : null}
      </span>
    </label>
  );
}
