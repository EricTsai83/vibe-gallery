import { drawFrame, height, sheet, width, type Print } from "./print";
import { studioNormals, type Relief } from "./relief";

export const layouts = ["Full bleed", "Framed", "Caption"] as const;
export const fonts = {
  Display: "Anton, sans-serif",
  Sans: '"DM Sans Variable", sans-serif',
  Serif: "Georgia, serif",
  Mono: "monospace",
};
export type Position = { x: number; y: number };
export type Lettering = Position & {
  text: string;
  placeholder?: boolean;
  color: string;
  font: keyof typeof fonts;
  size: number;
};
export type Artwork = { image: HTMLImageElement; name: string };
export type Design = {
  artwork?: Artwork;
  layout: (typeof layouts)[number];
  fit: boolean;
  zoom: number;
  offset: Position;
  background: string;
  layers: Lettering[];
  metal: "Gold" | "Silver";
};

export const centered = { zoom: 100, offset: { x: 0, y: 0 } };
export const blank: Design = {
  ...centered,
  layout: "Full bleed",
  fit: false,
  background: "#101218",
  layers: [],
  metal: "Silver",
};
export const example: Design = {
  ...blank,
  layout: "Framed",
  layers: [
    {
      text: "REIKA",
      placeholder: true,
      color: "#fff9ee",
      font: "Display",
      size: 252,
      x: 336,
      y: 1278,
    },
    {
      text: "N E O   R O N I N    /    0 1",
      placeholder: true,
      color: "#acffeb",
      font: "Sans",
      size: 36,
      x: 287,
      y: 1100,
    },
  ],
};

export const formats = "image/jpeg,image/png,image/webp";
export async function readArtwork(file: File): Promise<Artwork> {
  // Drag and drop bypasses the file picker's accept filter.
  const bytes = new Uint8Array(await file.slice(0, 12).arrayBuffer());
  const header = String.fromCharCode(...bytes);
  if (
    !header.startsWith("\xff\xd8\xff") &&
    !header.startsWith("\x89PNG\r\n\x1a\n") &&
    !(header.startsWith("RIFF") && header.slice(8) === "WEBP")
  )
    throw new Error("Unsupported image");
  const image = new Image();
  image.src = URL.createObjectURL(file);
  try {
    await image.decode();
    return { image, name: file.name };
  } finally {
    URL.revokeObjectURL(image.src);
  }
}

export function clamp(n: number, min: number, max: number) {
  return Math.max(min, Math.min(max, n));
}

export function placement(design: Design, image: HTMLImageElement) {
  const { layout, fit, zoom, offset } = design;
  const margin = layout === "Caption" ? 34 : 0;
  const w = width - margin * 2;
  const h = layout === "Caption" ? height - 369 : height;
  const scale =
    ((fit ? Math.min : Math.max)(
      w / image.naturalWidth,
      h / image.naturalHeight,
    ) *
      zoom) /
    100;
  const drawWidth = image.naturalWidth * scale,
    drawHeight = image.naturalHeight * scale;
  const dx = Math.abs(w - drawWidth) / 2,
    dy = Math.abs(h - drawHeight) / 2;
  return {
    margin,
    w,
    h,
    drawWidth,
    drawHeight,
    dx,
    dy,
    x: clamp(offset.x, -dx, dx),
    y: clamp(offset.y, -dy, dy),
  };
}

export function paintImage(
  ctx: CanvasRenderingContext2D,
  design: Design,
  image: HTMLImageElement,
) {
  const { margin, w, h, drawWidth, drawHeight, x, y } = placement(
    design,
    image,
  );
  ctx.fillStyle = design.background;
  ctx.fillRect(0, 0, width, height);
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(margin, margin, w, h, margin ? 24 : 0);
  ctx.clip();
  ctx.drawImage(
    image,
    margin + (w - drawWidth) / 2 + x,
    margin + (h - drawHeight) / 2 + y,
    drawWidth,
    drawHeight,
  );
  ctx.restore();
}

export function compose(
  design: Design,
  image: HTMLImageElement,
  relief: Relief,
  ctx = sheet(),
) {
  paintImage(ctx, design, image);
  const print: Print = { image: ctx.canvas, silver: null };
  if (design.layout === "Framed") {
    const gold = design.metal === "Gold";
    const trim = gold ? ctx : sheet();
    drawFrame(ctx, trim, design.metal);
    if (!gold) {
      print.silver = trim.canvas;
      ctx.drawImage(trim.canvas, 0, 0);
    }
  }
  const bounds = design.layers.map((item) => paintText(ctx, item));
  const surface = {
    normals: () => studioNormals(ctx.canvas, relief),
    depth: relief.depth / 100,
    shine: relief.shine / 100,
  };
  return { print: { ...print, relief: surface }, bounds };
}

// Measure and draw with the same font and scale so pointer targets follow long labels.
export function paintText(ctx: CanvasRenderingContext2D, layer: Lettering) {
  const { font, size, text, color } = layer;
  ctx.save();
  ctx.font = (font === "Display" ? "" : "bold ") + size + "px " + fonts[font];
  ctx.textAlign = "center";
  const metrics = ctx.measureText(text || "M");
  const w = Math.min(width - 96, metrics.width);
  const h = metrics.actualBoundingBoxAscent + metrics.actualBoundingBoxDescent;
  const x = clamp(layer.x, 48 + w / 2, width - 48 - w / 2);
  const y = clamp(layer.y, 48 + h / 2, height - 48 - h / 2);
  if (layer.placeholder && font === "Sans") {
    ctx.fillStyle = "#07101ad9";
    ctx.fillRect(x - w / 2 - 18, y - h / 2 - 12, w + 36, h + 24);
  }
  ctx.fillStyle = color;
  ctx.shadowBlur = 12;
  ctx.shadowOffsetY = 4;
  ctx.shadowColor = "#0009";
  ctx.fillText(
    text,
    x,
    y + h / 2 - metrics.actualBoundingBoxDescent,
    width - 96,
  );
  ctx.restore();
  return { x, y, w, h };
}
