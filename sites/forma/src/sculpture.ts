import { fallback } from "./fallback";
import { chrome } from "./chrome";
import { sections, trace } from "./strand";

function palette(hex: string) {
  return hex.match(/[0-9a-f]{2}/gi)!.map((value) => parseInt(value, 16) / 255);
}

export function createSculpture(
  canvas: HTMLCanvasElement,
  shadow: HTMLElement,
  surface: HTMLElement,
  initialColor: string,
  onSpin: (spinning: boolean) => void,
  webgl: boolean,
) {
  const events = new AbortController();
  const { signal } = events;
  let paused = false;
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  const path = new Float32Array(sections * 4);
  const { sin, cos, exp, min, max, PI } = Math;
  const gl = webgl
    ? canvas.getContext("webgl2", { alpha: true, antialias: true })
    : null;
  let renderer = gl ? chrome(gl) : { draw: fallback(canvas), dispose() {} };
  let shape = 0;
  const weights = [1, 0, 0];
  let from = weights.slice(),
    twist = 0;
  let intro = reduced.matches ? 1 : 0,
    morph = 1,
    wash = 1;
  let color = palette(initialColor),
    source = color,
    target = color;
  let time = 0,
    last = 0,
    frame = 0;
  let yaw = 0,
    pitch = 0,
    vx = 0,
    vy = 0,
    drag: PointerEvent | null = null;
  let drift = true,
    spinning = false,
    pointerX = 0,
    pointerY = 0,
    leanX = 0,
    leanY = 0;

  function request() {
    if (!frame && !document.hidden && !paused && !gl?.isContextLost())
      frame = requestAnimationFrame(draw);
  }

  const smooth = (progress: number) => 0.5 - 0.5 * cos(PI * progress);

  function transition(dt: number) {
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
      surface.style.setProperty(
        "--paper",
        `rgb(${color.map((c) => Math.round(c * 255))})`,
      );
    }
  }

  function draw(now: number) {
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
    renderer.draw(
      path,
      color,
      0.095 * sin(0.85 * time) + 0.17 * leanX + 0.26 * twist,
      smooth(intro),
    );
    const lift = 0.014 * sin(1.5 * time) + 0.055 * twist;
    canvas.style.transform = `translateY(${-100 * lift}%) scale(${1 - 0.14 * twist})`;
    shadow.style.transform = `scaleX(${1 - 2 * lift})`;
    shadow.style.opacity = String(min(1, intro * 2) * (1 - 5 * lift));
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

  function select(index: number) {
    if (shape === index) return;
    from = weights.slice();
    morph = 0;
    shape = index;
    request();
  }
  function changeColor(hex: string) {
    source = color;
    target = palette(hex);
    wash = 0;
    request();
  }
  function setSpin(on: boolean) {
    drift = on;
    spinning = on;
    onSpin(on);
    if (!on) vx = vy = 0;
    request();
  }
  canvas.addEventListener(
    "keydown",
    (event) => {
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
    },
    { signal },
  );

  canvas.addEventListener(
    "pointerdown",
    (event) => {
      if (!event.isPrimary || event.button !== 0) return;
      setSpin(false);
      drag = event;
      canvas.setPointerCapture(event.pointerId);
    },
    { signal },
  );
  document.addEventListener(
    "pointermove",
    (event) => {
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
    },
    { signal },
  );
  canvas.addEventListener(
    "lostpointercapture",
    (event) => {
      if (!drag || drag.pointerId !== event.pointerId) return;
      if (reduced.matches || event.timeStamp - drag.timeStamp > 90) vx = vy = 0;
      drag = null;
      request();
    },
    { signal },
  );

  reduced.addEventListener(
    "change",
    () => {
      if (reduced.matches) vx = vy = 0;
      request();
    },
    { signal },
  );
  function resume() {
    last = 0;
    request();
  }
  document.addEventListener("visibilitychange", resume, { signal });
  canvas.addEventListener(
    "webglcontextlost",
    (event) => event.preventDefault(),
    { signal },
  );
  canvas.addEventListener(
    "webglcontextrestored",
    () => {
      if (gl) renderer = chrome(gl);
      request();
    },
    { signal },
  );
  const observer = new ResizeObserver(() => {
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
  });
  observer.observe(canvas);
  return {
    select,
    changeColor,
    toggleSpin: () => setSpin(!spinning),
    setPaused(value: boolean) {
      paused = value;
      if (paused) {
        cancelAnimationFrame(frame);
        frame = 0;
      } else resume();
    },
    dispose() {
      events.abort();
      observer.disconnect();
      cancelAnimationFrame(frame);
      renderer.dispose();
    },
  };
}
