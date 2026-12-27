import { waveParameters, type Settings } from "./controls";

export function createWaves(ctx: CanvasRenderingContext2D, initial: Settings) {
  const { canvas } = ctx;
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  let params = waveParameters(initial);
  let frame: number | undefined;
  let last = 0;
  let phase = 0;

  // Coalesce input and resize events without restarting the animation clock.
  function schedule() {
    frame ??= requestAnimationFrame(draw);
  }

  const resize = new ResizeObserver(() => {
    const scale = Math.min(1.5, devicePixelRatio);
    canvas.width = Math.round(canvas.clientWidth * scale);
    canvas.height = Math.round(canvas.clientHeight * scale);
    schedule();
  });
  resize.observe(canvas);
  reduced.addEventListener("change", schedule);
  function resume() {
    last = 0;
    if (!document.hidden) schedule();
  }
  document.addEventListener("visibilitychange", resume);

  function draw(now: number) {
    frame = undefined;
    if (document.hidden || !canvas.width || !canvas.height) {
      last = 0;
      return;
    }
    if (!reduced.matches && params.speed > 0) {
      schedule();
      if (last && now - last < 32) return;
      if (last) phase += Math.min(80, now - last) * params.speed;
      last = now;
    } else {
      last = 0;
    }
    paint(ctx, params, phase);
  }

  return {
    update(settings: Settings) {
      params = waveParameters(settings);
      schedule();
    },
    dispose() {
      if (frame !== undefined) cancelAnimationFrame(frame);
      resize.disconnect();
      reduced.removeEventListener("change", schedule);
      document.removeEventListener("visibilitychange", resume);
    },
  };
}

function paint(
  ctx: CanvasRenderingContext2D,
  params: ReturnType<typeof waveParameters>,
  phase: number,
) {
  const { sin, cos, PI } = Math;
  const { width: w, height: h } = ctx.canvas;
  const height = Math.min(h * 0.39, w * 0.48) * params.height;
  const mix = params.ripple;
  ctx.clearRect(0, 0, w, h);
  ctx.globalCompositeOperation = "lighter";
  const gradient = ctx.createLinearGradient(0, 0, w, h * 0.2);
  gradient.addColorStop(0, "#02caff");
  gradient.addColorStop(0.23, "#11ebff");
  gradient.addColorStop(0.53, "#6044fd");
  gradient.addColorStop(0.84, "#d32cff");
  gradient.addColorStop(1, "#8623e9");
  ctx.fillStyle = gradient;
  const step = Math.max(w / 300, 3);
  let top = h, bottom = 0;
  for (let row = 0; row < 88; row++) {
    const r = row / 87;
    const angle = r * PI * 2;
    const z = cos(angle + phase * 0.4);
    const size = step * (0.22 + 0.125 * (1 + z));
    const offset = sin(angle) * step;
    ctx.globalAlpha = 0.2 + (0.4 + 0.2 * z) * (0.45 + mix * 0.55);
    // Particles in a row share a gradient and never overlap each other.
    // Batch them without losing the additive blend between different rows.
    ctx.beginPath();
    for (let x = 0; x < w; x += step) {
      const u = x / w;
      const y =
        h * 0.47 +
        height *
          (0.54 * sin(angle + u * 3.15 + phase * 0.7) +
            0.28 * cos(u * 8.6 - phase + angle * 0.45) +
            0.2 * sin(u * 13 + phase * 1.6 + r * 5) +
            0.12 * mix * sin(angle * 3 + u * 7 - phase));
      top = Math.min(top, y);
      bottom = Math.max(bottom, y + size);
      ctx.rect(x + offset, y, size, size);
    }
    ctx.fill();
  }
  // Bloom comes from the same particles, so peaks brighten as they overlap.
  ctx.globalAlpha = 0.88;
  ctx.filter = "blur(6px)";
  // Skip the empty margins, especially on tall phone screens.
  const start = Math.max(0, Math.floor(top));
  const rows = Math.min(h, Math.ceil(bottom)) - start;
  ctx.drawImage(ctx.canvas, 0, start, w, rows, 0, start, w, rows);
  ctx.filter = "none";
  ctx.globalAlpha = 1;
}
