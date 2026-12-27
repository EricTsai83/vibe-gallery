import { core } from "./orb";
import { width, type CardSymbol } from "./print";

// Coordinates follow the original 1060 × 1484 artwork. Half resolution
// averages out the ink hatching before we build the relief.
const w = width / 2;
const hairline =
  "M230 43 H935 Q1042 154 1002 399 L960 480 L945 455 L900 570 L878 615 L790 469 L778 414 Q851 371 817 287 Q789 242 707 317 L660 274 L608 331 L617 255 L593 270 L548 186 L465 105 L427 155 L445 74 L354 130 L324 149 Q254 161 229 269 Q215 298 241 340 L233 435 L288 567 L211 529 L167 435 L110 499 L156 375 L50 439 L96 294 L56 252 L111 169 H217 Z";
// Stay outside the planet, helmet and hand. Cut out the floating rocks.
const arcs =
  "M320 40 H1019 V749 L731 749 L678 543 L611 552 L524 778 H351 L318 684 L468 603 L474 435 Q498 263 316 211 Z M320 77 L362 58 L335 124 L320 135 Z M340 162 L344 134 L377 119 L373 145 Z M817 133 L823 107 L851 97 L850 128 Z M917 339 L937 257 L1019 222 V279 L972 321 Z";

// Each card bows gently across its short axis. Continue off-frame cards
// past the trim so the frame never becomes a raised edge.
const ace = {
  path: "M456 775 L586 543 Q589 537 596 540 L741 612 Q748 615 744 623 L632 861 Q629 867 623 864 L459 783 Q454 781 456 775 Z",
  x: 600, y: 702, dx: 0.9, dy: 0.44,
};
const playingCards = [
  { path: "M0 119 L62 93 L0 234 Z", x: 0, y: 160, dx: 0.85, dy: 0.52 },
  { path: "M67 251 L140 265 L224 370 L139 371 Z", x: 143, y: 315, dx: 0.83, dy: -0.56 },
  { path: "M0 565 L73 630 L0 659 Z", x: 0, y: 617, dx: 0.64, dy: -0.77 },
  { path: "M937 516 L977 425 L1059 399 L994 502 Z", x: 991, y: 460, dx: 0.88, dy: 0.48 },
  { path: "M828 789 L909 673 L1007 638 L944 773 Z", x: 920, y: 720, dx: 0.84, dy: 0.54 },
  ace,
];
const finger =
  "M460 799 L492 783 Q504 769 518 771 L544 756 Q625 739 653 745 Q625 804 553 817 L564 888 H436 Z";

// Follow the sky down to the planet. Exclude the portrait, tail and SSR tag.
const flares =
  "M41 164 H216 L233 41 H1019 V86 Q843 208 982 322 Q1060 435 934 631 Q805 562 630 560 L623 513 Q762 416 687 320 Q667 157 530 155 Q385 159 363 320 Q305 428 434 513 V560 Q223 563 41 696 Z";

const surfaces = {
  heart: { path: hairline, height: 320, feather: 7, fine: 1.55, broad: 6.1 },
  vortex: { path: arcs, height: 400, feather: 4, fine: 1.18, broad: 1.3 },
  spade: { path: playingCards.map((card) => card.path).join(" "), height: 440 },
  star: { path: flares, height: 360, feather: 4, fine: 1.45, broad: 2.5 },
};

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

