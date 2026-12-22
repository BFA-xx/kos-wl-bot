"use client";

import { forwardRef } from "react";
import { IconClose, IconSearch } from "@/components/icons";

/**
 * A search that is one square button until it is used. It opens when clicked
 * or focused and stays open while there is something in it.
 */
export const SearchField = forwardRef<
  HTMLInputElement,
  {
    value: string;
    onChange: (value: string) => void;
    label: string;
    placeholder: string;
    className?: string;
    /** Marks this as the page's own search, which owns the "/" key. */
    pageSearch?: boolean;
  }
>(function SearchField(
  { value, onChange, label, placeholder, className = "", pageSearch },
  ref,
) {
  return (
    <label
      className={`kos-search ${className}`}
      data-filled={value ? "" : undefined}
      title={value ? undefined : label}
    >
      <IconSearch
        width={19}
        height={19}
        className="pointer-events-none absolute left-[12px] top-1/2 -translate-y-1/2"
      />
      <input
        ref={ref}
        data-page-search={pageSearch || undefined}
        value={value}
        aria-label={label}
        placeholder={placeholder}
        autoComplete="off"
        spellCheck={false}
        enterKeyHint="search"
        onChange={(event) => onChange(event.target.value)}
        onKeyDown={(event) => {
          if (event.key !== "Escape") return;
          event.stopPropagation();
          if (value) onChange("");
          else event.currentTarget.blur();
        }}
      />
      {value ? (
        <button
          type="button"
          aria-label="Clear search"
          onClick={() => onChange("")}
          className="kos-focus absolute right-0 top-0 flex h-full w-11 items-center justify-center text-kos-muted hover:text-kos-fg"
        >
          <IconClose width={18} height={18} />
        </button>
      ) : null}
    </label>
  );
});
