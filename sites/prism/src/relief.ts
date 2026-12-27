import { height, sheet, width } from "./print";

export type Stroke = {
  erase: boolean;
  size: number;
  path: string;
};

export type Relief = {
  auto: boolean;
  strokes: Stroke[];
  depth: number;
  shine: number;
};

export const defaultRelief: Relief = {
  auto: true,
  strokes: [],
  depth: 55,
  shine: 65,
};

// Work at half resolution, as in the Archive. A stroke is a vector path in
// print coordinates, so changing the viewport never changes its placement.
const w = width / 2;
const h = height / 2;

function blur(values: Float32Array, radius: number) {
  const temp = new Float32Array(values.length);
  const span = radius * 2 + 1;
  for (let row = 0; row < values.length; row += w) {
    let sum = values[row] * radius;
    for (let x = 0; x <= radius; x++) sum += values[row + x];
    for (let x = 0; x < w; x++) {
      temp[row + x] = sum / span;
      sum +=
        values[row + Math.min(w - 1, x + radius + 1)] -
        values[row + Math.max(0, x - radius)];
    }
  }
  for (let x = 0; x < w; x++) {
    let sum = temp[x] * radius;
    for (let y = 0; y <= radius; y++) sum += temp[y * w + x];
    for (let y = 0; y < h; y++) {
      values[y * w + x] = sum / span;
      sum +=
        temp[Math.min(h - 1, y + radius + 1) * w + x] -
        temp[Math.max(0, y - radius) * w + x];
    }
  }
}

export function studioNormals(
  image: HTMLCanvasElement,
  { auto, strokes }: Relief,
) {
  const ctx = sheet(0.5, { willReadFrequently: true });
  ctx.drawImage(image, 0, 0);
  const pixels = ctx.getImageData(0, 0, w, h);
  const data = pixels.data;
  // Red raises the surface, green suppresses the underlying contours.
  // Opaque strokes replace both channels, so painting over an erasure works.
  ctx.fillStyle = "#000";
  ctx.fillRect(0, 0, width, height);
  ctx.lineCap = ctx.lineJoin = "round";
  for (const stroke of strokes) {
    ctx.strokeStyle = stroke.erase ? "#0f0" : "#f00";
    ctx.lineWidth = stroke.size;
    ctx.stroke(new Path2D(stroke.path));
  }
  const mask = ctx.getImageData(0, 0, w, h).data;
  const ink = new Float32Array(w * h);
  const paint = new Float32Array(w * h);
  for (let i = 0; i < ink.length; i++) {
    const p = i * 4;
    const r = data[p],
      g = data[p + 1],
      b = data[p + 2];
    const chroma = Math.max(r, g, b) - Math.min(r, g, b);
    ink[i] = (0.3 * r + 0.59 * g + 0.11 * b + 0.2 * chroma) / 255;
    paint[i] = mask[p] / 255;
  }
  blur(ink, 1);
  if (strokes.length) {
    blur(paint, 2);
    blur(paint, 2);
  }
  // Differentiate the image separately from the brush. Erasing removes
  // the automatic effect without cutting a sharp groove around the eraser.
  for (let i = 0; i < ink.length; i++) {
    const p = i * 4;
    const x = i % w;
    const left = x ? i - 1 : i;
    const right = x < w - 1 ? i + 1 : i;
    const up = i >= w ? i - w : i;
    const down = i < ink.length - w ? i + w : i;
    const amount = (auto ? 1 - mask[p + 1] / 255 : 0) + paint[i];
    const dx =
      (ink[left] - ink[right]) * amount * 3 + (paint[left] - paint[right]) * 4;
    const dy =
      (ink[up] - ink[down]) * amount * 3 + (paint[up] - paint[down]) * 4;
    const scale = 127 / Math.sqrt(1 + dx * dx + dy * dy);
    data[p] = 128 + dx * scale;
    data[p + 1] = 128 + dy * scale;
    data[p + 2] = 0;
    data[p + 3] = 255;
  }
  return pixels;
}
