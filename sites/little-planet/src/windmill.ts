// All four sails share the same wooden frame and trailing lattice.
const tower = new Path2D("M440 294L509 294L521 389L429 404Z");
const spar = new Path2D("M0 0V-148");
const edges = new Path2D("M10 -54L16 -148M-10 -54L-16 -148");
const bars = new Path2D();
const shade = new Path2D("M0 0V-146");
const shadowBars = new Path2D();
for (let j = 0; j < 7; j++) {
  const y = -54 - j * 15.65;
  bars.moveTo(-11 - j, y);
  bars.lineTo(11 + j, y);
}
for (let j = 0; j < 6; j++) {
  shadowBars.moveTo(-13, -54 - j * 16);
  shadowBars.lineTo(13, -54 - j * 16);
}
const highlights = [
  new Path2D("M-2 -11V-146"),
  new Path2D("M-11 -54L-17 -147"),
  new Path2D("M-16 -147H16"),
];

export function windmill(
  c: CanvasRenderingContext2D,
  angle: number,
  dark: number,
) {
  function stroke(path: Path2D, width: number, color: string) {
    c.lineWidth = width;
    c.strokeStyle = color;
    c.stroke(path);
  }
  function hub(x: number, y: number, rx: number, ry: number, color: string) {
    c.fillStyle = color;
    c.beginPath();
    c.ellipse(x, y, rx, ry, 0, 0, 2 * Math.PI);
    c.fill();
  }

  c.save();
  c.clip(tower);
  c.translate(466, 295);
  c.scale(1, 0.88);
  c.rotate(angle);
  c.globalAlpha = 0.22 * (1 - dark * 0.7);
  for (let i = 0; i < 4; i++) {
    c.rotate(Math.PI / 2);
    stroke(shade, 10, "#533216");
    stroke(shadowBars, 5, "#533216");
  }
  c.restore();

  c.save();
  c.translate(475, 286);
  c.scale(1, 0.88);
  c.rotate(angle);
  for (let i = 0; i < 4; i++) {
    c.rotate(Math.PI / 2);
    c.save();
    c.translate(1.8, 2);
    stroke(spar, 10, "#5b301c");
    stroke(edges, 5.5, "#5b301c");
    stroke(bars, 5, "#5b301c");
    c.restore();
    stroke(spar, 7, "#c47a3e");
    stroke(edges, 3.2, "#c47a3e");
    stroke(bars, 3, "#c47a3e");
    stroke(highlights[0], 2, "#fbd099");
    stroke(highlights[1], 1.6, "#ffddab");
    stroke(highlights[2], 1.8, "#ffe2af");
  }
  c.restore();
  hub(475, 287, 12, 11, "#653316");
  hub(475, 284, 11, 10, "#d18c50");
  hub(475, 284, 6, 6, "#59301b");
  hub(473, 282, 2, 2, "#fff6ce");
}
