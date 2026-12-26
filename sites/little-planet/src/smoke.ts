// A continuous stream of small parcels. Existing smoke keeps its momentum
// when a gust reaches the chimney, so the plume bends from the bottom up.
export function chimney(c: CanvasRenderingContext2D) {
  const lifetime = 4.8;
  const count = 56;
  const wisps = Array.from({ length: count }, (_, i) => ({
    age: (-i * lifetime) / count,
    x: 0,
    y: 0,
    vx: 0,
    phase: 0,
  }));
  let clock = 0;
  function advance(dt: number, breeze: number) {
    clock += dt;
    for (const p of wisps) {
      const previous = p.age;
      p.age += dt;
      if (p.age < 0) continue;
      if (previous <= 0 || p.age >= lifetime) {
        p.age %= lifetime;
        p.phase = (clock - p.age) * 3.1;
        p.x = 861 + 3 * Math.sin(p.phase);
        p.y = 353;
        p.vx = 2;
      }
      const a = p.age;
      const elapsed = Math.min(dt, a);
      const current = 17 + breeze * 37 + 7 * Math.sin(clock * 1.3 - a);
      p.vx += (current + 6 * Math.sin(p.phase) - p.vx) * elapsed * 1.6;
      p.x += p.vx * elapsed;
      p.y -= (48 - 4.3 * a + 3 * Math.cos(p.phase)) * elapsed;
    }
  }
  // Start with a settled plume, including when reduced motion is enabled.
  for (let i = 0; i < 240; i++) advance(0.02, 0);

  const brush = document.createElement("canvas");
  brush.width = brush.height = 96;
  const ctx = brush.getContext("2d")!;
  const haze = ctx.createRadialGradient(48, 48, 0, 48, 48, 48);
  haze.addColorStop(0, "#fffef5");
  haze.addColorStop(0.46, "#f5faff88");
  haze.addColorStop(1, "#e7efff00");
  ctx.fillStyle = haze;
  ctx.fillRect(0, 0, 96, 96);
  return (dt: number, wind: number, rain: number, dark: number) => {
    if (dt > 0) advance(dt, wind + 0.42 * rain);
    c.save();
    c.beginPath();
    c.rect(760, 0, 494, 354);
    c.clip();
    for (const p of wisps) {
      const a = p.age;
      const radius = 8 + 6.4 * a;
      const opacity =
        (0.17 + 0.038 * Math.sin(p.phase * 0.74)) *
        Math.min(1, a * 9) *
        (1 - a / lifetime) ** 1.65;
      c.globalAlpha = opacity * (1 - 0.45 * dark - 0.23 * rain);
      for (let j = 0; j < 3; j++) {
        const swirl = p.phase + 0.93 * a + j * 2.09;
        const x = p.x + Math.cos(swirl) * radius * 0.54;
        const y = p.y + Math.sin(swirl) * radius * 0.38;
        const size = radius * (0.81 + 0.23 * Math.cos(swirl * 0.8));
        c.drawImage(brush, x - size, y - size, 2 * size, 2 * size);
      }
    }
    c.restore();
  };
}