// Shape the whole sheet of paper, independent of the ink printed on it.
// B runs from contact shadow (0) through paper (0.5) to bevel (1).
function playingCardNormals(
  ctx: CanvasRenderingContext2D,
  pixels: ImageData,
  coverage: Float32Array,
) {
  const edge = smooth(coverage, 2);
  const shadow = smooth(coverage, 5);
  const data = pixels.data;
  // Occlude the finished relief last so the finger doesn't get a bevel.
  ctx.clearRect(0, 0, width, pixels.height * 2);
  ctx.fill(new Path2D(finger));
  const hand = ctx.getImageData(0, 0, w, pixels.height).data;
  for (let i = 0; i < coverage.length; i++) {
    const p = i * 4;
    data[p + 3] = 0;
    if (!shadow[i] || hand[p + 3]) continue;
    const x = (i % w) * 2 + 1;
    const y = Math.floor(i / w) * 2 + 1;
    if (x < 39 || x > 1021) continue;
    // The six silhouettes are disjoint, including their contact shadows.
    const distance = (c: typeof ace) => (x - c.x) ** 2 + (y - c.y) ** 2;
    const card = playingCards.reduce((a, b) =>
      distance(a) < distance(b) ? a : b,
    );
    const u = (x - card.x) * card.dx + (y - card.y) * card.dy;
    // The held card tips back slightly against the finger.
    const bend = card === ace ? u / 186 - 0.1 : u / 102;
    const rim = clamp((1 - edge[i]) * 2.6);
    const nx = bend * card.dx + (edge[i - 1] - edge[i + 1]) * 5;
    const ny = bend * card.dy + (edge[i - w] - edge[i + w]) * 5;
    const scale = 127 / Math.hypot(nx, ny, 1);
    // Keep the black suit legible as the reflection passes over the face.
    const ink = card === ace ? 0.24 + 0.76 * clamp(data[p + 1] / 190) : 1;
    const inside = coverage[i] > 0;
    data[p] = 128 + nx * scale;
    data[p + 1] = 128 + ny * scale;
    data[p + 2] = inside ? 128 + rim * 127 : 0;
    data[p + 3] = 255 * (
      inside ? coverage[i] * Math.max(ink, rim) : clamp(shadow[i] * 2)
    );
  }
  return pixels;
}

export function contourNormals(
  image: HTMLCanvasElement,
  symbol: CardSymbol,
) {
  const canvas = document.createElement("canvas");
  const { path, height: h } = surfaces[symbol];
  const vortex = symbol === "vortex";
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
  ctx.fill(new Path2D(path), "evenodd");
  const mask = ctx.getImageData(0, 0, w, h).data;
  const coverage = new Float32Array(w * h);
  for (let i = 0; i < coverage.length; i++) coverage[i] = mask[i * 4 + 3] / 255;
  if (symbol === "spade") return playingCardNormals(ctx, pixels, coverage);
  const surface = surfaces[symbol];
  const fade = smooth(coverage, surface.feather);
  const heights = new Float32Array(w * h);
  for (let i = 0; i < heights.length; i++) {
    const p = i * 4;
    const r = data[p],
      g = data[p + 1],
      b = data[p + 2];
    if (symbol === "star") {
      // Green excess rejects the orange debris. Include the white-hot cores
      // in the slope so the highlights roll off both sides of each flare.
      heights[i] = clamp((g - 28) / 225) * clamp((g - r + 20) / 36);
      continue;
    }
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
      (fine[i - step] - fine[i + step]) * surface.fine +
      (broad[i - 2 * step] - broad[i + 2 * step]) * surface.broad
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
    if (symbol === "star") {
      blue = data[p] / 255;
      opacity =
        clamp((data[p + 1] - data[p] - 10) / 72) * clamp(fine[i] * 2.3) * 0.94;
    } else if (vortex) {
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
      // Steepen the orb and lightning together while keeping the core clear.
      nx *= 1.16;
      ny *= 1.16;
      opacity = clamp(opacity * 1.08);
    }
    // RG stores the signed normal. B controls the material tint.
    const scale = 127 / Math.sqrt(nx * nx + ny * ny + 1);
    data[p] = 128 + nx * scale;
    data[p + 1] = 128 + ny * scale;
    data[p + 2] = 255 * blue;
    data[p + 3] = 255 * opacity * clamp((fade[i] - 0.48) * 2.1);
  }
  return pixels;
}
