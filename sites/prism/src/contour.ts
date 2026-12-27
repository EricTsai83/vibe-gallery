import { sheet, width, height, type CardSymbol } from "./print";
import type { reflection } from "./reflection";
import { contourNormals } from "./surface";
import { core } from "./orb";

const materials = { heart: 0, vortex: 1, spade: 2, star: 3 } as const;

type Light = { x: number; y: number } | ReturnType<typeof reflection>;

// The energy surfaces catch a wider arc of light than paper or hair.
export function contourLight(light: Light, symbol: CardSymbol) {
  const energy = symbol === "star" || symbol === "vortex";
  if ("turn" in light) {
    const azimuth = -0.46 + light.turn * (energy ? 1.35 : 1);
    const strength = light.grazing * (energy ? 1.34 : 1);
    return [
      Math.sin(azimuth) * strength,
      -Math.cos(azimuth) * strength,
      1,
      materials[symbol],
    ] as const;
  }
  const vortex = symbol === "vortex";
  const x = vortex ? (light.x - core.x / width) * 3 : (light.x - 0.5) * 2;
  const y = vortex
    ? (light.y - core.y / height) * 2.3 - 1
    : (light.y - 0.5) * 1.6 - 0.5;
  // Let the Flat light approach the surface normal without passing through it.
  const vertical = y < -0.4 ? y : -0.2 - 0.2 * Math.exp(-(y + 0.4) / 0.2);
  const scale = (energy ? 1.3 : 1) / Math.hypot(x, vertical, 0.38);
  return [x * scale, vertical * scale, 1, materials[symbol]] as const;
}

function surface(image: HTMLCanvasElement, symbol: CardSymbol) {
  const pixels = contourNormals(image, symbol);
  const tile = document.createElement("canvas");
  tile.width = pixels.width;
  tile.height = pixels.height;
  const layer = tile.getContext("2d")!;
  const draw = (ctx: CanvasRenderingContext2D) =>
    ctx.drawImage(tile, 0, 0, width, 2 * tile.height);
  return { pixels, layer, draw };
}

export function contourTexture(image: HTMLCanvasElement, symbol: CardSymbol) {
  const { pixels, layer, draw } = surface(image, symbol);
  layer.putImageData(pixels, 0, 0);
  const full = sheet();
  draw(full);
  return full.canvas;
}

// Canvas evaluates the same signed slopes and highlights as foil.wgsl.
export function canvasContour(image: HTMLCanvasElement, symbol: CardSymbol) {
  const { pixels, layer, draw } = surface(image, symbol);
  const data = pixels.data;
  const overlay = layer.createImageData(pixels.width, pixels.height);
  const out = overlay.data;
  return (ctx: CanvasRenderingContext2D, light: Light) => {
    const [lx, ly] = contourLight(light, symbol);
    for (let p = 0; p < data.length; p += 4) {
      if (!data[p + 3]) continue;
      const x = (data[p] - 128) / 127;
      const y = (data[p + 1] - 128) / 127;
      const facing = x * lx + y * ly;
      const blue = data[p + 2] / 255;
      let value: number;
      if (symbol === "star") {
        // Keep the brightest cores luminous on the shaded side.
        value = facing * (facing > 0 ? 1.55 : 1.05 - blue * 0.8);
        out[p] = value > 0 ? 174 : 0;
        out[p + 1] = value > 0 ? 255 : 80;
        out[p + 2] = value > 0 ? 233 : 76;
      } else if (symbol === "spade") {
        // A soft reflection rolls across the paper and sharpens on its lip.
        const rim = Math.max(0, blue * 2 - 1);
        const sheen = Math.max(0, 1 - Math.abs(facing - 0.15) * 5);
        value = blue < 0.25
          ? -0.42 + 0.36 * facing
          : facing * (0.6 + rim) + 0.24 * sheen * sheen;
        out[p] = value > 0 ? 255 : 33;
        out[p + 1] = value > 0 ? 196 + 44 * rim : 3;
        out[p + 2] = value > 0 ? 222 + 26 * rim : 37;
      } else if (symbol === "vortex" && blue > 0.5) {
        // The energy is self-lit. Let the ink define the only white core.
        value = 0.86 * facing - 0.24 * (x * x + y * y);
        out[p] = value > 0 ? 194 : 15;
        out[p + 1] = value > 0 ? 72 : 0;
        out[p + 2] = value > 0 ? 252 : 47;
      } else if (symbol === "vortex") {
        value = facing * 1.16;
        out[p] = value > 0 ? 221 : 47;
        out[p + 1] = value > 0 ? 243 : 5;
        out[p + 2] = value > 0 ? 255 : 106;
      } else {
        const glint = Math.max(0, facing) ** 4;
        value = facing * 1.02 + glint * 1.3;
        out[p] = value > 0 ? 255 - blue * 116 : 16;
        out[p + 1] = value > 0 ? 128 + 88 * blue + 290 * glint : 1;
        out[p + 2] = value > 0 ? 180 + 75 * blue + 120 * glint : 30;
      }
      out[p + 3] = data[p + 3] * Math.min(0.94, Math.abs(value));
    }
    layer.putImageData(overlay, 0, 0);
    draw(ctx);
  };
}
