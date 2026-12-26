import { fallback } from "./fallback.js";
import { chrome } from "./chrome.js";
import { sections, trace } from "./strand.js";

const canvas = document.querySelector("canvas");
const shadow = document.querySelector(".shadow");
const objects = document.querySelector("#objects");
const about = document.querySelector("#about");
const spin = document.querySelector("#turn");
const swatches = [...document.querySelectorAll(".swatches button")];
const reduced = matchMedia("(prefers-reduced-motion: reduce)");
const names = ["Loop", "Orbit", "Knot"];
const path = new Float32Array(sections * 4);
const { sin, cos, exp, min, max, PI } = Math;
const gl = canvas.getContext("webgl2", { alpha: true, antialias: true });
let render = gl ? chrome(gl) : fallback(canvas);
let shape = 0;
const weights = [1, 0, 0];
let from,
  twist = 0;
let intro = reduced.matches ? 1 : 0,
  morph = 1,
  wash = 1;
let color = palette(swatches[0]),
  source = color,
  target = color;
let time = 0,
  last = 0,
  frame = 0;
let yaw = 0,
  pitch = 0,
  vx = 0,
  vy = 0,
  drag;
let drift = true,
  spinning = false,
  pointerX = 0,
  pointerY = 0,
  leanX = 0,
  leanY = 0;

function palette(button) {
  return button.style
    .getPropertyValue("--color")
    .match(/[0-9a-f]{2}/gi)
    .map((value) => parseInt(value, 16) / 255);
}

function request() {
  if (
    !frame &&
    !document.hidden &&
    !objects.open &&
    !about.open &&
    !gl?.isContextLost()
  )
    frame = requestAnimationFrame(draw);
}

const smooth = (progress) => 0.5 - 0.5 * cos(PI * progress);

function transition(dt) {
  if (morph < 1) {
    morph = reduced.matches ? 1 : min(1, morph + dt / 1.16);
    const change = smooth(morph);
    for (let i = 0; i < weights.length; i++) {
      weights[i] = from[i] + (Number(i === shape) - from[i]) * change;
    }
    // Derive the turn from the blend so reversing it preserves the pose.
    twist = min(1, 2 * (1 - weights.reduce((sum, w) => sum + w * w, 0)));
  }
  if (wash < 1) {
    wash = reduced.matches ? 1 : min(1, wash + dt / 0.65);
    const change = smooth(wash);
    color = source.map((c, i) => c + (target[i] - c) * change);
    document.body.style.setProperty(
      "--paper",
      `rgb(${color.map((c) => Math.round(c * 255))})`,
    );
  }
}

function draw(now) {
  frame = 0;
  const dt = last ? min((now - last) / 1000, 0.065) : 0;
  last = now;
  const idle = drift && !reduced.matches && gl && !drag;
  intro = reduced.matches ? 1 : min(1, intro + dt / 1.65);
  transition(dt);

  const ease = 1 - exp(-dt * 5);
  if (idle) {
    time += dt;
    leanX += (pointerX - leanX) * ease;
    leanY += (pointerY - leanY) * ease;
  }
  if (!drag) {
    vx += ((spinning ? 0.88 : 0) - vx) * ease;
    vy *= 1 - ease;
    yaw += vx * dt;
    pitch += vy * dt;
  }
  const opening = (1 - intro) ** 3;
  trace(
    path,
    weights,
    yaw -
      0.25 +
      0.34 * sin(0.58 * time) +
      leanX * 0.19 +
      opening * 1.5 +
      twist * 0.8,
    pitch + 0.18 + 0.25 * sin(0.74 * time) + leanY * 0.14 + twist * 0.4,
    -0.34 + 0.16 * sin(0.52 * time) - opening * 1.8 + 0.52 * twist,
    time,
  );
  render(
    path,
    color,
    0.095 * sin(0.85 * time) + 0.17 * leanX + 0.26 * twist,
    smooth(intro),
  );
  const lift = 0.014 * sin(1.5 * time) + 0.055 * twist;
  canvas.style.transform = `translateY(${-100 * lift}%) scale(${1 - 0.14 * twist})`;
  shadow.style.transform = `scaleX(${1 - 2 * lift})`;
  shadow.style.opacity = min(1, intro * 2) * (1 - 5 * lift);
  if (
    idle ||
    spinning ||
    (!drag && Math.abs(vx) + Math.abs(vy) > 0.005) ||
    morph < 1 ||
    intro < 1 ||
    wash < 1
  ) {
    request();
  } else last = 0;
}

