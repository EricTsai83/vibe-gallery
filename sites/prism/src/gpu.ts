import { init, surface, texture, type Gpu } from "vgpu";
import { height, width } from "./print";

const size = [width, height] as const;

export function openGpu() {
  return init().catch(() => null);
}

export function cardSurface(gpu: Gpu, scale = 1) {
  const scaled = [width * scale, height * scale] as const;
  const canvas = document.createElement("canvas");
  canvas.dataset.engine = "vgpu";
  return {
    canvas,
    output: surface(gpu, canvas, { size: scaled, autoResize: false }),
  };
}

export function upload(gpu: Gpu, source: HTMLCanvasElement) {
  const layer = texture(gpu, {
    kind: "2d",
    size,
    format: "rgba8unorm",
    usage: ["texture_binding", "copy_dst", "render_attachment"],
  });
  updateTexture(gpu, layer, source);
  return layer;
}

export function updateTexture(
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
