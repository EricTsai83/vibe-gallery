import { effect, frame, init, surface, texture, type Gpu } from "vgpu";
import { contourLight, contourTexture } from "./contour";
import { engraving } from "./engraving";
import foil from "./foil.wgsl";
import { height, width, type Card, type Print } from "./print";
import { reflection } from "./reflection";
import { ETCH, MATTE, usesContour, type Light } from "./renderer";
import type { Pair } from "./reveal";
import shader from "./reveal.wgsl";

export { init };

const size = [width, height] as const;

function cardSurface(gpu: Gpu) {
  const canvas = document.createElement("canvas");
  canvas.dataset.engine = "vgpu";
  return { canvas, output: surface(gpu, canvas, { size, autoResize: false }) };
}

function upload(gpu: Gpu, source: HTMLCanvasElement) {
  const layer = texture(gpu, {
    kind: "2d",
    size,
    format: "rgba8unorm",
    usage: ["texture_binding", "copy_dst", "render_attachment"],
  });
  updateTexture(gpu, layer, source);
  return layer;
}

function updateTexture(
  gpu: Gpu,
  layer: ReturnType<typeof upload>,
  source: HTMLCanvasElement,
) {
  gpu.gpu.queue.copyExternalImageToTexture(
    { source },
    { texture: layer.gpu },
    size,
  );
}

export async function hologram(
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
  await stamp.compile(output);
  return {
    canvas,
    refresh(print: Print, side: number) {
      index = side;
      updateTexture(gpu, printLayer, print.image);
      if (print.silver) updateTexture(gpu, metalInk, print.silver);
      stamp.set({ iridescent: print.silver ? 1 : 0 });
    },
    draw(input: Light) {
      const { mode } = input;
      const lighting = "pose" in input ? reflection(input.pose) : input;
      if (usesContour(card, mode)) {
        normals ??= upload(gpu, contourTexture(image, vortex));
        stamp.set({
          ornament: normals,
          contourLight: contourLight(lighting, vortex),
        });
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
      frame(gpu, (f) => f.pass(output, stamp));
    },
  };
}

export async function gpuReveal(gpu: Gpu, pair: Pair, gold: boolean) {
  const { canvas, output } = cardSurface(gpu);
  const [first, second] = pair.map((source) => upload(gpu, source));
  const reveal = effect(gpu, shader, { set: { first, second } });
  await reveal.compile(output);
  return {
    canvas,
    dispose: () => gpu.dispose(),
    draw(t: number) {
      reveal.set({ phase: [t, gold ? 1 : 0] });
      frame(gpu, (f) => f.pass(output, reveal));
    },
  };
}
