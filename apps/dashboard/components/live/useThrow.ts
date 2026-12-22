"use client";

import { useEffect, useRef, type MouseEvent, type PointerEvent } from "react";

/** Pulled this far, or flicked this fast (px per ms), a card goes. */
const FAR = 80;
const FAST = 0.55;

/** Whether letting go here throws the card. */
export function isThrown(by: number, speed: number): boolean {
  if (Math.abs(by) > FAR) return true;
  // A flick counts only in the direction the card has already moved.
  return Math.abs(by) > 14 && Math.abs(speed) > FAST && by * speed > 0;
}

/** How a card leans while it is pulled, from its speed and how far it is. */
export function lean(by: number, speed: number): number {
  const angle = speed * 9 + by * 0.012;
  return Math.max(-16, Math.min(16, angle));
}

/**
 * Lets a card be dragged and thrown sideways. It leans with the speed of the
 * hand, straightens when the hand stops, and follows a flick. Spread `area` on
 * the element that holds the card and put `card` on the card itself.
 */
export function useThrow({
  enabled,
  onThrow,
}: {
  enabled: boolean;
  /** -1 when thrown to the left, 1 to the right. */
  onThrow: (direction: -1 | 1) => void;
}) {
  const card = useRef<HTMLDivElement>(null);
  const pull = useRef<{
    id: number;
    from: number;
    x: number;
    time: number;
    speed: number;
    angle: number;
    moved: boolean;
    frame: number;
  } | null>(null);
  const dragged = useRef(false);

  useEffect(
    () => () => {
      if (pull.current) cancelAnimationFrame(pull.current.frame);
    },
    [],
  );

  function draw() {
    const now = pull.current;
    const element = card.current;
    if (!now || !element) return;
    if (performance.now() - now.time > 40) now.speed *= 0.86;
    const by = now.x - now.from;
    now.angle += (lean(by, now.speed) - now.angle) * 0.2;
    element.style.transform = `perspective(1100px) translateX(${by}px) rotate(${now.angle.toFixed(2)}deg) rotateY(${(now.angle * -0.9).toFixed(2)}deg)`;
    now.frame = requestAnimationFrame(draw);
  }

  function end(event: PointerEvent) {
    const now = pull.current;
    pull.current = null;
    if (!now?.moved) return;
    cancelAnimationFrame(now.frame);
    const element = card.current;
    if (element) {
      element.style.transition = "";
      element.style.transform = "";
    }
    const speed = performance.now() - now.time > 90 ? 0 : now.speed;
    const by = event.clientX - now.from;
    if (event.type !== "pointercancel" && isThrown(by, speed))
      onThrow(by < 0 ? -1 : 1);
  }

  return {
    card,
    area: {
      onPointerDown(event: PointerEvent<HTMLElement>) {
        dragged.current = false;
        if (!enabled || event.button !== 0) return;
        pull.current = {
          id: event.pointerId,
          from: event.clientX,
          x: event.clientX,
          time: performance.now(),
          speed: 0,
          angle: 0,
          moved: false,
          frame: 0,
        };
      },
      onPointerMove(event: PointerEvent<HTMLElement>) {
        const now = pull.current;
        if (!now || now.id !== event.pointerId || !card.current) return;
        const time = performance.now();
        const step = Math.max(1, time - now.time);
        now.speed += ((event.clientX - now.x) / step - now.speed) * 0.4;
        now.x = event.clientX;
        now.time = time;
        if (now.moved || Math.abs(now.x - now.from) < 7) return;
        now.moved = dragged.current = true;
        event.currentTarget.setPointerCapture(event.pointerId);
        card.current.style.transition = "none";
        draw();
      },
      onPointerUp: end,
      onPointerCancel: end,
      onClickCapture(event: MouseEvent) {
        // Letting go of a card must not open it.
        if (!dragged.current) return;
        event.preventDefault();
        event.stopPropagation();
      },
    },
  };
}
