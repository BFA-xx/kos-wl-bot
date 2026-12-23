import { useEffect, useRef, type PointerEvent } from "react";

const PULL = 60;

/**
 * Turns sideways scrolling into steps: one flick is one step, however hard it
 * was and however long the trackpad lets it glide on. A new flick is told from
 * the glide of the last one by a rest, or by the pull getting faster again.
 */
export function flicks() {
  let pulled = 0;
  let last = 0;
  let stepped: number | null = null;
  let fresh = false;
  let low = 0;
  return {
    pull(size: number, time: number): 1 | -1 | 0 {
      // How fast, not how far: while the page is busy the browser saves up the
      // pulls and hands them over as one big one.
      const speed = (Math.abs(size) * 16) / Math.max(8, time - last);
      last = time;
      if (stepped !== null) {
        // A flick is still speeding up just after the step.
        if (fresh || time - stepped < 250) low = speed;
        fresh = false;
        const again = speed > low * 2 + 20;
        low = Math.min(low, speed);
        if (!again) return 0;
        pulled = 0;
        stepped = null;
      }
      pulled += size;
      if (Math.abs(pulled) < PULL) return 0;
      stepped = time;
      fresh = true;
      return pulled > 0 ? 1 : -1;
    },
    /** The fingers are off and the glide is over. */
    rest() {
      pulled = 0;
      stepped = null;
    },
  };
}

/**
 * Steps back or on when the element is scrolled or swiped sideways.
 */
export function useSideways<T extends HTMLElement>(
  onStep: (by: 1 | -1) => void,
) {
  const ref = useRef<T>(null);
  const step = useRef(onStep);
  step.current = onStep;

  useEffect(() => {
    const element = ref.current;
    if (!element) return;
    const flick = flicks();
    let quiet: number | undefined;
    let frame = 0;
    function onWheel(event: WheelEvent) {
      if (Math.abs(event.deltaX) <= Math.abs(event.deltaY)) return;
      // Otherwise the browser takes it for "go back a page".
      event.preventDefault();
      window.clearTimeout(quiet);
      cancelAnimationFrame(frame);
      // Pulls that waited while the page was busy arrive before the next frame,
      // so wait for it before calling this a rest.
      quiet = window.setTimeout(() => {
        frame = requestAnimationFrame(flick.rest);
      }, 140);
      const by = flick.pull(event.deltaX, event.timeStamp);
      if (by !== 0) step.current(by);
    }
    element.addEventListener("wheel", onWheel, { passive: false });
    return () => {
      window.clearTimeout(quiet);
      cancelAnimationFrame(frame);
      element.removeEventListener("wheel", onWheel);
    };
  }, []);

  const start = useRef<{ x: number; y: number } | null>(null);
  const swipe = {
    onPointerDown(event: PointerEvent) {
      start.current =
        event.pointerType === "mouse"
          ? null
          : { x: event.clientX, y: event.clientY };
    },
    onPointerUp(event: PointerEvent) {
      const from = start.current;
      start.current = null;
      if (!from) return;
      const x = event.clientX - from.x;
      if (Math.abs(x) < PULL || Math.abs(event.clientY - from.y) > PULL) return;
      step.current(x < 0 ? 1 : -1);
    },
    onPointerCancel() {
      start.current = null;
    },
  };
  return { ref, swipe };
}
