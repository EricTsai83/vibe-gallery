import { sheet, width, height, type ReliefSurface } from "./print";
import type { reflection } from "./reflection";
import { contourNormals } from "./surface";
import { core } from "./orb";

type Light = { x: number; y: number } | ReturnType<typeof reflection>;

// Use the card's overhead light in 3D and a moving key light in Flat.
export function contourLight(light: Light, vortex: boolean) {
  const x =
    "edgeX" in light
      ? light.edgeX
      : vortex
        ? (light.x - core.x / width) * 3
        : (light.x - 0.5) * 2;
  const y =
    "edgeY" in light
      ? light.edgeY
      : vortex
        ? (light.y - core.y / height) * 2.3 - 1
        : (light.y - 0.5) * 1.6 - 0.5;
  const scale = 1 / Math.hypot(x, y, 0.38);
  return [x * scale, y * scale, 0.38 * scale, vortex ? 1 : 0] as const;
}

function surface(
  image: HTMLCanvasElement,
  vortex: boolean,
  studio?: ReliefSurface,
) {
  const pixels = studio?.normals() ?? contourNormals(image, vortex);
  const tile = document.createElement("canvas");
  tile.width = pixels.width;
  tile.height = pixels.height;
  const layer = tile.getContext("2d")!;
  const draw = (ctx: CanvasRenderingContext2D) =>
    ctx.drawImage(tile, 0, 0, width, 2 * tile.height);
  return { pixels, layer, draw };
}

export function contourTexture(
  image: HTMLCanvasElement,
  vortex: boolean,
  studio?: ReliefSurface,
) {
  const { pixels, layer, draw } = surface(image, vortex, studio);
  layer.putImageData(pixels, 0, 0);
  const full = sheet();
  draw(full);
  return full.canvas;
}

// Canvas evaluates the same signed slopes and highlights as foil.wgsl.
export function canvasContour(
  image: HTMLCanvasElement,
  vortex: boolean,
  studio?: ReliefSurface,
) {
  const { pixels, layer, draw } = surface(image, vortex, studio);
  const data = pixels.data;
  const overlay = layer.createImageData(pixels.width, pixels.height);
  const out = overlay.data;
  return (ctx: CanvasRenderingContext2D, light: Light) => {
    const [lx, ly] = contourLight(light, vortex);
    for (let p = 0; p < data.length; p += 4) {
      if (!data[p + 3]) continue;
      const x = (data[p] - 128) / 127;
      const y = (data[p + 1] - 128) / 127;
      const facing = x * lx + y * ly;
      const blue = data[p + 2] / 255;
      let value: number;
      if (studio) {
        const slope = facing * studio.depth;
        const glint = Math.max(0, slope);
        value = slope * 1.35 + glint * glint * studio.shine * 2;
        out[p] = value > 0 ? 232 : 12;
        out[p + 1] = value > 0 ? 251 : 10;
        out[p + 2] = value > 0 ? 255 : 32;
      } else if (vortex && blue > 0.5) {
        // The energy is self-lit. Let the ink define the only white core.
        value = 0.86 * facing - 0.24 * (x * x + y * y);
        out[p] = value > 0 ? 194 : 15;
        out[p + 1] = value > 0 ? 72 : 0;
        out[p + 2] = value > 0 ? 252 : 47;
      } else if (vortex) {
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
