import {
  effect,
  frame,
  init,
  sampler,
  surface,
  texture,
  type Gpu,
} from "vgpu";
import { contourLight, contourTexture } from "./contour";
import { engraving } from "./engraving";
import foil from "./foil.wgsl";
import { height, width, type Card, type Print } from "./print";
import { reflection } from "./reflection";
import { contourFor, foilFor, hasEtch, type Finish, type Light } from "./renderer";
import type { Pair } from "./reveal";
import shader from "./reveal.wgsl";

export { init };

const size = [width, height] as const;

function cardSurface(gpu: Gpu, scale = 1) {
  const scaled = [width * scale, height * scale] as const;
  const canvas = document.createElement("canvas");
  canvas.dataset.engine = "vgpu";
  return {
    canvas,
    output: surface(gpu, canvas, { size: scaled, autoResize: false }),
  };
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
  { image, trim, silver, relief }: Print,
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
      studio: [0, 0, 0],
      metalInk,
      strips: [0, 0, 0, 0],
      foilStrength: 1,
      iridescent: silver ? 1 : 0,
    },
  });
  let ink: ReturnType<typeof upload> | undefined;
  let normals: ReturnType<typeof upload> | undefined;
  let dirty = true;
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
      image = print.image;
      relief = print.relief;
      dirty = true;
      updateTexture(gpu, printLayer, print.image);
      if (print.silver) updateTexture(gpu, metalInk, print.silver);
      stamp.set({ iridescent: print.silver ? 1 : 0 });
    },
    draw(input: Light, target = output) {
      const { mode } = input;
      const lighting = "pose" in input ? reflection(input.pose) : input;
      const source = hasEtch(mode) ? relief ?? contourFor(card, mode) : undefined;
      if (source) {
        if (!normals || dirty) {
          const map = contourTexture(image, source);
          if (normals) updateTexture(gpu, normals, map);
          else normals = upload(gpu, map);
          dirty = false;
        }
        stamp.set({
          ornament: normals,
          studio: relief ? [1, relief.depth, relief.shine] : [0, 0, 0],
          contourLight: contourLight(
            lighting,
            source,
            "pose" in input ? input.etchStrength : 1,
          ),
        });
      } else if (hasEtch(mode)) {
        ink ??= upload(gpu, engraving());
        stamp.set({ ornament: ink, contourLight: [0, 0, -1, 0] });
      } else {
        stamp.set({ contourLight: [0, 0, 0, 0] });
      }
      if ("key" in lighting) {
        const { key, fill, hue, edgeX, edgeY } = lighting;
        stamp.set({
          light: [edgeX, edgeY, foilFor(mode), index],
          strips: [key, fill, hue, 0],
          tilted: 1,
          foilStrength: 1,
        });
      } else {
        stamp.set({
          light: [lighting.x, lighting.y, foilFor(mode), index],
          tilted: 0,
          foilStrength: lighting.strength ?? 1,
        });
      }
      frame(gpu, (f) => f.pass(target, stamp));
    },
  };
}

export async function gpuReveal(gpu: Gpu, pair: Pair, gold: boolean) {
  const { canvas, output } = cardSurface(gpu);
  const [first, second] = pair.map((source) => upload(gpu, source));
  const linear = sampler(gpu, { minFilter: "linear", magFilter: "linear" });
  const reveal = effect(gpu, shader, { set: { first, second, linear } });
  await reveal.compile(output);
  const draw = (t: number, target = output) => {
    reveal.set({ phase: [t, gold ? 1 : 0] });
    frame(gpu, (f) => f.pass(target, reveal));
  };
  return {
    canvas,
    draw,
    dispose: () => gpu.dispose(),
    reduced() {
      const small = cardSurface(gpu, 0.5);
      return { canvas: small.canvas, draw: (t: number) => draw(t, small.output) };
    },
  };
}
