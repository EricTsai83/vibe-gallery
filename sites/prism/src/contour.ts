import { sheet, width, height, type CardSymbol, type ReliefSurface } from "./print";
import type { reflection } from "./reflection";
import { contourNormals } from "./surface";
import { core } from "./orb";

const materials = { heart: 0, vortex: 1, spade: 2, star: 3, studio: 4 } as const;

type SurfaceSource = CardSymbol | ReliefSurface;
type Light = { x: number; y: number } | ReturnType<typeof reflection>;

// The energy surfaces catch a wider arc of light than paper or hair.
export function contourLight(light: Light, source: SurfaceSource, opacity = 1) {
  const symbol = typeof source === "string" ? source : "studio";
  const energy = symbol === "star" || symbol === "vortex";
  if ("turn" in light) {
    const azimuth = -0.46 + light.turn * (energy ? 1.35 : 1);
    const strength = light.grazing * (energy ? 1.34 : 1);
    return [
      Math.sin(azimuth) * strength,
      -Math.cos(azimuth) * strength,
      opacity,
      materials[symbol],
    ] as const;
  }
  const vortex = symbol === "vortex";
  const x = vortex ? (light.x - core.x / width) * 3 : (light.x - 0.5) * 2;
  const y = vortex
    ? (light.y - core.y / height) * 2.3 - 1
    : (light.y - 0.5) * 1.6 - 0.5;
  // Let the Flat light approach the surface normal without passing through it.
  const vertical = symbol === "studio" || y < -0.4
    ? y
    : -0.2 - 0.2 * Math.exp(-(y + 0.4) / 0.2);
  const scale = (energy ? 1.3 : 1) / Math.hypot(x, vertical, 0.38);
  return [x * scale, vertical * scale, 1, materials[symbol]] as const;
}

function surface(image: HTMLCanvasElement, source: SurfaceSource) {
  const pixels = typeof source === "string"
    ? contourNormals(image, source)
    : source.normals();
  const tile = document.createElement("canvas");
  tile.width = pixels.width;
  tile.height = pixels.height;
  const layer = tile.getContext("2d")!;
  const draw = (ctx: CanvasRenderingContext2D) =>
    ctx.drawImage(tile, 0, 0, width, 2 * tile.height);
  return { pixels, layer, draw };
}

export function contourTexture(image: HTMLCanvasElement, source: SurfaceSource) {
  const { pixels, layer, draw } = surface(image, source);
  layer.putImageData(pixels, 0, 0);
  const full = sheet();
  draw(full);
  return full.canvas;
}

// Canvas evaluates the same signed slopes and highlights as foil.wgsl.
export function canvasContour(image: HTMLCanvasElement, source: SurfaceSource) {
  const { pixels, layer, draw } = surface(image, source);
  const data = pixels.data;
  const overlay = layer.createImageData(pixels.width, pixels.height);
  const out = overlay.data;
  const symbol = typeof source === "string" ? source : "studio";
  const shadow = {
    studio: [12, 10, 32],
    star: [0, 80, 76],
    spade: [33, 3, 37],
    heart: [16, 1, 30],
    vortex: [47, 5, 106],
  }[symbol];
  const orbShadow = [15, 0, 47];
  return (ctx: CanvasRenderingContext2D, light: Light) => {
    const [lx, ly] = contourLight(light, source);
    const tilted = "turn" in light;
    for (let p = 0; p < data.length; p += 4) {
      if (!data[p + 3]) continue;
      const x = (data[p] - 128) / 127;
      const y = (data[p + 1] - 128) / 127;
      const facing = x * lx + y * ly;
      const blue = data[p + 2] / 255;
      let value: number;
      let shade = shadow;
      let r, g, b;
      if (typeof source !== "string") {
        const slope = facing * source.depth;
        const glint = Math.max(0, slope);
        value = slope * 1.35 + glint * glint * source.shine * 2;
        r = 232;
        g = 251;
        b = 255;
      } else if (symbol === "star") {
        // Keep the brightest cores luminous on the shaded side.
        const lit = tilted ? Math.min(1, Math.max(0, 0.5 + facing * 2)) : Number(facing > 0);
        const dark = 1.05 - blue * 0.8;
        value = facing * (dark + (1.55 - dark) * lit);
        r = 174;
        g = 255;
        b = 233;
      } else if (symbol === "spade") {
        const rim = Math.max(0, blue * 2 - 1);
        const offset = facing - 0.15;
        const sheen = tilted
          ? Math.max(0, 1 - (offset / 0.23) ** 2)
          : Math.max(0, 1 - Math.abs(offset) * 5);
        value = blue < 0.25
          ? -0.42 + 0.36 * facing
          : facing * (0.6 + rim) + 0.24 * sheen * sheen;
        r = 255;
        g = 196 + 44 * rim;
        b = 222 + 26 * rim;
      } else if (symbol === "vortex" && blue > 0.5) {
        // The energy is self-lit. Let the ink define the only white core.
        value = 0.86 * facing - 0.24 * (x * x + y * y);
        shade = orbShadow;
        r = 194;
        g = 72;
        b = 252;
      } else if (symbol === "vortex") {
        value = facing * 1.16;
        r = 221;
        g = 243;
        b = 255;
      } else {
        const glint = Math.max(0, facing) ** 4;
        value = facing * 1.02 + glint * 1.3;
        r = 255 - blue * 116;
        g = Math.min(255, 128 + 88 * blue + 290 * glint);
        b = Math.min(255, 180 + 75 * blue + 120 * glint);
      }
      // A broad light catches both sides as a ridge turns edge-on. Average
      // the signed lighting over its spread so the two tints overlap.
      const spread = tilted ? 0.42 * Math.sqrt(x * x + y * y) : 0;
      let amount = Math.abs(value);
      let mix = Number(value > 0);
      if (amount < spread) {
        amount = (value * value + spread * spread) / (2 * spread);
        mix = 0.5 + 0.5 * value / amount;
      }
      out[p] = shade[0] + (r - shade[0]) * mix;
      out[p + 1] = shade[1] + (g - shade[1]) * mix;
      out[p + 2] = shade[2] + (b - shade[2]) * mix;
      out[p + 3] = data[p + 3] * Math.min(0.94, amount);
    }
    layer.putImageData(overlay, 0, 0);
    draw(ctx);
  };
}
