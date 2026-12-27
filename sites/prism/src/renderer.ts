import { effect, frame, sampler, type Gpu } from "vgpu";
import { cardSurface, openGpu, updateTexture, upload } from "./gpu";
import { canvasEngraving, engraving } from "./engraving";
import { canvasContour, contourTexture, contourLight } from "./contour";
import foil from "./foil.wgsl";
import { reflection, type Pose } from "./reflection";
import { tiltedFoil } from "./tilted-foil";
import {
  type Card,
  type Print,
  height,
  width,
  halfPrint,
  plate,
  sheet,
} from "./print";

export const MATTE = 2;
export const ETCH = 3;

export function usesContour(card: Card | undefined, mode: number) {
  return mode === ETCH && !!card && !("art" in card) && card.rarity === "UR";
}

export type FlatLight = { mode: number; x: number; y: number; strength?: number };
type Light = FlatLight | { mode: number; pose: Pose };
export type Finish = {
  canvas: HTMLCanvasElement;
  draw(light: Light): void;
  reduced?: () => Finish;
};

async function hologram(
  gpu: Gpu,
  { image, trim, silver }: Print,
  index: number,
  card?: Card,
) {
  const { canvas, output } = cardSurface(gpu);
  const printLayer = upload(gpu, image);
  // The editor can switch frames without recompiling the shader.
  const metal = trim ?? silver;
  const metalInk = metal || !card ? upload(gpu, metal ?? image) : printLayer;
  // Reuse the print binding for any inactive layers.
  const stamp = effect(gpu, foil, {
    set: {
      printLayer,
      linear: sampler(gpu, { minFilter: "linear", magFilter: "linear" }),
      ornament: printLayer,
      contourLight: [0, 0, 0, 0],
      metalInk,
      strips: [0, 0, 0, 0],
      foilStrength: 1,
      iridescent: silver ? 1 : 0,
    },
  });
  const vortex = card?.id === "frieza-gold";
  let ink: ReturnType<typeof upload> | undefined;
  let normals: ReturnType<typeof upload> | undefined;
  let small: Finish | undefined;
  await stamp.compile(output);
  return {
    canvas,
    reduced(): Finish {
      if (small) return small;
      const preview = cardSurface(gpu, 0.5);
      small = {
        canvas: preview.canvas,
        draw: (light) => this.draw(light, preview.output),
      };
      return small;
    },
    refresh(print: Print, side: number) {
      index = side;
      updateTexture(gpu, printLayer, print.image);
      if (print.silver) updateTexture(gpu, metalInk, print.silver);
      stamp.set({ iridescent: print.silver ? 1 : 0 });
    },
    draw(input: Light, target = output) {
      const { mode } = input;
      const lighting = "pose" in input ? reflection(input.pose) : input;
      if (usesContour(card, mode)) {
        normals ??= upload(gpu, contourTexture(image, vortex));
        stamp.set({ ornament: normals, contourLight: contourLight(lighting, vortex) });
      } else if (mode === ETCH || ("pose" in input && mode !== MATTE)) {
        ink ??= upload(gpu, engraving(card));
        stamp.set({ ornament: ink });
      }
      if ("key" in lighting) {
        const { key, fill, hue, pattern, edgeX, edgeY } = lighting;
        stamp.set({
          light: [edgeX, edgeY, mode, index],
          strips: [key, fill, hue, pattern],
          tilted: 1,
        });
      } else {
        stamp.set({
          light: [lighting.x, lighting.y, mode, index],
          tilted: 0,
          foilStrength: lighting.strength ?? 1,
        });
      }
      frame(gpu, (f) => f.pass(target, stamp));
    },
  };
}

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
  { image, trim, silver }: Print,
  index: number,
  card?: Card,
  ctx = sheet(),
  relief?: () => ReturnType<typeof canvasContour>,
): Finish {
  const rainbow = silver && rainbowSilver(image, silver);
  let tilt: ReturnType<typeof tiltedFoil> | undefined;
  const canvas = ctx.canvas;
  canvas.dataset.engine = "canvas";
  let engrave: ReturnType<typeof canvasEngraving> | undefined;
  const colors = [
    "#ff3587",
    "#d292ff",
    "#40cfff",
    "#66ffbb",
    "#ffd264",
    "#ff6984",
  ];
  return {
    canvas,
    draw(input) {
      const { mode } = input;
      ctx.drawImage(image, 0, 0, width, height);
      if (mode === MATTE) return;
      const contour = usesContour(card, mode) ? relief?.() : undefined;
      if ("pose" in input) {
        if (!trim || !card) return;
        tilt ??= tiltedFoil(card, image, trim);
        const lighting = reflection(input.pose);
        tilt(ctx, lighting, mode, !!contour);
        contour?.(ctx, lighting);
        return;
      }
      const { x, y } = input;
      ctx.save();
      ctx.globalCompositeOperation = "screen";
      const sx = x * width,
        sy = y * height;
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
      if (mode === 1) {
        const step = 76;
        for (let i = -(height % step); i < width; i += step) {
          ctx.fillStyle =
            colors[Math.abs(Math.round(i / step + x * 4)) % colors.length] +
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
      if (contour) contour(ctx, input);
      else if (mode === ETCH) {
        engrave ??= canvasEngraving(card);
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
  const relief = () =>
    (normals ??= canvasContour(print.image, card.id === "frieza-gold"));
  const original = canvasFinish(print, index, card, sheet(), relief);
  let small: Finish | undefined;
  original.reduced = () => {
    if (small) return small;
    const metal = print.trim ?? print.silver;
    const trim = metal && halfPrint(metal);
    small = canvasFinish(
      {
        image: halfPrint(print.image),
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
