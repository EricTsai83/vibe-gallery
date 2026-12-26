import { cloudBank } from "./atmosphere";
import { waterfall } from "./waterfall";
import { gulls } from "./gulls";
import { sheep } from "./sheep";
import { chimney } from "./smoke";
import { garden } from "./garden";
import { cottageLights } from "./cottage";
import type { Place, Sky } from "./trails";

const { sin, cos, PI, exp } = Math;
const turn = 2 * PI;
function smooth(value: number) {
  const v = Math.min(1, Math.max(0, value));
  return v * v * (3 - 2 * v);
}

// Stable variation for wind, leaves and drops.
function noise(i: number) {
  const n = sin(i * 12.9898 + 77) * 43758.5453;
  return n - Math.floor(n);
}

export function landscape(
  canvas: HTMLCanvasElement,
  initial: Sky & { complete: boolean },
) {
  const c = canvas.getContext("2d")!;
  const falls = waterfall(c);
  const windows = cottageLights(c);
  const smoke = chimney(c);
  const flowers = garden(c);
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  let sky = initial;
  let time = 0,
    last = 0,
    frame = 0;
  let dark = +sky.night,
    rain = +sky.rain,
    bow = +sky.complete;
  let angle = -0.8,
    speed = 0;
  let wind = 0;
  const started = new Map<Place, number>();
  const age = (name: Place) => time - (started.get(name) ?? -100);
  const pulse = (name: Place, length: number) => {
    const t = age(name) / length;
    return smooth(t * 7) * smooth(2 - t * 2);
  };

  function oval(
    x: number,
    y: number,
    rx: number,
    ry: number,
    fill: string | CanvasGradient,
    rot = 0,
  ) {
    c.fillStyle = fill;
    c.beginPath();
    c.ellipse(x, y, rx, ry, rot, 0, turn);
    c.fill();
  }
  function glow(
    x: number,
    y: number,
    r: number,
    color: string,
    opacity: number,
  ) {
    if (opacity < 0.005) return;
    const g = c.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, color);
    g.addColorStop(1, "transparent");
    c.save();
    c.globalAlpha *= opacity;
    oval(x, y, r, r, g);
    c.restore();
  }
  function stick(
    x: number,
    y: number,
    u: number,
    v: number,
    width: number,
    color: string,
  ) {
    c.beginPath();
    c.moveTo(x, y);
    c.lineTo(u, v);
    c.lineWidth = width;
    c.strokeStyle = color;
    c.stroke();
  }

  function sails() {
    c.save();
    // The rotating lattice only casts its shadow on the side of the tower.
    c.save();
    c.clip(new Path2D("M440 294L509 294L521 389L429 404Z"));
    c.translate(466, 295);
    c.scale(1, 0.88);
    c.rotate(angle);
    c.globalAlpha = 0.22 * (1 - dark * 0.7);
    for (let i = 0; i < 4; i++) {
      c.rotate(PI / 2);
      stick(0, 0, 0, -146, 10, "#533216");
      for (let j = 0; j < 6; j++)
        stick(-13, -54 - j * 16, 13, -54 - j * 16, 5, "#533216");
    }
    c.restore();
    c.translate(475, 286);
    c.scale(1, 0.88);
    c.rotate(angle);
    for (let i = 0; i < 4; i++) {
      c.rotate(PI / 2);
      // The spars are bevelled and the trailing lattice widens at its tip.
      for (let pass = 0; pass < 2; pass++) {
        c.save();
        if (!pass) c.translate(1.8, 2);
        const wood = pass ? "#c47a3e" : "#5b301c";
        stick(0, 0, 0, -148, pass ? 7 : 10, wood);
        stick(10, -54, 16, -148, pass ? 3.2 : 5.5, wood);
        stick(-10, -54, -16, -148, pass ? 3.2 : 5.5, wood);
        for (let j = 0; j < 7; j++) {
          const y = -54 - j * 15.65;
          stick(-11 - j, y, 11 + j, y, pass ? 3 : 5, wood);
        }
        c.restore();
      }
      stick(-2, -11, -2, -146, 2, "#fbd099");
      stick(-11, -54, -17, -147, 1.6, "#ffddab");
      stick(-16, -147, 16, -147, 1.8, "#ffe2af");
    }
    c.restore();
    oval(475, 287, 12, 11, "#653316");
    oval(475, 284, 11, 10, "#d18c50");
    oval(475, 284, 6, 6, "#59301b");
    oval(473, 282, 2, 2, "#fff6ce");
  }

  const targets = canvas.parentElement!.querySelectorAll<HTMLElement>(".sheep");
  const flock = sheep(
    c,
    () => {
      if (reduced.matches) paint(0);
    },
    targets,
  );

  function breeze() {
    const elapsed = age("Windmill");
    if (elapsed > 3.5) return;
    // A front travels from left to right. Short luminous strands and airborne
    // leaves share the same wake at the hub, then disperse above the treetop.
    c.save();
    for (let i = 0; i < 18; i++) {
      const t = (elapsed - 0.9 * noise(i + 1)) / (1.75 + noise(i + 77) * 0.8);
      if (t <= 0 || t >= 1) continue;
      const y0 = 228 + noise(i + 13) * 182;
      const phase = i * 3.9;
      const height = (x: number) =>
        y0 -
        0.108 * x +
        17 * sin(x * 0.009 + phase) +
        38 * sin((x - 400) * 0.017 + phase) * exp(-(((x - 490) / 184) ** 2));
      const x = 28 + t * 1150;
      const y = height(x);
      const visibility = smooth(t * 6) * smooth((1 - t) * 3.5);
      if (i < 6) {
        const length = 110 + noise(i) * 148;
        const tail = c.createLinearGradient(x - length, 0, x, 0);
        tail.addColorStop(0, "#ffffff00");
        tail.addColorStop(0.73, "#fffcdfb0");
        tail.addColorStop(1, "#ffffff00");
        c.globalAlpha = visibility * 0.88;
        c.strokeStyle = tail;
        c.lineWidth = 1.8 + noise(i + 3) * 1.8;
        c.beginPath();
        for (let j = 0; j <= 28; j++) {
          const u = x - length * (1 - j / 28);
          c.lineTo(u, height(u));
        }
        c.stroke();
      } else {
        c.globalAlpha = visibility;
        const roll = phase + t * 13;
        oval(
          x,
          y,
          8,
          1.3 + 2.8 * Math.abs(sin(roll)),
          i % 2 ? "#aac643" : "#f6d467",
          roll,
        );
        oval(x, y - 1, 6, 0.85, "#fff8b5", roll);
      }
    }
    c.restore();
  }

  function canopy() {
    // Release leaves in waves so a gust travels across the canopy.
    for (let i = 0; i < 22; i++) {
      const t = (age("Oak") - noise(i) * 1.2) / (3.5 + noise(i + 40) * 1.7);
      if (t < 0 || t >= 1) continue;
      const sway = t * 14 + i * 3;
      const x =
        673 + noise(i + 70) * 345 + 42 * sin(sway) + t * (123 + 51 * rain);
      const y = 128 + noise(i + 52) * 107 + t * 517 + 19 * cos(sway);
      c.globalAlpha = smooth(t * 9) * smooth((1 - t) * 4);
      oval(
        x,
        y,
        10,
        1 + 4 * Math.abs(cos(sway * 1.7)),
        i % 2 ? "#bbcb31" : "#789331",
        sway * 0.7,
      );
      oval(x, y - 1, 8, 1.3, "#f9e966", sway * 0.7);
    }
    c.globalAlpha = 1;
  }

  function meadow() {
    const nectar = pulse("Daisies", 7);
    for (let i = 0; i < 16; i++) {
      const a = time * (1.3 + noise(i) * 0.6) + i * 4;
      const x =
        275 +
        (i % 2) * 159 +
        sin(a) * 47 +
        cos(a * 0.41) * 22 +
        nectar * 65 * cos(a * 0.5);
      const y =
        630 + (i % 2) * 78 + sin(a * 1.7) * 19 - nectar * (70 + noise(i) * 120);
      if (dark > 0.01) {
        const light = dark * (0.5 + 0.5 * sin(a * 2)) * (0.4 + nectar * 0.6);
        glow(x, y, 15, "#fff972", light);
        oval(x, y, 3, 3, `rgba(255,255,166,${light})`);
      }
      if (i < 5 && nectar > 0.01) {
        c.save();
        c.globalAlpha = (1 - dark) * nectar;
        c.translate(x, y);
        c.rotate(0.45 * sin(a));
        const spread = 2 + 10 * Math.abs(sin(time * 17 + i));
        for (const dir of [-1, 1]) {
          oval(
            dir * spread * 0.66,
            0,
            spread * 0.67,
            10,
            "#612d1a",
            dir * 0.32,
          );
          oval(
            dir * spread * 0.65,
            0,
            spread * 0.56,
            8,
            i % 2 ? "#ffad33" : "#fff3ad",
            dir * 0.32,
          );
          oval(dir * spread * 0.53, 8, spread * 0.49, 5, "#ef9232");
        }
        stick(0, -4, 0, 9, 2, "#532c16");
        c.restore();
      }
    }
  }

  // Cache the spectrum with a soft lower edge, independent of the animated spray.
  const rainbow = document.createElement("canvas");
  rainbow.width = 440;
  rainbow.height = 220;
  const layer = rainbow.getContext("2d")!;
  const arc = layer.createRadialGradient(220, 220, 122, 220, 220, 219);
  [
    "#ae8fff00",
    "#a28dff",
    "#7abaff",
    "#81edca",
    "#fff892",
    "#ffa654",
    "#ff8877",
    "#ff887700",
  ].forEach((color, i) => arc.addColorStop(i / 7, color));
  layer.fillStyle = arc;
  layer.fillRect(0, 0, 440, 220);
  layer.globalCompositeOperation = "destination-in";
  const fade = layer.createLinearGradient(0, 120, 0, 220);
  fade.addColorStop(0, "white");
  fade.addColorStop(1, "transparent");
  layer.fillStyle = fade;
  layer.fillRect(0, 0, 440, 220);

  function paint(dt: number) {
    const blend = 1 - exp(-dt * 4);
    dark += (+sky.night - dark) * blend;
    rain += (+sky.rain - rain) * blend;
    bow += (+sky.complete - bow) * blend;
    const front = age("Windmill");
    const gust = smooth((front - 0.47) / 0.52) * smooth((3.85 - front) / 2.45);
    const downstream =
      smooth((front - 1.1) / 0.7) * smooth((4.6 - front) / 2.5);
    wind += (pulse("Oak", 3) + downstream * 1.5 - wind) * (1 - exp(-dt * 3));
    const target = 0.36 * rain + 4.15 * gust + 1.1 * pulse("Oak", 3);
    speed += (target - speed) * (1 - exp(-dt * (target > speed ? 3.2 : 1.18)));
    angle += speed * dt;
    c.clearRect(0, 0, 1254, 1254);
    c.lineCap = "round";
    c.imageSmoothingQuality = "high";
    c.save();
    // Shade the moving parts before drawing fireflies and light from the house.
    breeze();
    sails();
    gulls(c, reduced.matches ? 0 : time, wind);
    flowers.draw(time, wind, reduced.matches);
    flock.draw(time, dt, reduced.matches);
    canopy();
    falls(dt, age("Waterfall"), rain, wind);
    cloudBank(c, reduced.matches ? 0 : time);
    if (dark > 0.001 || rain > 0.001) {
      c.globalCompositeOperation = "source-atop";
      c.fillStyle = `rgba(11,32,67,${0.52 * dark + 0.09 * rain})`;
      c.fillRect(0, 0, 1254, 1254);
    }
    c.restore();
    windows.draw(time, dt, dark, reduced.matches);
    smoke(dt, wind, rain, dark);
    meadow();
    const mist = Math.max(
      bow,
      smooth((age("Waterfall") - 0.82) / 1.25) *
        smooth((5.1 - age("Waterfall")) / 2.1) *
        0.5 *
        (1 - dark) *
        (1 - rain),
    );
    if (mist > 0.01) {
      c.save();
      c.globalAlpha = mist * (0.78 - dark * 0.18);
      c.drawImage(rainbow, 674 + wind * 10, 942, 406, 203);
      c.restore();
    }
  }

  function tick(now: number) {
    const dt = last ? Math.min(0.05, (now - last) / 1000) : 0;
    last = now;
    time += dt;
    paint(dt);
    frame = requestAnimationFrame(tick);
  }
  function resetMotion() {
    cancelAnimationFrame(frame);
    last = 0;
    if (reduced.matches) {
      dark = +sky.night;
      rain = +sky.rain;
      bow = +sky.complete;
      paint(0);
    } else frame = requestAnimationFrame(tick);
  }
  const observer = new ResizeObserver(() => {
    const side = Math.min(
      1600,
      Math.round(canvas.clientWidth * devicePixelRatio),
    );
    if (side === 0 || (side === canvas.width && side === canvas.height)) return;
    canvas.width = canvas.height = side;
    c.setTransform(side / 1254, 0, 0, side / 1254, 0, 0);
    paint(0);
  });
  observer.observe(canvas);
  reduced.addEventListener("change", resetMotion);
  resetMotion();
  return {
    update(next: typeof initial) {
      if (next.rain) flowers.water(time, reduced.matches);
      sky = next;
      if (reduced.matches) resetMotion();
    },
    visit(place: Place) {
      started.set(place, time);
      if (place === "Cottage") windows.toggle(time);
      if (place === "Sheep") flock.listen(time);

      if (reduced.matches) {
        time += place === "Sheep" || place === "Waterfall" ? 2 : 0.8;
        if (place === "Windmill") angle += 0.65;
        paint(0);
      }
    },
    destroy() {
      flock.destroy();
      observer.disconnect();
      reduced.removeEventListener("change", resetMotion);
      cancelAnimationFrame(frame);
    },
  };
}
