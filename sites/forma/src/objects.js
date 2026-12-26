// Render a swept tube at rest. Dragging changes the camera angle.
// Each projected segment contributes a depth and a surface normal.
const canvas = document.querySelector("canvas");
const ctx = canvas.getContext("2d");
const names = ["Loop", "Orbit", "Knot"];
let shape = 0,
  angle = -0.35,
  tilt = 0;
const { sin, cos, sqrt, min, max, PI } = Math;

function center(t) {
  const turns = [3, 2, 5][shape];
  const orbit = [2, 1, 2][shape];
  const r = 0.6 + 0.2 * cos(turns * t);
  const x = r * cos(orbit * t),
    y = r * sin(orbit * t),
    z = 0.29 * sin(turns * t);
  const u = x * cos(angle) + z * sin(angle);
  const depth = z * cos(angle) - x * sin(angle);
  const vertical = y * cos(tilt) - depth * sin(tilt);
  return [
    0.5 + 0.49 * (u * 0.94 - vertical * 0.34),
    0.5 + 0.49 * (u * 0.34 + vertical * 0.94),
    0.49 * (depth * cos(tilt) + y * sin(tilt)),
  ];
}

function render(n) {
  canvas.width = canvas.height = n;
  const image = ctx.createImageData(n, n);
  const depth = new Float32Array(n * n).fill(-Infinity);
  const radius = [0.086, 0.124, 0.063][shape] * n;
  const paper = getComputedStyle(document.body)
    .backgroundColor.match(/\d+/g)
    .map(Number);
  const sections = 360;
  let [x, y, z] = center(0).map((v) => v * n);
  for (let k = 1; k <= sections; k++) {
    const [u, v, w] = center((2 * PI * k) / sections).map((c) => c * n);
    const dx = u - x,
      dy = v - y,
      dz = w - z;
    const length2 = dx * dx + dy * dy;
    const stretch = dz / sqrt(length2 * (length2 + dz * dz));
    const loX = max(0, Math.floor(min(x, u) - radius)),
      hiX = min(n - 1, Math.ceil(max(x, u) + radius));
    const loY = max(0, Math.floor(min(y, v) - radius)),
      hiY = min(n - 1, Math.ceil(max(y, v) + radius));
    for (let j = loY; j <= hiY; j++)
      for (let i = loX; i <= hiX; i++) {
        const px = i - x,
          py = j - y,
          dot = px * dx + py * dy;
        const cross = px * dy - py * dx;
        const span = radius * radius - (cross * cross) / length2;
        if (span <= 0) continue;
        const t = min(1, max(0, dot / length2 + stretch * sqrt(span)));
        const a = px - t * dx,
          b = py - t * dy;
        const c2 = radius * radius - a * a - b * b;
        if (c2 < 0) continue;
        const c = sqrt(c2),
          h = z + t * dz + c,
          offset = j * n + i;
        if (h <= depth[offset]) continue;
        depth[offset] = h;
      }
    x = u;
    y = v;
    z = w;
  }
  // Derive a smooth normal from the frontmost surface. Avoid sampling across
  // an occlusion where two parts of the knot pass in front of one another.
  for (let offset = 0; offset < n * n; offset++) {
    const h = depth[offset];
    if (!Number.isFinite(h)) continue;
    const d = n > 550 ? 3 : 1;
    const slope = (step) => {
      const left = depth[offset - step],
        right = depth[offset + step];
      const dl = h - left,
        dr = right - h;
      if (Math.abs(dl) > 10 * d) return Number.isFinite(dr) ? dr / d : 0;
      if (Math.abs(dr) > 10 * d) return dl / d;
      return (dl + dr) / (2 * d);
    };
    const a = slope(d),
      b = slope(n * d);
    const nz = 1 / sqrt(1 + a * a + b * b),
      nx = -a * nz,
      ny = -b * nz;
    const rx = 2 * nx * nz,
      ry = 2 * ny * nz,
      rz = 2 * nz * nz - 1;
    // Broad soft boxes, dark studio flags, and a colored floor.
    const sky = ry + 0.2 * rx + 0.08 * sin(6 * rz);
    const band = (pos, width) => Math.exp(-(((sky - pos) / width) ** 2));
    const shine =
      24 +
      145 * band(-0.72, 0.49) +
      195 * band(-0.46, 0.12) +
      190 * band(0.25, 0.12) +
      95 * band(0.56, 0.22) +
      145 * band(0.87, 0.075) +
      90 * band(-0.08, 0.026) +
      140 * Math.pow(max(0, 0.75 * rx + 0.66 * rz), 32);
    const bounce =
      0.54 * band(0.74, 0.11) + 0.32 * band(-0.2, 0.045) + 0.4 * (1 - nz) ** 4;
    const shadow = 0.82 + (0.18 * h) / (n * 0.25);
    for (let p = 0; p < 3; p++)
      image.data[offset * 4 + p] =
        shadow * (shine * (0.98 + p * 0.03) + bounce * paper[p]);
    image.data[offset * 4 + 3] = 255;
  }
  ctx.putImageData(image, 0, 0);
}
function finish() {
  render(min(1152, Math.round(canvas.clientWidth * devicePixelRatio)));
}
const objects = document.querySelector("#objects");
const choices = names.map((name, index) => {
  const button = document.createElement("button");
  button.textContent = "0" + (index + 1) + "　" + name;
  button.onclick = () => {
    select(index);
    objects.close();
  };
  document.querySelector("#choices").append(button);
  return button;
});
function select(index) {
  shape = index;
  choices.forEach((button, i) => button.setAttribute("aria-pressed", String(i === index)));
  document.querySelector("#caption").textContent =
    "0" + (shape + 1) + " / 03　" + names[shape];
  canvas.setAttribute("aria-label", names[shape] + ", chrome sculpture. Drag or use arrow keys to rotate.");
  finish();
}
select(0);
document.querySelector("#next").onclick = () => select((shape + 1) % names.length);
document.querySelector("#work").onclick = () => objects.showModal();
document.querySelector("#studio").onclick = () => document.querySelector("#about").showModal();

