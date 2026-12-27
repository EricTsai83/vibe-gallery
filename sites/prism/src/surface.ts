import { core } from "./orb";
import { width } from "./print";

// Coordinates follow the original 1060 × 1484 artwork. Half resolution
// averages out the ink hatching before we build the relief.
const w = width / 2;
const hairline =
  "M230 43 H935 Q1042 154 1002 399 L960 480 L945 455 L900 570 L878 615 L790 469 L778 414 Q851 371 817 287 Q789 242 707 317 L660 274 L608 331 L617 255 L593 270 L548 186 L465 105 L427 155 L445 74 L354 130 L324 149 Q254 161 229 269 Q215 298 241 340 L233 435 L288 567 L211 529 L167 435 L110 499 L156 375 L50 439 L96 294 L56 252 L111 169 H217 Z";
// Stay outside the planet, helmet and hand. Cut out the floating rocks.
const arcs =
  "M320 40 H1019 V749 L731 749 L678 543 L611 552 L524 778 H351 L318 684 L468 603 L474 435 Q498 263 316 211 Z M320 77 L362 58 L335 124 L320 135 Z M340 162 L344 134 L377 119 L373 145 Z M817 133 L823 107 L851 97 L850 128 Z M917 339 L937 257 L1019 222 V279 L972 321 Z";

function smooth(src: Float32Array, radius: number) {
  const tmp = new Float32Array(src.length);
  const out = new Float32Array(src.length);
  for (let i = radius; i < src.length - radius; i++) {
    for (let j = -radius; j <= radius; j++) tmp[i] += src[i + j];
  }
  for (let i = w * radius; i < src.length - w * radius; i++) {
    for (let j = -radius; j <= radius; j++) out[i] += tmp[i + j * w];
    out[i] /= (radius * 2 + 1) ** 2;
  }
  return out;
}

const clamp = (x: number) => Math.max(0, Math.min(1, x));

export function contourNormals(image: HTMLCanvasElement, vortex: boolean) {
  const canvas = document.createElement("canvas");
  const h = vortex ? 400 : 320;
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d", { willReadFrequently: true })!;
  ctx.scale(0.5, 0.5);
  ctx.drawImage(image, 0, 0);
  const pixels = ctx.getImageData(0, 0, w, h);
  const data = pixels.data;
  // Keep cut edges out of the slope calculation. A fade at the mask
  // boundary prevents straight glints crossing the hairline or the UR tag.
  ctx.clearRect(0, 0, width, h * 2);
  ctx.fill(new Path2D(vortex ? arcs : hairline), "evenodd");
  const mask = ctx.getImageData(0, 0, w, h).data;
  const coverage = new Float32Array(w * h);
  for (let i = 0; i < coverage.length; i++) coverage[i] = mask[i * 4 + 3] / 255;
  const fade = smooth(coverage, vortex ? 4 : 7);
  const heights = new Float32Array(w * h);
  for (let i = 0; i < heights.length; i++) {
    const p = i * 4;
    const r = data[p],
      g = data[p + 1],
      b = data[p + 2];
    // Isolate the white-hot branches and their violet shoulders. For hair,
    // follow the magenta locks and the blue rim light, ignoring skin tones.
    heights[i] = vortex
      ? clamp((Math.min(r, b) * 0.55 + g * 0.45 - 82) / 161)
      : Math.sqrt(clamp(Math.max(r - 0.68 * g, b - 0.78 * r) / 210));
  }
  const fine = smooth(heights, 1);
  const broad = smooth(smooth(heights, 3), 3);
  function slope(i: number, step: number) {
    return (
      (fine[i - step] - fine[i + step]) * (vortex ? 1.18 : 1.55) +
      (broad[i - 2 * step] - broad[i + 2 * step]) * (vortex ? 1.3 : 6.1)
    );
  }
  for (let i = 0; i < heights.length; i++) {
    const p = i * 4;
    data[p + 3] = 0;
    if (!mask[p + 3] || fade[i] <= 0.48) continue;
    const x = i % w,
      y = Math.floor(i / w);
    let nx = slope(i, 1),
      ny = slope(i, w);
    let opacity = clamp(heights[i] * 1.4 + broad[i] * 0.72);
    let blue = clamp((x - 380) / 90);
    if (vortex) {
      const dx = 2 * x + 1 - core.x;
      const dy = 2 * y + 1 - core.y;
      const radius = Math.sqrt(dx * dx + dy * dy);
      const edge = core.radius - radius;
      if (edge > 0) {
        // Follow the printed spiral without adding a specular spot.
        nx = dx / 124 + nx * 0.52;
        ny = dy / 124 + ny * 0.52;
        opacity =
          clamp((radius - 16) / 36) * (1 - 0.68 * heights[i]) * clamp(edge / 8);
        blue = 1;
      } else {
        opacity =
          clamp(fine[i] * 2.35 + broad[i] * 0.56 - 0.17) *
          clamp((-edge - 3) / 7) *
          clamp((468 - radius) / 80);
        nx += (heights[i - 1] - heights[i + 1]) * 0.85;
        ny += (heights[i - w] - heights[i + w]) * 0.85;
        blue = 0;
      }
    }
    // RG stores the signed normal. B selects blast or bolt, or the hair tint.
    const scale = 127 / Math.sqrt(nx * nx + ny * ny + 1);
    data[p] = 128 + nx * scale;
    data[p + 1] = 128 + ny * scale;
    data[p + 2] = 255 * blue;
    data[p + 3] = 255 * opacity * clamp((fade[i] - 0.48) * 2.1);
  }
  return pixels;
}
