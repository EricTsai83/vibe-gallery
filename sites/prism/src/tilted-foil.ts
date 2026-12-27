import { type Card, width, height, sheet } from "./print";
import { engraving } from "./engraving";
import type { reflection } from "./reflection";

// Subtract a shifted metal mask from itself. Opposite offsets expose the
// lit and shaded lips of the type, emblem and frame. Reuse a half-size buffer.
function bevel(trim: HTMLCanvasElement) {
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

// A second plate, visible from the opposite angle. The rays originate
// at the centre of the stamped seal and fade before reaching the portrait.
function sunburst() {
  const ctx = sheet();
  ctx.translate(878, 1298);
  // Sample the squared falloff in foil.wgsl. Strokes stay the same width
  // out to their tips so the faint ends don't fan out over the artwork.
  const fade = ctx.createRadialGradient(0, 0, 106, 0, 0, 350);
  fade.addColorStop(0, "transparent");
  for (let i = 0; i <= 12; i++) {
    const t = i / 12;
    const alpha = (1 - t * t * (3 - 2 * t)) ** 2;
    fade.addColorStop((22 + 222 * t) / 244, `rgba(255,255,255,${alpha})`);
  }
  ctx.strokeStyle = fade;
  ctx.lineWidth = 2.4;
  const step = (Math.PI * 2) / 72;
  ctx.rotate(step / 2);
  ctx.beginPath();
  for (let i = 0; i < 72; i++) {
    ctx.moveTo(106, 0);
    ctx.lineTo(350, 0);
    ctx.rotate(step);
  }
  ctx.stroke();
  return ctx.canvas;
}

export function tiltedFoil(
  card: Card,
  image: HTMLCanvasElement,
  trim: HTMLCanvasElement,
) {
  const metal = trim.getContext("2d")!;
  const relief = bevel(trim);
  let die: HTMLCanvasElement | undefined;
  const silver = !("art" in card) && card.rarity === "UR";
  let rays: HTMLCanvasElement | undefined;
  let shards: HTMLCanvasElement | undefined;
  let layer: CanvasRenderingContext2D | undefined;

  return (
    ctx: CanvasRenderingContext2D,
    reflection: Lighting,
    mode: number,
    contour: boolean,
  ) => {
    const { key, fill, hue, pattern, edgeX, edgeY } = reflection;
    const etching = Math.max(0, -pattern);
    function overlay(
      plate: HTMLCanvasElement,
      gradient: CanvasGradient,
      opacity: number,
      tint = false,
    ) {
      layer ??= sheet(image.width / width);
      layer.globalCompositeOperation = "copy";
      layer.drawImage(plate, 0, 0);
      layer.globalCompositeOperation = tint ? "source-in" : "destination-in";
      layer.fillStyle = gradient;
      layer.fillRect(0, 0, width, height);
      ctx.globalAlpha = opacity;
      ctx.drawImage(layer.canvas, 0, 0, width, height);
    }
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
    ctx.globalAlpha = mode === 3 ? 0.12 : 0.23;
    ctx.fillStyle = beam;
    ctx.fillRect(0, 0, width, height);
    ctx.globalAlpha = 0.14;
    ctx.fillStyle = satin;
    ctx.fillRect(0, 0, width, height);
    if (!contour && pattern > 0) {
      rays ??= sunburst();
      const spectrum = ctx.createLinearGradient(320, height, width, 760);
      for (let i = 0; i <= 6; i++)
        spectrum.addColorStop(i / 6, `hsl(${hue * 360 + i * 60}, 90%, 71%)`);
      overlay(rays, spectrum, pattern * 0.53, true);
    }
    if (mode === 1) {
      shards ??= facets();
      overlay(shards, beam, 0.66);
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
    relief(ctx, edgeX, edgeY);

    if (contour || (!etching && mode !== 3)) return;
    die ??= engraving(card);
    ctx.save();
    ctx.globalAlpha = mode === 3 ? etching : etching * 0.83;
    ctx.drawImage(die, 0, 0);
    if (mode === 3) {
      overlay(die, satin, 0.83);
      overlay(die, beam, 0.45);
    }
    ctx.restore();
  };
}