const choices = names.map((name, index) => {
  const button = document.createElement("button");
  const basis = names.map((_, i) => Number(i === index));
  trace(path, basis, 0, 0, -0.34, 0);
  const points = [];
  for (let i = 0; i < path.length; i += 8)
    points.push(path[i].toFixed(3) + "," + path[i + 1].toFixed(3));
  button.innerHTML = `<svg viewBox="-1 -1 2 2" aria-hidden="true"><polygon points="${points.join(" ")}"/></svg>${name}`;
  button.setAttribute("aria-pressed", String(index === shape));
  button.onclick = () => {
    objects.close();
    if (index !== shape) select(index);
  };
  document.querySelector("#choices").append(button);
  return button;
});
function select(index) {
  from = weights.slice();
  morph = 0;
  shape = index;
  choices.forEach((button, i) =>
    button.setAttribute("aria-pressed", String(i === shape)),
  );
  const number = document.querySelector("#number");
  const name = document.querySelector("#name");
  number.textContent = "0" + (shape + 1);
  name.textContent = names[shape];
  if (!reduced.matches) {
    for (const label of [number, name]) {
      label.animate(
        [
          { opacity: 0, transform: "translateY(8px)" },
          { opacity: 1, transform: "none" },
        ],
        450,
      );
    }
  }
  canvas.setAttribute(
    "aria-label",
    names[shape] + ", chrome sculpture. Drag or use arrow keys to rotate.",
  );
  request();
}
document.querySelector("#next").onclick = () =>
  select((shape + 1) % names.length);
document.querySelector("#previous").onclick = () =>
  select((shape + names.length - 1) % names.length);
document.querySelector("#work").onclick = () => objects.showModal();
document.querySelector("#studio").onclick = () => about.showModal();

function setSpin(on) {
  drift = on;
  spinning = on;
  spin.querySelector("span").textContent = on ? "Stop" : "Spin";
  spin.setAttribute("aria-pressed", String(on));
  if (!on) vx = vy = 0;
  request();
}
spin.onclick = () => setSpin(!spinning);
canvas.onkeydown = (event) => {
  const step = {
    ArrowLeft: [-1, 0],
    ArrowRight: [1, 0],
    ArrowUp: [0, 1],
    ArrowDown: [0, -1],
  }[event.key];
  if (!step) return;
  event.preventDefault();
  yaw += step[0] * 0.2;
  pitch += step[1] * 0.2;
  setSpin(false);
};
swatches.forEach((button) => {
  button.onclick = () => {
    for (const item of swatches)
      item.setAttribute("aria-pressed", String(item === button));
    source = color;
    target = palette(button);
    wash = 0;
    request();
  };
});

canvas.onpointerdown = (event) => {
  if (!event.isPrimary || event.button !== 0) return;
  setSpin(false);
  drag = event;
  canvas.setPointerCapture(event.pointerId);
};
document.onpointermove = (event) => {
  if (!event.isPrimary) return;
  if (event.pointerType === "mouse") {
    pointerX = (2 * event.clientX) / innerWidth - 1;
    pointerY = (2 * event.clientY) / innerHeight - 1;
  }
  if (drag?.pointerId !== event.pointerId) return;
  const scale = 5 / canvas.clientWidth;
  const dx = (event.clientX - drag.clientX) * scale;
  const dy = (event.clientY - drag.clientY) * scale;
  const dt = max(8, event.timeStamp - drag.timeStamp) / 1000;
  yaw += dx;
  pitch += dy;
  vx = max(-6, min(6, dx / dt));
  vy = max(-6, min(6, dy / dt));
  drag = event;
  request();
};
canvas.onlostpointercapture = (event) => {
  if (!drag || drag.pointerId !== event.pointerId) return;
  if (reduced.matches || event.timeStamp - drag.timeStamp > 90) vx = vy = 0;
  drag = null;
  request();
};

reduced.onchange = () => {
  if (reduced.matches) vx = vy = 0;
  request();
};
function resume() {
  last = 0;
  request();
}
objects.onclose = resume;
about.onclose = resume;
document.onvisibilitychange = resume;
canvas.addEventListener("webglcontextlost", (event) => event.preventDefault());
canvas.addEventListener("webglcontextrestored", () => {
  render = chrome(gl);
  request();
});
new ResizeObserver(() => {
  const size = min(
    gl ? 1600 : 512,
    Math.round(canvas.clientWidth * devicePixelRatio),
  );
  if (!size) return;
  if (canvas.width !== size) {
    canvas.width = size;
    canvas.height = size;
  }
  request();
}).observe(canvas);
