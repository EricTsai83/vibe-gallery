import { smoothstep } from "./easing.ts";
import { mist } from "./atmosphere";
const { abs, min, max, sin, sqrt } = Math;

// A seamless sheet of ripples. Long streaks of clear water carry smaller
// patches of foam downstream. Wrap the time coordinate, never the falls.
function ripples() {
  const field = new Float32Array(128 * 512);
  for (const [width, height, strength] of [
    [12, 32, 0.44],
    [5, 16, 0.35],
    [2, 8, 0.24],
    [1, 2, 0.15],
  ]) {
    const cols = Math.ceil(128 / width) + 1;
    const grid = Float32Array.from(
      { length: (cols * 512) / height },
      (_, i) => {
        const n = sin(i * 37.819 + width) * 78315.71;
        return n - Math.floor(n) - 0.5;
      },
    );
    for (let y = 0; y < 512; y++) {
      const a = Math.floor(y / height) * cols;
      const b = (a + cols) % grid.length;
      const f = smoothstep((y % height) / height);
      for (let x = 0; x < 128; x++) {
        const j = Math.floor(x / width);
        const t = smoothstep((x % width) / width);
        const top = grid[a + j] + t * (grid[a + j + 1] - grid[a + j]);
        const bottom = grid[b + j] + t * (grid[b + j + 1] - grid[b + j]);
        field[y * 128 + x] += strength * (top + (bottom - top) * f);
      }
    }
  }
  return field;
}

const field = ripples();
// Droplets separate from the moving sheet and fan out as they fall.
const spray = Array.from({ length: 150 }, (_, i) => ({
  start: 795 + 150 * (0.5 + field[i]),
  side: (i % 2 ? -1 : 1) * (0.55 + field[i + 241]),
  speed: 0.86 + field[i + 782] * 0.8,
  phase: (0.618 * i) % 1,
}));

const top = 730;
const rows = Array.from({ length: 400 }, (_, i) => {
  const y = top + i;
  const bend = smoothstep((y - 748) / 38);
  const depth = max(0, y - 768);
  // Invert distance = initial speed * time + gravity * time² / 2.
  const seconds = depth
    ? (sqrt(90 ** 2 + 980 * depth) - 90) / 490
    : (y - 768) / 95;
  return {
    seconds,
    center:
      830 + 9 * smoothstep(i / 25) + 32 * bend + 6 * smoothstep(depth / 118),
    width:
      36 - 7 * smoothstep(i / 27) + 14 * bend + 10 * smoothstep(depth / 260),
    light:
      0.26 * Math.exp(-(((y - 777) / 18) ** 2)) +
      0.14 * Math.exp(-(((y - 734) / 8) ** 2)),
    spray: smoothstep((y - 884) / 222),
    opacity: smoothstep(i / 10) * (1 - smoothstep((y - 937) / 186)),
  };
});

export function waterfall(c: CanvasRenderingContext2D) {
  const sheet = document.createElement("canvas");
  // Leave room for a swollen stream blown sideways by a gust.
  const width = 208;
  sheet.width = width;
  sheet.height = rows.length;
  const layer = sheet.getContext("2d")!;
  const frame = layer.createImageData(sheet.width, sheet.height);
  const pixels = frame.data;
  let flow = 0;
  let drift = 0;

  return (dt: number, age: number, rain: number, wind: number) => {
    flow += dt * (1 + 0.12 * rain);
    drift += dt * (1 + wind * 0.24);
    pixels.fill(0);
    for (let i = 0; i < rows.length; i++) {
      const row = rows[i];
      const offset = i * width;
      // A surge reaches the crest before it reaches the spray below.
      const arrival = age - row.seconds - 0.39;
      const surge =
        smoothstep(arrival * 2.8) * smoothstep((3.6 - arrival) * 0.6);
      const power = surge + rain * 0.56;
      const center = row.center - 770 + row.spray * wind * 11;
      const radius = row.width + power * (3 + 6 * row.spray);
      const t = (row.seconds - flow) * 188;
      const a = (Math.floor(t) & 511) * 128;
      const b = (a + 128) & 65535;
      const f = t - Math.floor(t);
      const slower = t * 0.72 + 183;
      const eddy = (Math.floor(slower) & 511) * 128;
      const next = (eddy + 128) & 65535;
      const blend = slower - Math.floor(slower);
      for (let x = Math.ceil(center - radius); x <= center + radius; x++) {
        const u = (x - center) / radius;
        const position = 63 + u * 59;
        const j = Math.round(position);
        const swirl = field[eddy + j] * (1 - blend) + field[next + j] * blend;
        const lane = position + swirl * 4;
        const k = Math.floor(lane);
        const mix = lane - k;
        const wave =
          (field[a + k] * (1 - mix) + field[a + k + 1] * mix) * (1 - f) +
          (field[b + k] * (1 - mix) + field[b + k + 1] * mix) * f;
        const foam = smoothstep(
          0.39 + 2.45 * wave + swirl * 0.56 + row.light + 0.14 * power,
        );
        const rim = smoothstep((abs(u) - 0.76) * 4);
        const light = min(
          1,
          foam * 0.73 + 0.19 * rim + 0.13 * u + row.light + 0.12,
        );
        const alpha =
          row.opacity *
          smoothstep((1 - abs(u)) * 7 + wave) *
          (0.72 + 0.22 * foam) *
          (1 - row.spray * (1 - foam));
        const p = (offset + x) * 4;
        pixels[p] = 60 + 193 * light;
        pixels[p + 1] = 121 + 134 * light;
        pixels[p + 2] = 164 + 91 * light;
        pixels[p + 3] = 255 * alpha;
      }
    }
    layer.putImageData(frame, 0, 0);
    c.drawImage(sheet, 770, top);
    c.save();
    const surge =
      smoothstep((age - 0.94) * 1.8) * smoothstep((4.85 - age) * 0.65);
    const volume = 0.65 + rain * 0.38 + surge * 0.74;
    c.fillStyle = "#f6fcff";
    for (const drop of spray) {
      const t = (flow * drop.speed + drop.phase) % 1;
      const d = t * t;
      const x = 876 + drop.side * (70 + 68 * volume * d) + 18 * wind * d;
      const y = drop.start + (1130 - drop.start) * (0.43 * t + 0.57 * d);
      c.globalAlpha = 0.64 * sin(t * Math.PI) * min(1, volume);
      c.beginPath();
      c.ellipse(
        x,
        y,
        0.65 + t * 0.56,
        1.5 + 2 * t,
        -0.2 * drop.side,
        0,
        2 * Math.PI,
      );
      c.fill();
    }
    // Fine spray loses downward speed and follows the crosswind into cloud.
    for (let i = 0; i < 19; i++) {
      const t = (drift * (0.42 + (i % 5) * 0.048) + i * 0.618) % 1;
      const x = 878 + sin(i * 12.3) * (34 + volume * t * 86) + wind * 33 * t;
      const y = 966 + (168 + 25 * sin(i * 3.8)) * (1 - (1 - t) ** 2);
      const size = (64 + 138 * t) * (0.85 + volume * 0.18);
      c.globalAlpha = sin(t * Math.PI) * (0.11 + volume * 0.13);
      c.drawImage(mist, x - size / 2, y - size * 0.39, size, size * 0.78);
    }
    c.restore();
  };
}
