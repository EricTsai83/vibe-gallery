// A small, repeatable field shared by the horizon and the drifting spray.
const random = Float32Array.from({ length: 256 * 256 }, (_, i) => {
  const n = Math.sin(i * 7.926) * 43861.225;
  return n - Math.floor(n);
});

function noise(x: number, y: number) {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const a = (ix + 256 * iy) & 65535;
  const u = x - ix;
  const v = y - iy;
  const s = u * u * (3 - 2 * u);
  const t = v * v * (3 - 2 * v);
  return (
    (random[a] * (1 - s) + random[(a + 1) & 65535] * s) * (1 - t) +
    (random[(a + 256) & 65535] * (1 - s) + random[(a + 257) & 65535] * s) * t
  );
}

// Light the tops of the billows, with cooler shadows toward the horizon.
// Render once; the sky and spray use the same soft, uneven silhouettes.
function vapor(size: number, seed: number, softness = 19) {
  const puff = document.createElement("canvas");
  puff.width = puff.height = size;
  const ctx = puff.getContext("2d")!;
  const image = ctx.createImageData(size, size);
  const pixels = image.data;
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const u = x / size;
      const v = y / size;
      const r = Math.hypot(u - 0.5, v - 0.5);
      if (r > 0.5) continue;
      let n = 0;
      for (let k = 4; k <= 128; k *= 2) {
        n += ((noise(u * k + seed, v * k) - 0.5) * 1.8) / k ** 0.8;
      }
      const depth = 0.37 - r + n * 0.24;
      const shade = Math.min(
        1,
        Math.max(0, 1.4 * v - 0.35 + depth * 0.6 - n * 0.32),
      );
      const p = (y * size + x) * 4;
      pixels[p] = 261 - 106 * shade;
      pixels[p + 1] = 260 - 68 * shade;
      pixels[p + 2] = 255 - 32 * shade;
      pixels[p + 3] = 255 * Math.min(1, (0.5 - r) * 10, depth * softness);
    }
  }
  ctx.putImageData(image, 0, 0);
  return puff;
}

export const mist = vapor(128, 31, 5);
const clouds = [vapor(160, 50), vapor(160, 8), vapor(160, 93)];

// A low foreground bank hides the end of the water column. Its underside
// thins into the sky, leaving the cloud tops opaque across the spray.
function makeBank() {
  const bank = document.createElement("canvas");
  bank.width = 640;
  bank.height = 264;
  const c = bank.getContext("2d")!;
  const billows = [
    [95, 188, 184, 71],
    [158, 163, 157, 97],
    [216, 143, 183, 132],
    [288, 120, 208, 151],
    [375, 134, 207, 146],
    [446, 106, 165, 136],
    [531, 127, 196, 102],
    [250, 182, 244, 128],
    [339, 156, 141, 100],
    [403, 157, 198, 135],
    [495, 159, 199, 102],
  ];
  for (const [i, [x, y, w, h]] of billows.entries()) {
    c.drawImage(clouds[i % 3], x - w / 2, y - h / 2, w, h);
  }
  c.globalCompositeOperation = "destination-in";
  const fade = c.createLinearGradient(0, 150, 0, 229);
  fade.addColorStop(0, "white");
  fade.addColorStop(1, "transparent");
  c.fillStyle = fade;
  c.fillRect(0, 0, bank.width, bank.height);
  return bank;
}

const bank = makeBank();
export function cloudBank(c: CanvasRenderingContext2D, time: number) {
  c.drawImage(bank, 592 + 14 * Math.sin(time * 0.16), 982);
}

export function horizon(canvas: HTMLCanvasElement | null) {
  if (!canvas) return;
  const c = canvas.getContext("2d")!;
  const { width, height } = canvas;
  c.clearRect(0, 0, width, height);
  for (let layer = 0; layer < 3; layer++) {
    for (let i = 0; i < 76; i++) {
      const id = i + layer * 101;
      const x = (i / 72) * width - 40 + 30 * random[id];
      const rise =
        58 * noise((5 * x) / width, 33) +
        46 * noise((12 * x) / width, 13) +
        22 * noise(x / 37, 9);
      const y = height - rise + 31 * layer + 31 * random[id + 93];
      const size = 65 + 124 * random[id + 310];
      const h = size * (0.63 + random[id + 401] * 0.26);
      c.globalAlpha = [0.78, 0.86, 0.62][layer];
      c.drawImage(clouds[id % 3], x - size / 2, y - h / 2, size, h);
    }
  }
}

// Cache the spectrum separately from the animated spray.
function makeRainbow() {
  const rainbow = document.createElement("canvas");
  rainbow.width = 440;
  rainbow.height = 220;
  const layer = rainbow.getContext("2d")!;
  const arc = layer.createRadialGradient(220, 220, 122, 220, 220, 219);
  [
    "#ae8fff00",
    "#a28dff",
    "#7abaff",
    "#81edca",
    "#fff892",
    "#ffa654",
    "#ff8877",
    "#ff887700",
  ].forEach((color, i) => arc.addColorStop(i / 7, color));
  layer.fillStyle = arc;
  layer.fillRect(0, 0, 440, 220);
  layer.globalCompositeOperation = "destination-in";
  const fade = layer.createLinearGradient(0, 120, 0, 220);
  fade.addColorStop(0, "white");
  fade.addColorStop(1, "transparent");
  layer.fillStyle = fade;
  layer.fillRect(0, 0, 440, 220);
  return rainbow;
}

export const rainbow = makeRainbow();
