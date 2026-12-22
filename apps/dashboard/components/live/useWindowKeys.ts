import { useEffect, useRef } from "react";

const STOPS =
  'a[href], button:not([disabled]), input:not([disabled]):not([type="hidden"]), select:not([disabled]), textarea:not([disabled])';

/**
 * Keyboard manners for a window over the page: it takes the focus, Tab stays
 * inside, Escape closes it, and the focus goes back where it came from. Put
 * the ref on the window and give it `tabIndex={-1}`.
 */
export function useWindowKeys<T extends HTMLElement>(
  open: boolean,
  onClose: () => void,
) {
  const ref = useRef<T>(null);
  const close = useRef(onClose);
  close.current = onClose;

  useEffect(() => {
    const box = ref.current;
    if (!open || !box) return;
    const before = document.activeElement as HTMLElement | null;
    if (!box.contains(before)) box.focus({ preventScroll: true });

    function onKeyDown(event: KeyboardEvent) {
      // A menu or a question opened from in here sits outside the box.
      if (event.defaultPrevented || !box!.contains(document.activeElement))
        return;
      if (event.key === "Escape") return close.current();
      if (event.key !== "Tab") return;
      const stops = [...box!.querySelectorAll<HTMLElement>(STOPS)].filter(
        (stop) => stop.checkVisibility?.() ?? true,
      );
      const last = stops[stops.length - 1];
      const at = document.activeElement;
      const edge = event.shiftKey ? stops[0] : last;
      if (at !== edge && !(event.shiftKey && at === box)) return;
      event.preventDefault();
      (event.shiftKey ? last : stops[0])?.focus();
    }
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("keydown", onKeyDown);
      before?.focus?.();
    };
  }, [open]);

  return ref;
}