const spin = document.querySelector("#turn");
let frame = 0;
let last = 0;
function rotate(time) {
  if (time - last >= 40) {
    angle += min(80, time - last) * 0.00055;
    last = time;
    render(360);
  }
  frame = requestAnimationFrame(rotate);
}
function setSpin(on) {
  cancelAnimationFrame(frame);
  frame = on ? requestAnimationFrame(rotate) : 0;
  spin.textContent = on ? "Stop Ⅱ" : "Spin ↻";
  if (!on) finish();
}
spin.onclick = () => setSpin(!frame);
canvas.onkeydown = (event) => {
  const step = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] }[event.key];
  if (!step) return;
  event.preventDefault();
  angle += step[0] * 0.2;
  tilt += step[1] * 0.2;
  setSpin(false);
};
document.querySelectorAll(".swatches button").forEach((button) => {
  button.onclick = () => {
    document.body.style.setProperty(
      "--paper",
      button.style.getPropertyValue("--color"),
    );
    document
      .querySelector(".swatches [aria-pressed=true]")
      .setAttribute("aria-pressed", "false");
    button.setAttribute("aria-pressed", "true");
    finish();
  };
});
let origin, start, topY, startTilt;
canvas.onpointerdown = (e) => {
  if (!e.isPrimary) return;
  if (frame) setSpin(false);
  topY = e.clientY;
  startTilt = tilt;
  origin = e.clientX;
  start = angle;
  canvas.setPointerCapture(e.pointerId);
};
canvas.onpointermove = (e) => {
  if (e.isPrimary && canvas.hasPointerCapture(e.pointerId)) {
    tilt = startTilt - (e.clientY - topY) * 0.008;
    angle = start + (e.clientX - origin) * 0.008;
    render(360);
  }
};
canvas.onlostpointercapture = finish;
new ResizeObserver(finish).observe(canvas);
