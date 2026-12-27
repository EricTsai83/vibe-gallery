import { height, sheet, width } from "./print";

type Ink = CanvasRenderingContext2D;

function line(ctx: Ink, path: string, weight = 2.5) {
  ctx.lineWidth = weight;
  ctx.stroke(new Path2D(path));
}

function cut(ctx: Ink, path: string) {
  ctx.fill(new Path2D(path));
}

function glint(ctx: Ink, x: number, y: number, size: number) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(size, size);
  cut(
    ctx,
    "M0 -1.6 Q.09 -.12 1 0 Q.09 .12 0 1.6 Q-.09 .12 -1 0 Q-.09 -.12 0 -1.6",
  );
  ctx.restore();
}

function bead(ctx: Ink, x: number, y: number, r = 3) {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, 2 * Math.PI);
  ctx.fill();
}

// Unknown Studio compositions get an open centre and corner filigree.
function corner(ctx: Ink) {
  cut(
    ctx,
    "M46 517 Q39 46 387 48 Q48 59 46 517 M58 280 Q69 94 256 58 Q82 107 58 280",
  );
  line(ctx, "M52 212 V111 L111 52 H212 M66 144 V119 L119 66 H144");
  line(
    ctx,
    "M58 397 Q66 195 172 137 Q195 125 227 123 Q205 115 178 122 Q87 148 58 397",
  );
  line(ctx, "M86 252 L104 218 L122 252 L104 286 Z M104 286 V346");
  glint(ctx, 104, 252, 12);
  glint(ctx, 104, 346, 9);
  glint(ctx, 252, 83, 13);
  bead(ctx, 104, 317);
}

export function engraving() {
  const mask = sheet();
  mask.lineJoin = "round";
  for (const right of [false, true]) {
    mask.save();
    if (right) {
      mask.translate(width, 0);
      mask.scale(-1, 1);
    }
    corner(mask);
    mask.translate(0, height);
    mask.scale(1, -1);
    corner(mask);
    mask.restore();
  }

  // Polish the whole die at once, so crossings share a single recessed edge.
  const colors = ["#aba3ff", "#cdedff", "#fffef1", "#dfabff", "#fff1d2"];
  const metal = mask.createLinearGradient(0, 0, 430, height);
  for (let i = 0; i <= 40; i++)
    metal.addColorStop(i / 40, colors[i % colors.length]);
  mask.globalCompositeOperation = "source-in";
  mask.fillStyle = metal;
  mask.fillRect(0, 0, width, height);
  const ctx = sheet();
  ctx.save();
  ctx.shadowColor = "#100624";
  ctx.shadowOffsetY = 2;
  ctx.shadowBlur = 2;
  ctx.drawImage(mask.canvas, 0, 0);
  ctx.restore();
  return ctx.canvas;
}

export function canvasEngraving() {
  const die = engraving();
  const layer = sheet();
  return (ctx: CanvasRenderingContext2D, x: number, y: number) => {
    const band = layer.createLinearGradient(x - 365, y - 254, x + 365, y + 254);
    band.addColorStop(0, "transparent");
    band.addColorStop(0.25, "#fff7");
    band.addColorStop(0.5, "#fffe");
    band.addColorStop(0.75, "#fff7");
    band.addColorStop(1, "transparent");
    layer.globalCompositeOperation = "copy";
    layer.drawImage(die, 0, 0);
    layer.globalCompositeOperation = "destination-in";
    layer.fillStyle = band;
    layer.fillRect(0, 0, width, height);
    ctx.drawImage(layer.canvas, 0, 0);
  };
}
