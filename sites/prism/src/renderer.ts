import { effect, frame, type Gpu } from "vgpu";
import { cardSurface, openGpu, upload } from "./gpu";
import { canvasEngraving, engraving } from "./engraving";
import foil from "./foil.wgsl";
import { type Card, height, width, plate, sheet } from "./print";

export const ETCH = 3;

type Print = Awaited<ReturnType<typeof plate>>;
type Light = { x: number; y: number; mode: number };
export type Finish = { canvas: HTMLCanvasElement; draw(light: Light): void };

async function hologram(
  gpu: Gpu,
  { image, silver }: Print,
  card: Card,
  index: number,
): Promise<Finish> {
  const { canvas, output } = cardSurface(gpu);
  const printLayer = upload(gpu, image);
  // Reuse the print binding for any inactive layers.
  const stamp = effect(gpu, foil, {
    set: {
      printLayer,
      ornament: printLayer,
      silverInk: silver ? upload(gpu, silver) : printLayer,
      iridescent: silver ? 1 : 0,
    },
  });
  let engraved = false;
  await stamp.compile(output);
  return {
    canvas,
    draw({ x, y, mode }) {
      if (mode === ETCH && !engraved) {
        stamp.set({ ornament: upload(gpu, engraving(card)) });
        engraved = true;
      }
      stamp.set({ light: [x, y, mode, index] });
      frame(gpu, (f) => f.pass(output, stamp));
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
    layer.drawImage(image, 0, 0);
    layer.save();
    layer.translate(x, y);
    layer.fillRect(-x, -y, width, height);
    layer.restore();
    ctx.drawImage(silver, 0, 0);
  };
}

function fallback({ image, silver }: Print, card: Card, index: number): Finish {
  const rainbow = silver && rainbowSilver(image, silver);
  const ctx = sheet();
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
    draw({ x, y, mode }) {
      ctx.drawImage(image, 0, 0);
      if (mode === 2) return;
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
      if (mode === ETCH) {
        engrave ??= canvasEngraving(card);
        engrave(ctx, sx, sy);
      }
    },
  };
}

// Cache each requested print, including in-flight work, until leaving the collection.
export function createDeck(prints: readonly Card[]) {
  const cache = new Map<number, Promise<Finish>>();
  let device: ReturnType<typeof openGpu> | undefined;

  async function render(index: number) {
    const card = prints[index];
    device ??= openGpu();
    const [gpu, print] = await Promise.all([device, plate(card)]);
    if (gpu) {
      try {
        return await hologram(gpu, print, card, index);
      } catch (error) {
        if (gpu.disposed) throw error;
        console.info("Using the canvas foil finish", error);
      }
    }
    return fallback(print, card, index);
  }

  return {
    load(index: number) {
      let pending = cache.get(index);
      if (!pending) {
        pending = render(index);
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
  ctx.canvas.toBlob((blob) => {
    if (!blob) return;
    const link = document.createElement("a");
    link.href = URL.createObjectURL(blob);
    link.download = `badass-${id}.png`;
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 30000);
  });
}
