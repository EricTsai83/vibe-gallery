import { type Card, width, height, sheet } from "./print";
import type { reflection } from "./reflection";

// Subtract a shifted metal mask from itself. Opposite offsets expose the
// lit and shaded lips of the type, emblem and frame. Reuse a half-size buffer.
export function bevel(trim: HTMLCanvasElement) {
  const mask = document.createElement("canvas");
  mask.width = width / 2;
  mask.height = height / 2;
  const layer = mask.getContext("2d")!;
  return (ctx: CanvasRenderingContext2D, x: number, y: number) => {
    const dx = x * 2;
    const dy = y * 2;
    function edge(offset: number, color: string) {
      layer.globalCompositeOperation = "copy";
      layer.drawImage(trim, 0, 0, mask.width, mask.height);
      layer.globalCompositeOperation = "destination-out";
      layer.drawImage(trim, dx * offset, dy * offset, mask.width, mask.height);
      layer.globalCompositeOperation = "source-in";
      layer.fillStyle = color;
      layer.fillRect(0, 0, mask.width, mask.height);
      ctx.drawImage(mask, 0, 0, width, height);
    }
    edge(1, "#160b2caa");
    edge(-1, "#fffdecde");
  };
}

type Lighting = ReturnType<typeof reflection>;

// Gradients use the same two strip normals and card-width units as the shader.
function strip(
  ctx: CanvasRenderingContext2D,
  position: number,
  across: boolean,
) {
  const dx = across ? 0.94 : -0.342;
  const dy = across ? 0.342 : 0.94;
  const radius = across ? 0.31 : 0.38;
  const x = width / 2 + dx * width * position;
  const y = height / 2 + dy * width * position;
  return ctx.createLinearGradient(
    x - dx * width * radius,
    y - dy * width * radius,
    x + dx * width * radius,
    y + dy * width * radius,
  );
}

function facets() {
  const ctx = sheet();
  const step = width / 14;
  for (let i = 0; i < 14; i++) {
    for (let j = 0; j < 20; j++) {
      const x = i * step;
      const y = j * step;
      for (const half of [0, 1]) {
        const phase = Math.sin(i * 143 + j * 83 + half * 37);
        ctx.fillStyle = `hsla(${phase * 180},100%,70%,${0.5 + 0.45 * phase})`;
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x + step, y + step);
        ctx.lineTo(x + half * step, y + (1 - half) * step);
        ctx.fill();
      }
    }
  }
  return ctx.canvas;
}

export function tiltedFoil(
  card: Card,
  image: HTMLCanvasElement,
  trim: HTMLCanvasElement,
) {
  const metal = trim.getContext("2d")!;
  const silver = !("art" in card) && card.rarity === "UR";
  let shards: HTMLCanvasElement | undefined;
  let layer: CanvasRenderingContext2D | undefined;

  return (
    ctx: CanvasRenderingContext2D,
    reflection: Lighting,
    shatter: boolean,
  ) => {
    const { key, fill, hue } = reflection;
    const beam = strip(ctx, key, true);
    for (let i = -5; i <= 5; i++) {
      const alpha = 1 - Math.abs(i / 5);
      const color = (hue + i * 0.095) * 360;
      beam.addColorStop(
        (i + 5) / 10,
        `hsla(${color}, 100%, ${i ? 60 : 82}%, ${alpha})`,
      );
    }
    const satin = strip(ctx, fill, false);
    satin.addColorStop(0, "#fff1d900");
    satin.addColorStop(0.5, "#fff1d9");
    satin.addColorStop(1, "#fff1d900");
    ctx.save();
    ctx.globalCompositeOperation = "screen";
    ctx.globalAlpha = 0.23;
    ctx.fillStyle = beam;
    ctx.fillRect(0, 0, width, height);
    ctx.globalAlpha = 0.14;
    ctx.fillStyle = satin;
    ctx.fillRect(0, 0, width, height);
    if (shatter) {
      shards ??= facets();
      layer ??= sheet(image.width / width);
      layer.globalCompositeOperation = "copy";
      layer.drawImage(shards, 0, 0);
      layer.globalCompositeOperation = "destination-in";
      layer.fillStyle = beam;
      layer.fillRect(0, 0, width, height);
      ctx.globalAlpha = 0.66;
      ctx.drawImage(layer.canvas, 0, 0, width, height);
    }
    ctx.restore();

    // The mask limits the strongest diffraction to the metallic ink.
    metal.save();
    metal.globalCompositeOperation = "source-atop";
    metal.drawImage(image, 0, 0, width, height);
    metal.globalAlpha = 0.75;
    metal.fillStyle = beam;
    if (!silver) {
      const gold = strip(ctx, key, true);
      gold.addColorStop(0, "#ffcf6300");
      gold.addColorStop(0.5, "#fffbd5");
      gold.addColorStop(1, "#ffcf6300");
      metal.fillStyle = gold;
    }
    metal.fillRect(0, 0, width, height);
    metal.globalAlpha = 0.55;
    metal.fillStyle = satin;
    metal.fillRect(0, 0, width, height);
    metal.restore();
    ctx.drawImage(trim, 0, 0, width, height);
  };
}
