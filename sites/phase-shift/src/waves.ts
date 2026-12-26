type Controls = { rate: number; depth: number; mix: number };

export function paintWaves(
  canvas: HTMLCanvasElement,
  read: () => Controls,
  level: () => number,
) {
  const ctx = canvas.getContext("2d")!;
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  const { sin, cos, PI } = Math;
  let frame = 0,
    last = 0,
    amplitude = 0,
    phase = 0;
  let previous: Controls | undefined;
  const resize = new ResizeObserver(() => {
    const scale = Math.min(1.5, devicePixelRatio);
    canvas.width = Math.round(canvas.clientWidth * scale);
    canvas.height = Math.round(canvas.clientHeight * scale);
    previous = undefined;
  });
  resize.observe(canvas);
  function draw(now: number) {
    frame = requestAnimationFrame(draw);
    const settings = read();
    if (previous === settings && (reduced.matches || now - last < 32)) return;
    previous = settings;
    if (!reduced.matches) {
      amplitude += (level() - amplitude) * 0.2;
      phase +=
        Math.min(60, now - last) *
        (0.0001 + 0.000013 * settings.rate) *
        (0.14 + amplitude * 1.8);
    }
    last = now;
    const { width: w, height: h } = canvas;
    const height =
      Math.min(h * 0.39, w * 0.48) *
      (0.48 + settings.depth * 0.007 + amplitude * 0.19);
    const mix = settings.mix / 100;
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
    for (let row = 0; row < 88; row++) {
      const r = row / 87;
      const angle = r * PI * 2;
      const z = cos(angle + phase * 0.4);
      const size = step * (0.22 + 0.25 * (1 + z) * 0.5);
      ctx.globalAlpha =
        0.2 + (0.4 + 0.2 * z) * (0.45 + mix * 0.55 + amplitude * 0.55);
      for (let x = 0; x < w; x += step) {
        const u = x / w;
        const y =
          h * 0.47 +
          height *
            (0.54 * sin(angle + u * 3.15 + phase * 0.7) +
              0.28 * cos(u * 8.6 - phase + angle * 0.45) +
              0.2 * sin(u * 13 + phase * 1.6 + r * 5) +
              0.12 * mix * sin(angle * 3 + u * 7 - phase));
        ctx.fillRect(x + sin(angle) * step, y, size, size);
      }
    }
    // Bloom comes from the same particles, so peaks brighten as they overlap.
    ctx.globalAlpha = 0.87;
    ctx.filter = "blur(6px)";
    ctx.drawImage(canvas, 0, 0);
    ctx.filter = "none";
    ctx.globalAlpha = 1;
  }
  frame = requestAnimationFrame(draw);
  return () => {
    cancelAnimationFrame(frame);
    resize.disconnect();
  };
}
