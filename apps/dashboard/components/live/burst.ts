/** Throws small cut squares out of an element, in the page's own colours. */
export function burst(from: HTMLElement | null): void {
  if (!from || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const box = from.getBoundingClientRect();
  const layer = document.createElement("div");
  layer.setAttribute("aria-hidden", "true");
  layer.style.cssText =
    "position:fixed;inset:0;overflow:hidden;pointer-events:none;z-index:60";
  const colours = ["--kos-primary", "--kos-hot", "--kos-fg", "--kos-ok"];
  const styles = getComputedStyle(from);
  document.body.append(layer);
  const flights = Array.from({ length: 34 }, (_, index) => {
    const piece = document.createElement("i");
    const size = 8 + Math.random() * 14;
    const x = box.left + box.width * Math.random();
    const y = box.top + box.height * 0.4;
    piece.style.cssText = `position:absolute;left:${x}px;top:${y}px;width:${size}px;height:${size}px;background:rgb(${styles.getPropertyValue(colours[index % colours.length]!)});clip-path:polygon(0 0,65% 0,100% 35%,100% 100%,35% 100%,0 65%)`;
    layer.append(piece);
    const drift = (Math.random() - 0.5) * 420;
    const rise = 130 + Math.random() * 260;
    const spin = (Math.random() - 0.5) * 900;
    return piece.animate(
      [
        { transform: "translate(0,0) rotate(0) scale(.3)", opacity: 1 },
        {
          transform: `translate(${drift * 0.7}px,${-rise}px) rotate(${spin * 0.6}deg) scale(1)`,
          opacity: 1,
          offset: 0.38,
          easing: "cubic-bezier(.4,0,.9,.6)",
        },
        {
          transform: `translate(${drift * 0.94}px,${innerHeight * 0.4}px) rotate(${spin * 0.9}deg) scale(.9)`,
          opacity: 1,
          offset: 0.85,
        },
        {
          transform: `translate(${drift}px,${innerHeight * 0.6}px) rotate(${spin}deg) scale(.9)`,
          opacity: 0,
        },
      ],
      {
        duration: 1300 + Math.random() * 700,
        easing: "cubic-bezier(.1,.8,.3,1)",
        fill: "forwards",
      },
    ).finished;
  });
  void Promise.allSettled(flights).then(() => layer.remove());
}
