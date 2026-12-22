"use client";

import { useRef, useState } from "react";
import { useOrg } from "@/lib/org-context";
import { Reveal } from "@/components/live/Reveal";

/**
 * A picture you can drop on, click, or paste a link for. It shows the picture
 * in the shape it will have, and hands back its address.
 */
export function ImageDrop({
  value,
  onChange,
  label,
  square = false,
}: {
  value: string;
  onChange: (url: string) => void;
  label?: string;
  /** For logos. Everything else is a wide banner. */
  square?: boolean;
}) {
  const { slug } = useOrg();
  const inputRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [drag, setDrag] = useState(false);
  const [linking, setLinking] = useState(false);
  const what = label?.toLowerCase() ?? "picture";

  async function upload(file: File) {
    setBusy(true);
    setError(null);
    const fd = new FormData();
    fd.append("file", file);
    const res = await fetch(`/api/${slug}/upload`, {
      method: "POST",
      body: fd,
    });
    const body = await res.json().catch(() => ({}));
    setBusy(false);
    if (res.ok && body.url) onChange(body.url);
    else setError(body.error ?? "That didn’t upload. Try again.");
  }

  return (
    <div className={square ? "w-full sm:w-56" : "min-w-0"}>
      {label ? (
        <p className="mb-1.5 text-[15px] font-semibold">{label}</p>
      ) : null}
      <button
        type="button"
        aria-label={
          value ? `Change the ${what}` : `Choose a ${what} or drop it here`
        }
        aria-busy={busy || undefined}
        onClick={() => inputRef.current?.click()}
        onDragOver={(event) => {
          event.preventDefault();
          setDrag(true);
        }}
        onDragLeave={() => setDrag(false)}
        onDrop={(event) => {
          event.preventDefault();
          setDrag(false);
          const file = event.dataTransfer.files?.[0];
          if (file) void upload(file);
        }}
        className={`kos-focus group relative flex items-center justify-center overflow-hidden rounded-xl text-center transition-colors ${
          square ? "h-32 w-32" : "aspect-[3/1] w-full max-w-xl"
        } ${
          value
            ? ""
            : `border-2 border-dashed ${drag ? "border-kos-primary" : "border-kos-border hover:border-kos-muted"}`
        }`}
      >
        {value ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={value}
            alt=""
            className={`h-full w-full object-cover transition-transform duration-300 ${drag ? "scale-105 opacity-40" : "group-hover:scale-[1.03]"}`}
          />
        ) : null}
        <span
          className={
            value
              ? `absolute inset-x-0 bottom-0 bg-[#000]/70 px-2 py-1.5 text-sm font-medium text-[#fff] transition-opacity ${busy || drag ? "" : "opacity-0 group-hover:opacity-100 group-focus-visible:opacity-100"}`
              : "px-3 text-[15px] text-kos-muted"
          }
        >
          {busy
            ? "Uploading…"
            : drag
              ? "Drop it"
              : value
                ? "Change"
                : square
                  ? "Drop or choose a logo"
                  : "Drop a picture here or choose one"}
        </span>
      </button>
      <input
        ref={inputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={(event) => {
          const file = event.target.files?.[0];
          if (file) void upload(file);
          // The same file can be chosen again after a failed try.
          event.target.value = "";
        }}
      />
      <div className="flex gap-4 text-sm font-medium text-kos-muted">
        <button
          type="button"
          aria-expanded={linking}
          className="kos-focus min-h-11 rounded-lg hover:text-kos-fg"
          onClick={() => setLinking(!linking)}
        >
          Use a link
        </button>
        {value ? (
          <button
            type="button"
            className="kos-focus min-h-11 rounded-lg hover:text-kos-fg"
            onClick={() => onChange("")}
          >
            Remove
          </button>
        ) : null}
      </div>
      <Reveal open={linking} focus>
        <input
          className="kos-input mb-1 min-h-11 max-w-xl"
          placeholder="https://"
          aria-label={`${label ?? "Picture"} link`}
          value={value}
          onChange={(event) => onChange(event.target.value)}
        />
      </Reveal>
      {error ? (
        <p role="alert" className="text-sm text-kos-hot">
          {error}
        </p>
      ) : null}
    </div>
  );
}
