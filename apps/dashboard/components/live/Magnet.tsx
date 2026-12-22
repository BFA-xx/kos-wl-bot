"use client";

import { useEffect } from "react";

const REACH = 64;
const PULL = 0.32;
const LIMIT = 12;

interface Pulled {
  x: number;
  y: number;
  vx: number;
  vy: number;
}

/**
 * Buttons marked `data-magnetic` lean towards a mouse that comes close and
 * spring back when it leaves. One listener serves the whole page. It sets
 * `translate`, so a button's own `transform` keeps working.
 */
export function Magnet() {
  useEffect(() => {
    if (
      !matchMedia("(hover: hover) and (pointer: fine)").matches ||
      matchMedia("(prefers-reduced-motion: reduce)").matches
    )
      return;
    const pulled = new Map<HTMLElement, Pulled>();
    let mouse: { x: number; y: number } | null = null;
    let frame = 0;

    function draw() {
      frame = 0;
      let moving = false;
      for (const element of document.querySelectorAll<HTMLElement>(
        "[data-magnetic]",
      )) {
        const state = pulled.get(element) ?? { x: 0, y: 0, vx: 0, vy: 0 };
        let toX = 0;
        let toY = 0;
        if (mouse && !element.matches(":disabled")) {
          const box = element.getBoundingClientRect();
          const left = box.left - state.x;
          const top = box.top - state.y;
          const outX = Math.max(left - mouse.x, mouse.x - left - box.width, 0);
          const outY = Math.max(top - mouse.y, mouse.y - top - box.height, 0);
          const near = 1 - Math.hypot(outX, outY) / REACH;
          if (near > 0) {
            const clamp = (value: number) =>
              Math.max(-LIMIT, Math.min(LIMIT, value * PULL * near));
            toX = clamp(mouse.x - left - box.width / 2);
            toY = clamp(mouse.y - top - box.height / 2);
          }
        }
        state.vx = (state.vx + (toX - state.x) * 0.16) * 0.72;
        state.vy = (state.vy + (toY - state.y) * 0.16) * 0.72;
        state.x += state.vx;
        state.y += state.vy;
        const still =
          Math.abs(state.vx) + Math.abs(state.vy) < 0.02 &&
          Math.abs(toX - state.x) + Math.abs(toY - state.y) < 0.05;
        if (still && !toX && !toY) {
          if (pulled.delete(element)) element.style.translate = "";
          continue;
        }
        pulled.set(element, state);
        element.style.translate = `${state.x.toFixed(2)}px ${state.y.toFixed(2)}px`;
        if (!still) moving = true;
      }
      if (moving) frame = requestAnimationFrame(draw);
    }
    const wake = () => {
      frame ||= requestAnimationFrame(draw);
    };
    const move = (event: PointerEvent) => {
      if (event.pointerType !== "mouse") return;
      mouse = { x: event.clientX, y: event.clientY };
      wake();
    };
    const leave = () => {
      mouse = null;
      wake();
    };
    document.addEventListener("pointermove", move, { passive: true });
    document.documentElement.addEventListener("pointerleave", leave);
    return () => {
      cancelAnimationFrame(frame);
      document.removeEventListener("pointermove", move);
      document.documentElement.removeEventListener("pointerleave", leave);
    };
  }, []);
  return null;
}
