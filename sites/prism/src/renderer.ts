import type { Gpu } from "vgpu";
import { loadGpu, openGpu } from "./gpu";
import type { hologram } from "./gpu-finish";
import { canvasEngraving } from "./engraving";
import { canvasContour } from "./contour";
import { reflection, type Pose } from "./reflection";
import { bevel, tiltedFoil } from "./tilted-foil";
import {
  type Card,
  type CardSymbol,
  type Print,
  height,
  width,
  halfPrint,
  plate,
  sheet,
} from "./print";

// One reflective foil, plus an independent relief layer.
export const MATTE = 0;
export const PRISM = 1;
export const SHATTER = 2;
export const ETCH = 4;
export const foilFor = (mode: number) => mode & (PRISM | SHATTER);
export const hasEtch = (mode: number) => Boolean(mode & ETCH);

export function contourFor(card: Card | undefined, mode: number) {
  if (card && !("art" in card) && hasEtch(mode)) return card.symbol;
}

export type FlatLight = { mode: number; x: number; y: number; strength?: number };
export type Light =
  | FlatLight
  | { mode: number; pose: Pose; etchStrength?: number };
export type Finish = {
  canvas: HTMLCanvasElement;
  draw(light: Light): void;
  reduced?: () => Finish;
};

function rainbowSilver(image: HTMLCanvasElement, silver: HTMLCanvasElement) {
  const layer = silver.getContext("2d")!;
  // Cache the full spectrum. Translate it with the pointer at paint time.
  const dx = width * 1.4,
    dy = width * 0.98;
  const spectrum = layer.createLinearGradient(-dx, -dy, dx, dy);
  for (let i = -16; i <= 16; i++) {
    const strength = 0.29 + 0.34 * Math.exp(-((i / 4) ** 2));
    spectrum.addColorStop(
      (i + 16) / 32,
      `hsla(${210 + i * 60},100%,63%,${strength})`,
    );
  }
  // Source-atop keeps the ink's alpha mask intact between frames.
  layer.globalCompositeOperation = "source-atop";
  layer.fillStyle = spectrum;
  return (ctx: CanvasRenderingContext2D, x: number, y: number) => {
    layer.drawImage(image, 0, 0, width, height);
    layer.save();
    layer.translate(x, y);
    layer.fillRect(-x, -y, width, height);
    layer.restore();
    ctx.drawImage(silver, 0, 0, width, height);
  };
}

function canvasFinish(
  { image, trim, silver, relief: studio }: Print,
  index: number,
  card?: Card,
  ctx = sheet(),
  relief?: (symbol: CardSymbol) => ReturnType<typeof canvasContour>,
): Finish {
  const rainbow = silver && rainbowSilver(image, silver);
  let tilt: ReturnType<typeof tiltedFoil> | undefined;
  let edges: ReturnType<typeof bevel> | undefined;
  const canvas = ctx.canvas;
  canvas.dataset.engine = "canvas";
  let custom: ReturnType<typeof canvasContour> | undefined;
  let engrave: ReturnType<typeof canvasEngraving> | undefined;
  const colors = [
    "#ff3587",
    "#d292ff",
    "#40cfff",
    "#66ffbb",
    "#ffd264",
    "#ff6984",
  ];
  function flatFoil(sx: number, sy: number, shatter: boolean) {
    ctx.save();
    ctx.globalCompositeOperation = "screen";
    const bands = ctx.createLinearGradient(
      sx - 520,
      sy - 385,
      sx + 520,
      sy + 385,
    );
    for (let i = 0; i <= 13; i++)
      bands.addColorStop(
        i / 13,
        colors[(i + index * 3) % colors.length] +
          (i === 0 || i === 13 ? "00" : "29"),
      );
    ctx.fillStyle = bands;
    ctx.fillRect(0, 0, width, height);
    const glow = ctx.createRadialGradient(sx, sy, 0, sx, sy, 480);
    glow.addColorStop(0, "#ffffff54");
    glow.addColorStop(1, "#ffffff00");
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, width, height);
    if (shatter) {
      const step = 76;
      for (let i = -(height % step); i < width; i += step) {
        ctx.fillStyle =
          colors[Math.abs(Math.round(i / step + (sx / width) * 4)) % colors.length] +
          "20";
        for (let j = 0; j < height; j += step) {
          ctx.beginPath();
          ctx.moveTo(i, j);
          ctx.lineTo(i + step, j + step);
          ctx.lineTo(i, j + step);
          ctx.fill();
        }
      }
    }
    ctx.restore();
    rainbow?.(ctx, sx, sy);
  }
  return {
    canvas,
    draw(input) {
      const { mode } = input;
      ctx.drawImage(image, 0, 0, width, height);
      if (mode === MATTE) return;
      const symbol = contourFor(card, mode);
      const contour = symbol && relief?.(symbol);
      if ("pose" in input) {
        if (!trim || !card) return;
        const lighting = reflection(input.pose);
        if (foilFor(mode)) {
          tilt ??= tiltedFoil(card, image, trim);
          tilt(ctx, lighting, Boolean(mode & SHATTER));
        }
        if (contour) {
          edges ??= bevel(trim);
          ctx.save();
          ctx.globalAlpha = input.etchStrength ?? 1;
          edges(ctx, lighting.edgeX, lighting.edgeY);
          contour(ctx, lighting);
          ctx.restore();
        }
        return;
      }
      const { x, y } = input;
      const sx = x * width,
        sy = y * height;
      if (foilFor(mode)) flatFoil(sx, sy, Boolean(mode & SHATTER));
      if (studio && hasEtch(mode)) {
        if (foilFor(mode)) {
          ctx.globalAlpha = 1 - studio.shine;
          ctx.drawImage(image, 0, 0, width, height);
          ctx.globalAlpha = 1;
        }
        custom ??= canvasContour(image, studio);
        custom(ctx, input);
      } else if (contour) contour(ctx, input);
      else if (hasEtch(mode)) {
        engrave ??= canvasEngraving();
        engrave(ctx, sx, sy);
      }
      // Fade the entire finish, including the silver ink and engraving.
      if (input.strength !== undefined && input.strength < 1) {
        ctx.globalAlpha = 1 - input.strength;
        ctx.drawImage(image, 0, 0, width, height);
        ctx.globalAlpha = 1;
      }
    },
  };
}

