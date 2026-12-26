// Resize in illustration coordinates. A resumed scene starts with a zero time
// step so that time spent in a background tab never advances a walk or gust.
export function animate(
  c: CanvasRenderingContext2D,
  paint: (dt: number) => void,
) {
  const canvas = c.canvas;
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  // Reading MediaQueryList.matches in a frame can swallow a pending change
  // event in Chromium. Only update the cached preference from the event.
  let still = reduced.matches;
  let visible = false;
  let last = 0;
  let frame = 0;

  function tick(now: number) {
    const dt = last ? Math.min(0.05, (now - last) / 1000) : 0;
    last = now;
    paint(dt);
    frame = requestAnimationFrame(tick);
  }

  function sync() {
    cancelAnimationFrame(frame);
    last = 0;
    if (document.hidden || !visible) return;
    if (still) paint(0);
    else frame = requestAnimationFrame(tick);
  }

  function changeMotion(event: MediaQueryListEvent) {
    still = event.matches;
    sync();
  }

  const visibility = new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    sync();
  });
  const size = new ResizeObserver(() => {
    const side = Math.min(
      1600,
      Math.round(canvas.clientWidth * devicePixelRatio),
    );
    if (!side || (side === canvas.width && side === canvas.height)) return;
    canvas.width = canvas.height = side;
    c.setTransform(side / 1254, 0, 0, side / 1254, 0, 0);
    paint(0);
  });
  size.observe(canvas);
  visibility.observe(canvas);
  reduced.addEventListener("change", changeMotion);
  document.addEventListener("visibilitychange", sync);

  return {
    get still() {
      return still;
    },
    destroy() {
      visibility.disconnect();
      size.disconnect();
      reduced.removeEventListener("change", changeMotion);
      document.removeEventListener("visibilitychange", sync);
      cancelAnimationFrame(frame);
    },
  };
}
