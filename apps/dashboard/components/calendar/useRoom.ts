import { useLayoutEffect, useRef, useState } from "react";

/**
 * How wide an element is, and how tall it may be before the page has to
 * scroll: from its own top to the bottom of the window, less the page's edge.
 */
export function useRoom<T extends HTMLElement>(least: number) {
  const ref = useRef<T>(null);
  const [room, setRoom] = useState<{ width: number; height: number } | null>(
    null,
  );
  useLayoutEffect(() => {
    const element = ref.current;
    if (!element) return;
    const page = element.closest("main");
    function measure() {
      // Offsets, not the drawn box: the page is still sliding in.
      let top = 0;
      let at: HTMLElement | null = element;
      while (at) {
        top += at.offsetTop;
        at = at.offsetParent as HTMLElement | null;
      }
      const edge = page ? parseFloat(getComputedStyle(page).paddingBottom) : 0;
      const width = element!.clientWidth;
      const height = Math.max(
        least,
        Math.floor(window.innerHeight - top - edge),
      );
      setRoom((last) =>
        last?.width === width && last.height === height
          ? last
          : { width, height },
      );
    }
    measure();
    // Closing a notice above the calendar gives it more room.
    const watch = new ResizeObserver(measure);
    watch.observe(element);
    if (page) watch.observe(page);
    window.addEventListener("resize", measure);
    return () => {
      watch.disconnect();
      window.removeEventListener("resize", measure);
    };
  }, [least]);
  return { ref, room };
}