// A live editor reuses the GPU pipeline. Pointer motion only changes uniforms.
export function liveFinish() {
  let gpu: Gpu | null = null;
  let shader: Awaited<ReturnType<typeof hologram>> | undefined;
  const buffer = sheet();
  let disposed = false;
  return {
    async prepare(print: Print, index: number) {
      const device = await openGpu();
      if (!device) return;
      if (disposed) return device.dispose();
      gpu = device;
      try {
        const { hologram } = await loadGpu();
        shader = await hologram(device, print, index);
      } catch {
        if (!disposed) device.dispose();
        gpu = null;
      }
    },
    refresh(print: Print, index: number) {
      if (!shader) return canvasFinish(print, index, undefined, buffer);
      shader.refresh(print, index);
      return shader;
    },
    dispose() {
      disposed = true;
      gpu?.dispose();
    },
  };
}

// Keep the original plate for zoom and export. Only pay for the smaller
// artwork and foil mask if the live card actually misses frames.
function deckCanvas(print: Print, index: number, card: Card): Finish {
  // The relief uses print coordinates at both resolutions. Build it once.
  let normals: ReturnType<typeof canvasContour> | undefined;
  const relief = (symbol: CardSymbol) =>
    (normals ??= canvasContour(print.image, symbol));
  const original = canvasFinish(print, index, card, sheet(), relief);
  let small: Finish | undefined;
  original.reduced = () => {
    if (small) return small;
    const metal = print.trim ?? print.silver;
    const trim = metal && halfPrint(metal);
    small = canvasFinish(
      {
        image: halfPrint(print.image),
        relief: print.relief,
        trim: trim ?? undefined,
        silver: print.silver ? trim : null,
      },
      index,
      card,
      sheet(0.5),
      relief,
    );
    return small;
  };
  return original;
}

// Cache each requested print, including in-flight work, until leaving the collection.
export function createDeck(cards: readonly Card[]) {
  const cache = new Map<number, Promise<Finish>>();
  const retries = cards.map(() => 0);
  let device: ReturnType<typeof openGpu> | undefined;

  async function render(index: number) {
    device ??= openGpu();
    const [gpu, print] = await Promise.all([
      device,
      plate(cards[index], retries[index]),
    ]);
    if (gpu) {
      try {
        const { hologram } = await loadGpu();
        return await hologram(gpu, print, index, cards[index]);
      } catch (error) {
        if (gpu.disposed) throw error;
        console.info("Using the canvas foil finish", error);
      }
    }
    return deckCanvas(print, index, cards[index]);
  }

  return {
    load(index: number) {
      let pending = cache.get(index);
      if (!pending) {
        pending = render(index).catch((error) => {
          retries[index]++;
          cache.delete(index);
          throw error;
        });
        cache.set(index, pending);
      }
      return pending;
    },
    dispose() {
      cache.clear();
      void device?.then((gpu) => gpu?.dispose());
      device = undefined;
    },
  };
}

export function download(finish: Finish, light: Light, id: string) {
  const ctx = sheet();
  finish.draw(light);
  ctx.beginPath();
  ctx.roundRect(0, 0, width, height, 58);
  ctx.clip();
  ctx.drawImage(finish.canvas, 0, 0);
  savePng(ctx.canvas, id);
}

export function savePng(canvas: HTMLCanvasElement, id: string) {
  canvas.toBlob((blob) => {
    if (!blob) return;
    const link = document.createElement("a");
    link.href = URL.createObjectURL(blob);
    link.download = `badass-${id}.png`;
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 30000);
  });
}
