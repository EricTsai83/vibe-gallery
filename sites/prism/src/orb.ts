// Measurements on the original 1060 × 1484 Silver Vortex print.
export const core = { x: 691, y: 380, radius: 144 };

// Feather the dark violet aura into the printed lightning. The brightness
// of each branch breaks up the halo without distorting the sphere itself.
export function shadeOrb(ctx: CanvasRenderingContext2D) {
  const { x, y, radius } = core;
  const outer = radius + 26;
  const size = outer * 2;
  const tile = ctx.getImageData(x - outer, y - outer, size, size);
  const data = tile.data;
  for (let i = 0; i < size * size; i++) {
    const dx = i % size + 0.5 - outer;
    const dy = Math.floor(i / size) + 0.5 - outer;
    const edge = Math.sqrt(dx * dx + dy * dy) - radius;
    if (edge < -40 || edge > 26) continue;
    const p = i * 4;
    const ink = data[p + 1] / 255;
    const reach = edge < 0 ? 40 : 26 - 13 * ink;
    const t = Math.min(1, Math.abs(edge) / reach);
    const shade = 0.85 * (1 - t * t * (3 - 2 * t));
    data[p] += (45 - data[p]) * shade;
    data[p + 1] *= 1 - shade;
    data[p + 2] += (76 - data[p + 2]) * shade;
  }
  ctx.putImageData(tile, x - outer, y - outer);
}
