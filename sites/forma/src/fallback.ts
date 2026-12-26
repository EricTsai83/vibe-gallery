import type { Draw } from "./strand";

// CPU path for browsers with WebGL disabled. Project the same curve as a
// chain of capsules, then shade the visible surface from its depth gradient.
export function fallback(canvas: HTMLCanvasElement): Draw {
  const ctx = canvas.getContext("2d")!;
  // Sample the softboxes once. The per-pixel pass only needs to look
  // up their intensity at the reflected elevation.
  const resolution = 1024; // Four units of elevation, from -2 to 2.
  const contrast = new Float32Array(4 * resolution + 1);
  const highlights = new Float32Array(contrast.length);
  const reflection = new Float32Array(contrast.length);
  for (let i = 0; i < contrast.length; i++) {
    const h = i / resolution - 2;
    const band = (pos: number, width: number) =>
      Math.exp(-(((h - pos) / width) ** 2));
    contrast[i] = 1 - 0.82 * band(0.09, 0.13);
    highlights[i] =
      (150 * band(0.55, 0.27) + 85 * band(0.27, 0.06)) * contrast[i] +
      212 * band(-0.31, 0.095) +
      145 * band(-0.155, 0.028) +
      128 * band(0.91, 0.075) +
      136 * band(-0.92, 0.05);
    reflection[i] = 0.85 * band(-0.64, 0.185) + 0.35 * band(-0.03, 0.03);
  }
  let image: ImageData, depth: Float32Array;
  return (path, color, light, progress) => {
    const n = canvas.width;
    if (!image || image.width !== n) {
      image = ctx.createImageData(n, n);
      depth = new Float32Array(n * n);
    }
    depth.fill(-Infinity);
    image.data.fill(0);
    const scale = n / 2;
    const extent = Math.round((progress * path.length) / 4);
    for (let k = 0; k < extent; k++) {
      const i = k * 4;
      const j = (i + 4) % path.length;
      const x = scale * (1 + path[i]),
        y = scale * (1 - path[i + 1]),
        z = scale * path[i + 2];
      const dx = scale * (path[j] - path[i]),
        dy = scale * (path[i + 1] - path[j + 1]),
        dz = scale * (path[j + 2] - path[i + 2]);
      const dr = scale * (path[j + 3] - path[i + 3]);
      const length2 = Math.max(0.0001, dx * dx + dy * dy - dr * dr);
      const stretch = dz / Math.sqrt(length2 * (length2 + dz * dz));
      const radius = scale * path[i + 3];
      const left = Math.max(0, Math.floor(x + Math.min(0, dx) - radius));
      const right = Math.min(n, x + Math.max(0, dx) + radius);
      const top = Math.max(0, Math.floor(y + Math.min(0, dy) - radius));
      const bottom = Math.min(n, y + Math.max(0, dy) + radius);
      for (let row = top; row < bottom; row++) {
        for (let col = left; col < right; col++) {
          const a = col - x,
            b = row - y;
          const dot = a * dx + b * dy + radius * dr;
          const span = radius * radius - a * a - b * b + (dot * dot) / length2;
          if (span <= 0) continue;
          const t = Math.max(
            0,
            Math.min(1, dot / length2 + stretch * Math.sqrt(span)),
          );
          const r = radius + dr * t;
          const h = r * r - (a - t * dx) ** 2 - (b - t * dy) ** 2;
          if (h <= 0) continue;
          const offset = row * n + col;
          depth[offset] = Math.max(depth[offset], z + t * dz + Math.sqrt(h));
        }
      }
    }
    // Take a one-sided derivative at silhouettes and crossings.
    const slope = (i: number, step: number) => {
      const left = depth[i - step] - depth[i];
      const right = depth[i] - depth[i + step];
      if (Math.abs(left) > 16) return Number.isFinite(right) ? right / 2 : 0;
      if (Math.abs(right) > 16) return left / 2;
      return (left + right) / 4;
    };
    for (let i = 0; i < depth.length; i++) {
      if (!Number.isFinite(depth[i])) continue;
      const a = slope(i, 2),
        b = -slope(i, 2 * n);
      const scale = 2 / (1 + a * a + b * b);
      const x = a * scale,
        z = scale - 1;
      const h =
        b * scale +
        (0.16 + light) * x -
        0.12 * z +
        0.14 * (1 - (2 * i) / (n * n));
      const index = Math.round((h + 2) * resolution);
      const sky = h > 0 ? 98 + 80 * h + 68 * z + 60 * x : 24 - 86 * h;
      const silver =
        sky * contrast[index] +
        highlights[index] +
        Math.max(0, z) * 190 * Math.exp(-(((Math.abs(x) - 0.72) / 0.1) ** 2));
      const bounce = reflection[index];
      for (let c = 0; c < 3; c++) {
        image.data[4 * i + c] =
          ((0.94 + c * 0.03) * silver * (1 - bounce) +
            bounce * color[c] * (242 + 60 * x)) *
          (0.88 + (depth[i] / n) * 0.42);
      }
      image.data[4 * i + 3] = 255;
    }
    ctx.putImageData(image, 0, 0);
  };
}
