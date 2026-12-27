import { sceneLink } from "../scene-link";
import { buffer, clamp, cos, createNoise, ease, mix, sin, TAU, unitX, unitY, yieldToBrowser } from "./drawing";
import { createJourney, feedingStart, paddleMotion } from "./journey";
import { createStreet, cityZoom } from "./street";

type Playback = {
  loading: boolean;
  chosen: number;
  running: boolean;
  touring: boolean;
  presented: number;
  copyVisible: boolean;
  hintVisible: boolean;
};

type Transition = {
  time: number;
  sourceIndex: number;
  duration: number;
  simple: boolean;
  leavingTrail?: boolean;
  priorEpoch?: number;
};

type TouchEffect = { x: number; y: number; start: number };

// The last two channels blend city lights and enchanted forest effects.
export const worlds = [
  {
    id: "ink",
    title: "Ink Wash",
    caption: "A lantern draws a golden path across the lake.",
    hint: "Tap the lake for ripples",
    src: "moon.webp",
    ground: "#06142b",
    dust: [246, 196, 115, 0, 0],
  },
  {
    id: "tech",
    title: "Tech",
    caption: "The path turns neon as a runner crosses the city.",
    hint: "Tap the street for light trails",
    src: "tech.webp",
    ground: "#020f18",
    dust: [78, 226, 255, 1, 0],
  },
  {
    id: "fantasy",
    title: "Fantasy",
    caption: "At the forest’s edge, the light settles on a white stag.",
    hint: "Tap the path for sparks",
    src: "forest-bend.webp",
    ground: "#1a1021",
    dust: [255, 183, 194, 0, 1],
  },
];

// Each mount owns its buffers, random sequence and animation clock.
export function mountScene(paper: HTMLSpanElement, onChange: (state: Playback) => void) {
  const images = [...paper.querySelectorAll<HTMLImageElement>("[data-plate]")];
  const sprites = Object.fromEntries(
    [...paper.parentElement!.querySelectorAll<HTMLImageElement>("[data-sprite]")].map(im => [im.dataset.sprite!, im]),
  );
  const pigment = paper.querySelector<HTMLCanvasElement>("#pigment")!.getContext("2d", { alpha: false })!;
  const air = paper.querySelector<HTMLCanvasElement>("#air")!.getContext("2d")!;
  const W = pigment.canvas.width, H = pigment.canvas.height;
  const { noise, rnd, lattice } = createNoise();
  air.setTransform(air.canvas.width / unitX, 0, 0, air.canvas.height / unitY, 0, 0);
  const source = buffer(W, H),
    target = buffer(W, H),
    wash = buffer(W, H);
  const mask = buffer(256, 144);
  const matte = mask.createImageData(mask.canvas.width, mask.canvas.height);
  const arrival = new Float32Array(matte.width * matte.height);

  function grain(x: number, y: number) {
    return (
      noise(x, y) * 0.52 +
      noise(x * 2.1, y * 2.1) * 0.28 +
      noise(x * 4.4, y * 4.4) * 0.14 +
      noise(x * 9, y * 9) * 0.06
    );
  }
  function wetPaper(px: number, py: number, revealTrail: boolean) {
    const w = matte.width,
      h = matte.height;
    const max = Math.hypot(Math.max(px, 1 - px) * w, Math.max(py, 1 - py) * h);
    for (let y = 0, k = 0; y < h; y++)
      for (let x = 0; x < w; x++, k++) {
        const tapDistance = Math.hypot(x - px * w, y - py * h) / max;
        // Preserve the tapped origin. A second front starts at the
        // runner's feet so the hooves always land on the forest path.
        const d = revealTrail
          ? Math.min(tapDistance, Math.hypot(x - .64*w, y - .75*h) / (.8*w))
          : tapDistance;
        // The city resolves in narrow scan lines. Fantasy opens in star-like waves.
        let phase;
        if (chosen === 1) {
          phase = Math.round(d * 35) * 0.018 + noise(Math.floor(y / 2), 7) * 0.07;
        } else if (chosen === 2) {
          const angle = Math.atan2(y - py * h, x - px * w);
          phase = d * 0.65 + 0.035 * sin(angle * 6 + d * 12) * Math.min(1, d * 5);
        } else {
          const edge = (grain(x * 0.045, y * 0.06) - 0.5) * 0.24 * Math.min(1, d * 5);
          phase = clamp(d * 0.66 + edge);
        }
        arrival[k] = Math.min(0.68, phase);
      }
  }
  function paintWash(progress: number, simple: boolean) {
    if (progress >= 1) {
      pigment.drawImage(target.canvas, 0, 0);
      return;
    }
    pigment.drawImage(source.canvas, 0, 0);
    if (progress <= 0) return;
    if (simple) {
      pigment.globalAlpha = ease(progress);
      pigment.drawImage(target.canvas, 0, 0);
      pigment.globalAlpha = 1;
      return;
    }
    // The advancing wet edge traverses a low-resolution mask, not the painting.
    const a = matte.data;
    for (let i = 0; i < arrival.length; i++)
      a[i * 4 + 3] = 255 * ease(clamp((progress - arrival[i]) / 0.32));
    mask.putImageData(matte, 0, 0);
    wash.globalCompositeOperation = "copy";
    wash.drawImage(target.canvas, 0, 0);
    wash.globalCompositeOperation = "destination-in";
    wash.drawImage(mask.canvas, 0, 0, W, H);
    pigment.drawImage(wash.canvas, 0, 0);
  }

  // Reflection and grain share the camera. Wind changes which ridges catch the light.
  const lake = { left: 378, top: 340, width: 662, height: 245 };
  const light = buffer(lake.width, lake.height);
  const lighting = light.createImageData(lake.width, lake.height);
  const waterSize = lake.width * lake.height;
  const weight = new Float32Array(waterSize);
  const warm = new Float32Array(waterSize);
  const slopes = new Float32Array(waterSize * 3);
  const receiving = new Uint32Array(waterSize);
  let count = 0;
  // Rows in the backing ImageData retain their original width.
  let waterStride = 1;
  // Both textures often update in the same display frame. Budget 5 ms
  // each to leave time for the moving characters and composition at 60 Hz.
  const textureBudget = 5;
  let slowWater = 0;
  let waterAt = -Infinity;

  // A wrapped sine table keeps the three waves per lit pixel inexpensive.
  // One step is less than a thousandth of a radian.
  const cycle = 8192;
  const wave = new Float32Array(cycle);
  for (let i = 0; i < cycle; i++) wave[i] = sin(TAU * i / cycle);
  const sampleWave = (angle: number) => wave[Math.round(angle * (cycle / TAU)) & (cycle - 1)];

  function sampleRiver() {
    count = 0;
    lighting.data.fill(0);
    const guide = buffer(lake.width, lake.height, { willReadFrequently: true });
    guide.drawImage(images[chosen], -lake.left, -lake.top, unitX, unitY);
    const paint = guide.getImageData(0, 0, lake.width, lake.height).data;
    for (let row = 0, k = 0; row < lake.height; row++) {
      // Perspective compresses the distant ripples into fine lines.
      const z = 118 * Math.log1p(row / 88);
      for (let col = 0; col < lake.width; col++, k++) {
        const x = lake.left + col;

        const i = k * 4;
        const r = paint[i],
          g = paint[i + 1],
          b = paint[i + 2];
        const luma = 0.27 * r + 0.59 * g + 0.14 * b;
        const glow = ease(clamp((luma - 37) / 133));
        const horizon = ease(clamp(row / 14));
        const shore = ease(clamp(col / 135));
        const power = glow * horizon * shore;
        if (power < 0.025) continue;
        receiving[count++] = k;
        weight[k] = power;
        warm[k] = clamp(0.5 + (r - b) / 116);
        const bend = noise(x * 0.018, z * 0.056) - 0.5;
        slopes[k * 3] = z * 0.255 + x * 0.022 + bend * 1.3;
        slopes[k * 3 + 1] = z * 0.456 - x * 0.038 + bend * 0.84;
        slopes[k * 3 + 2] = z * 0.765 + x * 0.061 + bend * 2.1;
      }
    }
  }

  function updateReflections(t: number) {
    const width = Math.ceil(lake.width / waterStride);
    const pixels = lighting.data;
    for (let n = 0; n < count; n++) {
      const k = receiving[n],
        j = 3 * k,
        i = waterStride === 1 ? 4*k :
          4*(Math.floor(k/lake.width)*lake.width + (k%lake.width)/waterStride);
      // Long swells carry the shorter ripples. No per-pixel clocks or
      // translating highlights, and no independent lantern flicker on the lake.
      const swell = sampleWave(slopes[j] - 0.58 * t);
      const wind = sampleWave(slopes[j + 1] - 0.81 * t + 0.42 * swell);
      const ripple = sampleWave(TAU / 4 + slopes[j + 2] - 1.08 * t + 0.56 * wind);
      const tilt = 0.48 * swell + 0.34 * wind + 0.18 * ripple;
      const gleam = tilt > 0;
      const hue = warm[k];
      pixels[i] = gleam ? 196 + 59 * hue : 15 + 38 * hue;
      pixels[i + 1] = gleam ? 228 + 11 * hue : 35 + 6 * hue;
      pixels[i + 2] = gleam ? 255 - 71 * hue : 72 - 39 * hue;
      pixels[i + 3] = weight[k] * Math.abs(tilt) * (gleam ? 154 : 99);
    }
    light.putImageData(lighting, 0, 0, 0, 0, width, lake.height);
  }
  // Preserve the vertical resolution of the fine horizontal wavelets.
  // Only reduce horizontal sampling on devices that repeatedly run late.
  function reflections(t: number) {
    if (Math.abs(t-waterAt) >= 1/30-.001) {
      const start = performance.now();
      updateReflections(t);
      waterAt = t;
      const cost = performance.now() - start;
      slowWater = cost > textureBudget ? slowWater + 1 : 0;
      if (waterStride === 1 && (slowWater >= 5 || cost > 32)) {
        waterStride = 4;
        count = 0;
        for (let k=0; k<waterSize; k++) {
          if (weight[k] && (k%lake.width)%waterStride === 0) receiving[count++] = k;
        }
        lighting.data.fill(0);
        updateReflections(t);
      }
    }
    air.save();
    air.clip(surface, "evenodd");
    air.drawImage(light.canvas, 0, 0, Math.ceil(lake.width/waterStride), lake.height,
      lake.left, lake.top, lake.width, lake.height);
    air.restore();
  }

  const motes = Array.from({ length: 39 }, () => ({
    x: 476 + rnd() * 532,
    y: 86 + rnd() * 306,
    t: rnd() * TAU,
    v: 0.23 + 0.38 * rnd(),
    r: 0.63 + rnd() * 1.08,
  }));
  function halo(x: number, y: number, r: number, alpha: number, color: string) {
    const s = air.createRadialGradient(x, y, 0, x, y, r);
    s.addColorStop(0, "rgba(" + color + "," + alpha + ")");
    s.addColorStop(0.4, "rgba(" + color + "," + alpha * 0.44 + ")");
    s.addColorStop(1, "rgba(" + color + ",0)");
    air.fillStyle = s;
    air.fillRect(x - r, y - r, 2 * r, 2 * r);
  }
  // Reference positions in the 1040 × 585 painting coordinate system.
  const moon = { x: 816, y: 98 };

  const house = { x: 1002, y: 146 };

  // A small flock seen from slightly below. Each bird alternates between short
  // beats and gliding, with the outer feathers lagging the root of the wing.
  const flock = [
    [0, 0, 1, 0.27],
    [37, -15, 0.73, 1.51],
    [54, 13, 0.8, 2.42],
    [83, 4, 0.57, 3.86],
    [107, 21, 0.51, 1.12],
  ];
  function birds(t: number, opacity: number) {
    const flight = (t + 2.55) % 18.5;
    if (flight > 12.5) return;
    const x0 = moon.x + 143 - 42 * flight;
    const y0 = moon.y - 10 + 11 * sin(flight * 0.92) + 2.4 * flight;
    for (const [dx, dy, size, p] of flock) {
      const x = x0 + dx + 7 * cos(flight * 0.72 + p);
      const y = y0 + dy + 6 * sin(0.96 * flight + p);
      const fade = ease(clamp((x - 535) / 142)) * ease(clamp((998 - x) / 83));
      if (!fade) continue;
      const beat = t * (7.7 + size * 0.92) + p;
      const strength = ease(clamp(1.2 * sin(t * 1.5 + p) + 0.5));
      const shoulder = -3.8 + strength * (4.7 * sin(beat) + 1.7);
      const tip = -5 + strength * (8 * sin(beat - 0.54) + 2);
      air.save();
      air.globalAlpha = fade * 0.94 * opacity;
      air.translate(x, y);
      air.rotate(-0.12 + 0.17 * cos(flight * 1.9 + p));
      air.scale(size, size);
      air.fillStyle = "#102038";
      air.beginPath();
      air.moveTo(-1.7, 0);
      air.quadraticCurveTo(-7, shoulder - 2, -15, tip);
      air.quadraticCurveTo(-7, shoulder + 2, 0, 2);
      air.quadraticCurveTo(5, shoulder + 1.4, 13, tip - 1.1);
      air.quadraticCurveTo(5, shoulder - 2, 1, -1);
      air.quadraticCurveTo(0, -3, -1.7, 0);
      air.fill();
      air.beginPath();
      air.moveTo(-2.7, -0.9);
      air.quadraticCurveTo(-0.9, -3, 2, 0.5);
      air.lineTo(5, 3.8);
      air.lineTo(0.7, 2.5);
      air.lineTo(-1, 1);
      air.fill();
      air.restore();
    }
  }

  // Terrain paths in the painting's 1040 x 585 coordinate space. Each node
  // gives the local centre and half-depth of a pocket of cold, moist air.
  const mistContours = [
    {
      wind: 5.2,
      opacity: 0.44,
      seed: 144,
      nodes: [
        [342, 90, 14],
        [442, 83, 25],
        [506, 68, 36],
        [590, 63, 29],
        [668, 78, 38],
        [742, 68, 25],
        [821, 49, 16],
        [910, 35, 12],
        [975, 43, 9],
      ],
    },
    {
      wind: 6.1,
      opacity: 0.66,
      seed: 73,
      nodes: [
        [475, 125, 23],
        [579, 117, 38],
        [647, 146, 36],
        [714, 145, 38],
        [776, 128, 36],
        [828, 122, 33],
        [871, 113, 23],
        [915, 97, 10],
      ],
    },
    {
      wind: 4.3,
      opacity: 0.49,
      seed: 237,
      nodes: [
        [472, 212, 12],
        [561, 208, 25],
        [627, 218, 36],
        [697, 237, 28],
        [747, 227, 21],
        [809, 195, 28],
        [860, 177, 12],
      ],
    },
    {
      wind: 7.2,
      opacity: 0.52,
      seed: 352,
      nodes: [
        [411, 320, 12],
        [484, 307, 22],
        [549, 295, 35],
        [634, 270, 30],
        [706, 268, 28],
        [770, 280, 22],
        [838, 267, 11],
      ],
    },
  ];

  // Precompute several octaves of continuous noise. The field wraps seamlessly
  // so the wind can keep its direction without reversing or jumping at an edge.
  const vapor = new Float32Array(512 * 256);
  function bakeVapor() {
    // One octave at a time keeps the wrap masks and amplitude out of
    // the pixel loop. Interpolate each lattice column once per scanline.
    for (let octave = 0; octave < 5; octave++) {
      const n = 8 << octave, step = 512 / n;
      const amplitude = 0.54 ** octave;
      const row = (v: number) => (((v & ((n >> 1) - 1)) + 29 * octave) & 255) * 256;
      for (let y = 0, k = 0; y < 256; y++) {
        const j = Math.floor(y / step);
        const fy = ease(y / step - j);
        const top = row(j), bottom = row(j + 1);
        for (let i = 0; i < n; i++) {
          const left = (i + 31 * octave) & 255;
          const right = (((i + 1) & (n - 1)) + 31 * octave) & 255;
          const a = mix(lattice[top + left], lattice[bottom + left], fy);
          const b = mix(lattice[top + right], lattice[bottom + right], fy);
          for (let x = 0; x < step; x++, k++)
            vapor[k] += (mix(a, b, ease(x / step)) - 0.5) * amplitude;
        }
      }
    }
  }
  function field(x: number, y: number) {
    const i = Math.floor(x),
      j = Math.floor(y);
    const x0 = i & 511,
      x1 = (i + 1) & 511,
      y0 = (j & 255) * 512,
      y1 = ((j + 1) & 255) * 512;
    return mix(
      mix(vapor[x0 + y0], vapor[x1 + y0], x - i),
      mix(vapor[x0 + y1], vapor[x1 + y1], x - i),
      y - j,
    );
  }

  type MistLayer = ReturnType<typeof makeMist>[number];
  let mistPaths: MistLayer[] = [];
  let slowMist = 0;
  // Match the fog texture to the displayed painting on small screens.
  let mistScale = Math.min(.82, Math.max(.35, paper.clientWidth / unitX * .58));
  function makeMist(scale: number) {
    return mistContours.map(layer => {
      const { nodes } = layer;
      const left = nodes[0][0],
        width = nodes.at(-1)![0] - left;
      const top = Math.floor(Math.min(...nodes.map(([, y, r]) => y - 1.45 * r)));
      const height =
        Math.ceil(Math.max(...nodes.map(([, y, r]) => y + 1.45 * r))) - top;
      const ctx = buffer(Math.ceil(width * scale), Math.ceil(height * scale));
      const frame = ctx.createImageData(ctx.canvas.width, ctx.canvas.height);
      const columns = [];
      let segment = 0;
      for (let i = 0; i < frame.width; i++) {
        const x = left + (i + 0.5) / scale;
        while (segment < nodes.length - 2 && x > nodes[segment + 1][0]) segment++;
        const a = nodes[segment],
          b = nodes[segment + 1];
        const f = ease(clamp((x - a[0]) / (b[0] - a[0])));
        const center = mix(a[1], b[1], f),
          radius = mix(a[2], b[2], f);
        const softEnds =
          ease(clamp((x - left) / 137)) * ease(clamp((left + width - x) / 84));
        const col = [];
        for (let j = 0; j < frame.height; j++) {
          const y = top + (j + 0.5) / scale,
            h = (y - center) / radius;
          if (Math.abs(h) > 1.4) continue;
          // Fade behind the traveller, pine trees and the roof at the right.
          const foreground = ease(
            clamp((282 - y) / 22 + Math.max(0, Math.abs(x - 678) - 12) / 32),
          );
          const lit = clamp(1 - Math.hypot(x - moon.x, y - moon.y) / 210);
          const weight =
            layer.opacity *
            softEnds *
            foreground *
            ease(clamp((1.4 - Math.abs(h)) / 0.79));
          const v = (y - center) * 2.75 + center * 0.37 + layer.seed;
          col.push({ y, offset: 4 * (j * frame.width + i), h, v, lit, weight });
        }
        columns.push({ x, center, radius, col });
      }
      return { ...layer, left, top, width, height, ctx, frame, columns, lastUpdate: -Infinity };
    });
  }

  // Use the same terrain contours for touch targets and for the painted fog.
  function inMist(x: number, y: number) {
    return mistPaths.some(({ left, width, columns }) => {
      const col = columns[Math.floor(((x - left) * columns.length) / width)];
      return col && Math.abs(col.center - y) < col.radius * 1.4 + 9;
    });
  }
  const gusts: TouchEffect[] = [];
  function gustField(t: number) {
    return gusts.map((g) => {
      const age = t - g.start;
      const spread = 1 - Math.exp(-2.6 * age);
      return {
        x: g.x - age * 4.2,
        y: g.y - 4 * spread,
        radius: 24 + 90 * spread + 5 * age,
        power: ease(clamp(age / 0.6)) * (1 - ease(clamp((age - 1.15) / 4.65))),
      };
    });
  }

  function drift(layer: MistLayer, t: number, tone: number[], currents: ReturnType<typeof gustField>) {
    const { wind, seed, frame, columns } = layer;
    const pixels = frame.data;
    // Shear the fine wisps a little faster than the broad billows. They
    // continually form and dissolve as the two densities pass through each other.
    const windX = wind * t + 3.2 * sin(0.21 * t + seed);
    const lift = t * 0.84;
    for (const { x, col } of columns) {
      const baseU = x * 0.76 + windX + seed;
      const roll = field(baseU * 0.62, seed + 0.91 * t);
      for (const { offset, h, v: baseV, lit, weight, y } of col) {
        let u = baseU,
          v = baseV,
          opacity = 1,
          height = h;
        // Backtrace each wisp into the moving air. Irregular edges and a slightly
        // denser rim let the two banks curl apart, then settle into the wind.
        for (const g of currents) {
          const dx = x - g.x;
          if (Math.abs(dx) > g.radius * 1.3) continue;
          const dy = y - g.y;
          const d2 = (dx * dx + dy * dy * 2.4) / (g.radius * g.radius);
          if (d2 > 1.65) continue;
          const rough = field(baseU * 1.34, baseV * 0.65 + lift);
          const d = Math.sqrt(d2) * (1 + rough * 0.24);
          const push = g.power * ease(clamp((1.22 - d) / 0.85));
          u -= (dx * 0.59 + dy * 0.16) * push;
          v -= (dy * 1.17 - dx * rough * 0.36) * push;
          height -= dy * 0.009 * push;
          opacity *=
            1 -
            g.power * ease(clamp((0.94 - d) / 0.57)) +
            0.43 * push * ease(clamp((d - 0.42) / 0.3));
        }
        const curl = field(u * 0.93 + v * 0.16, v * 0.64 + lift);
        const bend = roll * 0.58 + curl * 0.88;
        const body = field(u + curl * 19, v + bend * 42 + lift);
        const strand = field(
          u * 1.42 + windX * 0.32 + body * 15,
          v * 2.1 + curl * 74 + roll * 33 - 2.4 * lift,
        );
        const distance = height + bend * 0.81 + strand * 0.22;
        const density = clamp(
          0.5 +
            body * 0.8 +
            strand * 0.58 +
            curl * 0.19 -
            distance * distance * 0.81,
        );
        const alpha = weight * ease(density) * opacity;
        const edge = clamp(0.56 - distance * 0.58 - body * 0.42 + strand * 0.14);
        const silver = lit * edge;
        const shade = lit * clamp(0.55 + distance * 0.83 + body * 0.64);
        pixels[offset] = 144 + edge * 47 + silver * 93 - shade * 122 + tone[0];
        pixels[offset + 1] =
          171 + edge * 39 + silver * 57 - shade * 113 + tone[1];
        pixels[offset + 2] = 210 + edge * 25 - silver * 13 - shade * 83 + tone[2];
        pixels[offset + 3] = 255 * alpha;
      }
    }
    layer.ctx.putImageData(frame, 0, 0);
    layer.lastUpdate = t;
  }
  // Elevated rail routes traced from the skyline. The head and tail use
  // distances on the same track so they stay aligned through tight bends.
  function track(path: string) {
    const line = document.createElementNS("http://www.w3.org/2000/svg", "path");
    line.setAttribute("d", path);
    const length = line.getTotalLength();
    return Array.from({ length: Math.floor(length) + 1 }, (_, i) =>
      line.getPointAtLength(i),
    );
  }
  const rails = [
    // The lower train emerges from behind the illuminated cornice.
    track("M734 237 L891 196"),
    track("M917 77 Q953 61 1040 49"),
    track("M767 92 Q880 16 959 13"),
  ];
  function city(t: number, opacity: number) {
    air.save();
    air.globalCompositeOperation = "lighter";
    for (const [route, velocity, delay, color] of [
      [0, 50, 0, "255,66,50"],
      [0, 50, 3.8, "72,191,255"],
      [1, 39, 2, "82,208,255"],
      [2, 24, 6, "255,221,163"],
    ] as const) {
      const rail = rails[route];
      const position = (velocity * (t + delay)) % (rail.length + 85);
      const head = Math.floor(position);
      const fraction = position - head;
      const tail = 42;
      for (let k = 0; k < tail; k += 2) {
        const i = head-k;
        if (i < 2 || i+1 >= rail.length) continue;
        const ax = mix(rail[i].x,rail[i+1].x,fraction);
        const ay = mix(rail[i].y,rail[i+1].y,fraction);
        air.globalAlpha = opacity * (1 - k / tail) ** 2;
        air.strokeStyle = "rgb(" + color + ")";
        air.lineWidth = 1.65;
        air.beginPath();
        air.moveTo(ax,ay);
        air.lineTo(mix(rail[i-2].x,rail[i-1].x,fraction),mix(rail[i-2].y,rail[i-1].y,fraction));
        air.stroke();
        if (k === 0 || k === 10) halo(ax, ay, 10, 0.8, color);
      }
    }
    air.globalAlpha = opacity;
    for (const [x, y, phase] of [
      [739, 23, 0],
      [673, 12, 2],
      [809, 145, 4],
      [882, 89, 1],
      [957, 15, 3],
    ]) {
      const intensity = clamp(cos(t * 2.7 + phase)) ** 7;
      halo(x, y, 6, intensity, "255,49,28");
      halo(x, y, 2, intensity, "255,190,158");
    }
    air.restore();
  }
  function forest(t: number, opacity: number) {
    air.save();
    air.globalAlpha = opacity;
    halo(821, 83, 51, 0.24 + 0.09 * sin(t * 1.1), "255,177,91");
    halo(854, 207, 57, 0.22 + 0.1 * sin(t * 1.55), "255,199,134");
    for (const [x, y] of [
      [932, 430],
      [1007, 520],
      [163, 506],
      [473, 381],
      [682, 358],
    ]) {
      halo(x, y, 20, 0.4 + 0.26 * sin(t * 1.9 + x), "255,171,52");
    }
    // Petals gently turn edge-on in the breeze.
    for (let i = 0; i < 30; i++) {
      const p = (t * (0.029 + 0.018 * (i % 3)) + i * 0.38197) % 1;
      const x = 658 + ((i * 137) % 394) - p * 124 + 22 * sin(13 * p + i);
      const y = 22 + ((i * 83) % 112) + p * 311 + 8 * cos(17 * p + i);
      const angle = 2.1 * t + i * 11;
      air.globalAlpha = opacity * 0.95 * sin(Math.PI * p);
      air.save();
      air.translate(x, y);
      air.rotate(angle * 0.6);
      air.scale(0.75 + (i % 4) * 0.21, 0.26 + 0.63 * Math.abs(cos(angle)));
      air.fillStyle = i % 2 ? "#ffd4de" : "#fff2c5";
      air.beginPath();
      air.moveTo(-3, 0);
      air.bezierCurveTo(-1, -3, 3, -2, 3, 0);
      air.quadraticCurveTo(0, 3, -3, 0);
      air.fill();
      air.restore();
    }
    air.restore();
  }
  function sky(t: number, atmosphere: number[], now: number) {
    const glow = 0.11 + 0.064 * sin(t * 0.88);
    const [, , , tech, magic] = atmosphere;
    const ink = clamp(1 - tech - magic);
    if (ink > 0) halo(moon.x, moon.y, 165, glow * ink, "255,227,174");
    if (tech > 0) {
      const scale = cityZoom(now - streetEpoch);
      air.save();
      air.translate(854 * (1 - scale), 344 * (1 - scale));
      air.scale(scale, scale);
      city(now, tech);
      air.restore();
    }
    if (magic > 0) forest(now, magic);
    const tone = [
      (atmosphere[0] - 246) * 0.25,
      (atmosphere[1] - 196) * 0.26,
      (atmosphere[2] - 115) * 0.12,
    ];
    while (gusts.length && now - gusts[0].start >= 5.8) gusts.shift();
    const currents = gustField(now);
    air.globalAlpha = 1 - 0.78 * tech - 0.57 * magic;
    // Fog drifts only a few pixels per second. Reuse each texture across
    // refreshes, but keep the camera and opacity on the display clock.
    const start = performance.now();
    let updated = false;
    for (const layer of mistPaths) {
      if (Math.abs(t-layer.lastUpdate) >= 1/30-.001) {
        drift(layer, t, tone, currents);
        updated = true;
      }
      air.drawImage(layer.ctx.canvas,layer.left,layer.top,layer.width,layer.height);
    }
    const cost = performance.now() - start;
    if (updated) slowMist = cost > textureBudget + 1 ? slowMist + 1 : 0;
    if (mistScale > .28 && (slowMist >= 5 || cost > 45)) {
      mistScale = Math.max(.28,mistScale*Math.sqrt(textureBudget/cost));
      mistPaths = makeMist(mistScale);
      slowMist = 0;
    }
    air.globalAlpha = 1;
    if (ink > 0) birds(t, ink);
  }

  // Shorelines are static. All moving silhouettes are painted above the water.
  const surface = new Path2D(
    "M0 391 L417 367 590 345 908 342 941 374 1040 377 V585 H0Z",
  );
  const riderCenter = { x: 0, y: 0 };
  const drops: TouchEffect[] = [],
    trails: (TouchEffect & { world: number })[] = [];
  function water(t: number) {
    while (drops.length && t - drops[0].start >= 4.6) drops.shift();
    if (!drops.length) return;
    air.save();
    air.clip(surface, "evenodd");
    for (const { x, y, start } of drops) {
      const age = t - start;
      const depth = clamp((y - 342) / 243);
      const aspect = 0.145 + depth * 0.17;
      const size = 82 + 70 * depth;
      air.globalAlpha = 1;
      air.save();
      air.translate(x, y);
      air.rotate(-0.019);
      air.scale(1, aspect);
      halo(
        0,
        0,
        16 + 25 * age,
        0.63 * (1 - ease(clamp(age / 0.67))),
        "255,232,182",
      );
      air.restore();
      for (let i = 0; i < 3; i++) {
        const life = (age - i * 0.38) / 3.8;
        if (life <= 0 || life >= 1) continue;
        const radius = size * life ** 0.76;
        const strength =
          ease(clamp(life * 16)) * (1 - ease(life)) * (1 - i * 0.19);
        const crest = new Path2D();
        for (let n = 0; n <= 108; n++) {
          const a = (TAU * n) / 108,
            dx = radius * cos(a),
            dy = radius * aspect * sin(a);
          const jitter =
            (noise((x + dx) * 0.071, (y + dy) * 0.23 + age * 0.23) - 0.5) * 1.85;
          const py = dy - dx * 0.019 + jitter;
          if (!n) crest.moveTo(x + dx, y + py);
          else crest.lineTo(x + dx, y + py);
        }
        // A dark trough lies just behind each silver-gold ridge. Break the
        // reflected light along the grain instead of outlining a perfect oval.
        air.save();
        air.translate(0, 1.4);
        air.globalAlpha = strength * 0.39;
        air.strokeStyle = "#031633";
        air.lineWidth = 2.3;
        air.stroke(crest);
        air.restore();
        const glint = air.createLinearGradient(x - radius, y, x + radius, y);
        for (let j = 0; j <= 12; j++) {
          const hue = j % 3 === 0 ? "255,218,150" : "214,242,255";
          const alpha = 0.07 + 0.93 * (0.5 + 0.5 * cos(j * 2.23 + age * 2 + i));
          glint.addColorStop(j / 12, "rgba(" + hue + "," + alpha + ")");
        }
        air.strokeStyle = glint;
        air.lineWidth = 4.2;
        air.globalAlpha = strength * 0.18;
        air.stroke(crest);
        air.lineWidth = 1.65 - life * 0.72;
        air.globalAlpha = strength;
        air.stroke(crest);
      }
    }
    air.restore();
  }

  // Follow the road toward the vanishing point. On the next cut, bake the
  // previous zoom into the outgoing plate so the horizon never snaps back.
  let forestEpoch = 0, streetEpoch = 0, enteredAt = 0,
    zoom = 1,
    zoomX = 854,
    departure = 1,
    trailZoom = 1;
  function freezePlate() {
    source.drawImage(
      pigment.canvas,
      (1 - zoom) * W * (zoomX / unitX),
      (1 - zoom) * H * (344 / 585),
      W * zoom,
      H * zoom,
    );
    zoom = 1;
    pigment.canvas.style.transform = "none";
  }
  const trailFocus = 686;
  // Pan the departing forest and its subjects together. The overscan
  // outside the viewport bounds the distance available on a quick cut.
  function panFromTrail(u: number) {
    const spare = Math.max(0, (trailZoom - 1) * (unitX - trailFocus) - 1);
    return -Math.min(spare, Math.max(0, exitOffset.x + 39) * ease(clamp((u-.03)/.91)));
  }
  const shotOffset = {x:0,y:0}, exitOffset = {x:0,y:0};
  function camera(t: number) {
    const age = Math.max(0, t - enteredAt);
    const shore = paddleMotion(Math.max(0,t - lakeEpoch)).distance;
    const travel = 1 - Math.exp(-Math.max(0, age - 1.32) / 6.5);
    // Ease to a medium shot of the feeding. Keep the hooves anchored
    // to the same spot on the painted verge while the lens closes in.
    const close = ease(clamp((age - 1.52) / 2.5));
    const coast = (shore <= 4.8 ? shore : 4.8 + .95 * (1 - Math.exp(-(shore-4.8)/.95))) / 5.75;
    zoom = chosen === 2 ? 1 + .23 * close : chosen === 0 ? 1 + .145 * coast : 1;
    zoomX = chosen === 2 ? trailFocus : chosen === 0 ? 829 : 854;
    pigment.canvas.style.transformOrigin =
      (100 * zoomX) / unitX + "% " + (100 * 344) / unitY + "%";
    pigment.canvas.style.transform = "scale(" + zoom + ")";
    let q, dx = 0, dy = 0;
    if (chosen === 0) {
      q = 1.085 - .10 * coast;
      dx = -39 + 107 * coast;
      dy = 5 - 22 * coast;
    } else if (chosen === 1) {
      q = 1.052 - .208 * travel;
    } else {
      q = .918 * zoom;
      dx = trailFocus + (651 - trailFocus) * zoom - (854 - 180 * q);
      dy = 344 + 91 * zoom - (344 + 111 * q);
    }
    const u = transition ? clamp(transition.time / transition.duration) : 1;
    const follow = ease(clamp((u - .31) / .41));
    // Give the camera a head start while the rider is still in the saddle.
    // Carry the pan through the landing instead of pulling him sideways in air.
    const pan = transition?.leavingTrail && !transition.simple
      ? ease(clamp((u - .03) / .91))
      : ease(clamp((u - .10) / .71));
    shotOffset.x = mix(exitOffset.x, dx, pan);
    shotOffset.y = mix(exitOffset.y, dy, follow);
    return mix(departure, q, follow);
  }
  // Reset the lake's environmental clock under the incoming ink wash.
  let lakeEpoch = 0;
  const drawJourney = createJourney({
    air, sprites, mask, noise, halo, riderCenter, panFromTrail, exitOffset, shotOffset,
  });
  let streetShot: Awaited<ReturnType<typeof createStreet>>;
  const loaded = [false, false, false];
  const outgoingAir = buffer(air.canvas.width, air.canvas.height);
  function scenery(t: number, atmosphere: number[], now: number) {
    air.globalAlpha = 1;
    air.clearRect(0, 0, unitX, unitY);
    air.globalCompositeOperation = "source-over";

    air.save();
    air.translate(zoomX * (1 - zoom), 344 * (1 - zoom));
    air.scale(zoom, zoom);
    sky(t, atmosphere, now);
    const tech = atmosphere[3],
      magic = atmosphere[4];
    halo(
      house.x,
      house.y,
      41,
      (0.22 + 0.12 * sin(1.48 * t)) * clamp(1 - tech - magic),
      "255,166,48",
    );
    if (chosen === 0) {
      air.globalAlpha = clamp(1 - tech - magic);
      reflections(t);
      air.globalAlpha = 1;
    }
    air.restore();
    const tone = atmosphere.slice(0, 3).map(Math.round).join(",");
    for (const m of motes) {
      air.globalAlpha = 1;
      const phase = t * m.v + m.t;
      const glow = clamp(0.45 + 0.56 * sin(phase * 2.24)) ** 2;
      if (glow < 0.03) continue;
      const x = m.x + 23 * sin(phase) + 9 * cos(m.t + phase * 1.3);
      const y =
        m.y +
        (13 + 8 * atmosphere[3]) * cos(phase * 0.92) +
        4 * sin(phase * 1.41);
      const distance = Math.hypot(x - moon.x, y - moon.y);
      const falloff = ease(clamp((distance - 88) / 26));
      if (!falloff) continue;
      air.globalAlpha = falloff * (1 - tech);
      halo(
        x,
        y,
        (6.5 + 4 * atmosphere[3]) * m.r,
        (0.37 + 0.14 * atmosphere[3]) * glow,
        tone,
      );
      air.fillStyle = "rgba(" + tone + "," + 0.98 * glow + ")";
      air.beginPath();
      air.ellipse(x, y, m.r * 1.18, m.r * 0.67, -0.5, 0, TAU);
      air.fill();
    }
    air.globalAlpha = 1;
  }

  function animate(t: number, atmosphere: number[]) {
    const progress = camera(t);
    const tech = atmosphere[3],
      magic = atmosphere[4],
      lakeTime = t - lakeEpoch;
    const priorEpoch = transition?.priorEpoch;
    const oldWeight = transition && priorEpoch !== undefined
      ? ease(clamp((0.78 - transition.time / transition.duration) / 0.48))
      : 0;
    if (oldWeight > 0 && priorEpoch !== undefined) {
      scenery(t - priorEpoch, atmosphere, t);
      if (oldWeight < 1) {
        outgoingAir.globalCompositeOperation = "copy";
        outgoingAir.drawImage(air.canvas, 0, 0);
      }
    }
    if (oldWeight < 1) scenery(lakeTime, atmosphere, t);
    if (oldWeight > 0 && oldWeight < 1) {
      air.save();
      air.globalCompositeOperation = "destination-out";
      air.globalAlpha = oldWeight;
      air.fillStyle = "#000";
      air.fillRect(0, 0, unitX, unitY);
      air.globalCompositeOperation = "lighter";
      air.drawImage(outgoingAir.canvas, 0, 0, unitX, unitY);
      air.restore();
    }
    if (chosen === 0) {
      air.save();
      air.translate(zoomX * (1 - zoom), 344 * (1 - zoom));
      air.scale(zoom, zoom);
      water(t);
      air.restore();
    }
    while (trails.length && t - trails[0].start > 1.45) trails.shift();
    for (const e of trails)
      if (e.world === chosen) {
        const age = (t - e.start) / 1.45;
        for (let i = 0; i < 18; i++) {
          const u = i * 0.618 * TAU;
          const k = 1 - (1 - age) ** 3;
          const px = e.x + cos(u) * k * 56 - age * 28,
            py =
              e.y -
              (34 + 19 * sin(u)) * k +
              age * age * (e.world === 1 ? 43 : 11);
          halo(
            px,
            py,
            3 + (i % 4),
            (1 - age) ** 1.5,
            e.world === 1 ? "100,239,255" : "255,206,99",
          );
        }
      }
    air.save();
    air.translate(shotOffset.x,shotOffset.y);
    air.translate(854, 344);
    air.scale(progress, progress);
    air.translate(-854, -344);
    drawJourney(t, tech, magic, lakeTime, progress, {
      chosen, forestEpoch, streetAge: t - streetEpoch, transition, departure, ripples: drops,
    });
    air.restore();
  }

  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  let touring = !reduced.matches, legTime = 2400;
  function syncAddress(id?: string) {
    if (location.protocol === "file:" || window.top !== window) return;
    const url = sceneLink(location.href, id);
    if (url !== location.href) history.replaceState(null, "", url);
  }
  function setTour(on: boolean) {
    touring = on;
    legTime = 0;
    publish();
  }
  function toggleTour() {
    syncAddress(touring ? worlds[queued?.index ?? chosen].id : undefined);
    setTour(!touring);
    if (touring && !running) setRunning(true);
  }
  let running = !reduced.matches,
    visible = true,
    ready = false,
    raf = 0,
    frameTime: number | null = null,
    elapsed = 0;

  let queued: { index: number; x: number; y: number } | null = null;
  let presented = 0, copyVisible = true, hintVisible = true;
  let chosen = 0,
    transition: Transition | null = null,
    atmosphere = worlds[0].dust.slice();
  function publish() {
    onChange({
      loading: !loaded[queued?.index ?? chosen],
      chosen: queued?.index ?? chosen,
      presented, running, touring,
      copyVisible: copyVisible || !running,
      hintVisible,
    });
  }
  function choose(index: number, x = 0.66, y = 0.66, automatic = false) {
    if (!automatic) {
      syncAddress(worlds[index].id);
      touring = false;
      legTime = 0;
    }
    if (!loaded[index]) {
      queued = { index, x, y };
      publish();
      return;
    }
    // An airborne traveller must reach the current landing before taking
    // off again. Keep only the last destination, even for key repeats.
    const simple = reduced.matches || !running;
    queued = null;
    const settleFrozenCut = simple && transition && !transition.simple;
    if (index === chosen && !settleFrozenCut) {
      publish();
      return;
    }
    if (transition && !simple) {
      queued = { index, x, y };
      publish();
      return;
    }

    if (!transition?.simple) departure = camera(elapsed);
    Object.assign(exitOffset, shotOffset);
    if (chosen === 2) trailZoom = zoom;
    const leavingTrail = chosen === 2 && index === 0 && !transition;
    const sourceIndex = chosen;
    if (index === 1) streetEpoch = elapsed;
    enteredAt = elapsed;
    // A new visit starts a single feeding. A paused or reduced-motion
    // entrance starts with the deer settled and the hand in the pocket.
    if (index === 2) {
      forestEpoch = elapsed - (simple ? feedingStart : 0);
    }
    chosen = index;
    // Capture the current lens before changing the destination.
    freezePlate();
    if (index !== 0) drops.length = 0;
    hintVisible = false;
    if (simple) {
      // Bake both complete poses. Nothing in the picture travels during
      // the dissolve, including the camera, wet street and character.
      source.drawImage(air.canvas, 0, 0, W, H);
      transition = null;
      if (index === 0) lakeEpoch = elapsed;
      presented = index;
      copyVisible = true;
      atmosphere = worlds[index].dust.slice();
      for (const layer of mistPaths) layer.lastUpdate = -Infinity;
      paintDestination();
      target.drawImage(pigment.canvas,0,0);
      target.drawImage(air.canvas,0,0,W,H);
      air.clearRect(0,0,unitX,unitY);
      pigment.drawImage(source.canvas,0,0);
    } else {
      target.drawImage(images[index], 0, 0, W, H);
      wetPaper(x, y, sourceIndex === 1 && index === 2);
    }
    transition = {
      time: 0,
      sourceIndex,
      leavingTrail,
      duration: simple ? 220 : 2400,
      simple,
    };
    if (index === 0 && !simple) {
      transition.priorEpoch = lakeEpoch;
      lakeEpoch = elapsed + (2400 - (automatic ? legTime : 0)) / 1000;
    }
    publish();
    schedule();
  }
  function paintDestination() {
    if (chosen === 1) streetShot(pigment, elapsed - streetEpoch, camera(elapsed));
    else pigment.drawImage(images[chosen],0,0,W,H);
    animate(elapsed, atmosphere);
  }
  function touchPainting(x: number, y: number) {
    if (Math.abs(x - riderCenter.x) < 29 && Math.abs(y - riderCenter.y) < 48) {
      choose(((queued?.index ?? chosen) + 1) % worlds.length, x / unitX, y / unitY);
      return;
    }
    const screenX = x, screenY = y;
    x = zoomX + (x - zoomX) / zoom;
    y = 344 + (y - 344) / zoom;
    const onLake =
      chosen === 0 &&
      air.isPointInPath(
        surface,
        (x * air.canvas.width) / unitX,
        (y * air.canvas.height) / unitY,
        "evenodd",
      );
    if (chosen !== 0 && y > 347) {
      if (running && presented === chosen && !transition?.simple) {
        if (trails.length >= 5) trails.shift();
        trails.push({ x: screenX, y: screenY, start: elapsed, world: chosen });
      }
      return;
    }
    const effect = onLake ? drops : inMist(x, y) ? gusts : null;
    if (!effect) {
      choose(((queued?.index ?? chosen) + 1) % worlds.length, screenX / unitX, screenY / unitY);
      return;
    }
    if (!running || presented !== chosen || transition?.simple) return;
    if (effect.length >= (onLake ? 8 : 4)) effect.shift();
    effect.push({ x, y, start: elapsed });
  }
  function tap(e: Pick<MouseEvent, "detail" | "clientX" | "clientY">) {
    if (!ready) return;
    if (!e.detail) return choose(((queued?.index ?? chosen) + 1) % worlds.length);
    const bounds = paper.getBoundingClientRect();
    touchPainting(
      clamp((e.clientX - bounds.x) / bounds.width) * unitX,
      clamp((e.clientY - bounds.y) / bounds.height) * unitY,
    );
  }

  function schedule() {
    const active = ready && visible && !document.hidden && (running || transition?.simple);
    if (active && !raf) raf = requestAnimationFrame(frame);
    if (!active) {
      cancelAnimationFrame(raf);
      raf = 0;
      frameTime = null;
    }
  }
  function frame(now: number) {
    raf = 0;
    const dt = frameTime === null ? 0 : Math.min(85, now - frameTime);
    // Use the display clock directly. A fixed 15 ms gate discarded two
    // frames out of three at 144 Hz and every second frame at 90 Hz.
    frameTime = now;
    if (transition?.simple) {
      transition.time += dt;
      if (transition.time < transition.duration) {
        paintWash(transition.time / transition.duration, true);
      } else {
        transition = null;
        paintDestination();
        finishCut();
      }
      schedule();
      return;
    }
    if (running) {
      elapsed += dt / 1000;
      if (touring && !queued && loaded[(chosen + 1) % worlds.length]) {
        legTime += dt;
        if (legTime >= 7200) {
          legTime -= 7200;
          choose((chosen + 1) % 3, 0.655, 0.694, true);
        }
      }
    }
    if (transition) {
      transition.time += dt;
      const t = clamp(transition.time / transition.duration);
      if (t >= .32 && t < .50 && copyVisible) {
        copyVisible = false;
        publish();
      }
      if (t >= .50 && (presented !== chosen || !copyVisible)) {
        presented = chosen;
        copyVisible = true;
        publish();
      }
      if (transition.leavingTrail && t < .66) {
        source.drawImage(images[2],
          ((1 - trailZoom) * trailFocus + panFromTrail(t)) * W / unitX,
          (1 - trailZoom) * 344 * H / unitY,
          W * trailZoom, H * trailZoom);
      }
      if (transition.sourceIndex === 1 && t < 0.87)
        streetShot(source, elapsed - streetEpoch, departure);
      if (chosen === 1 && t > 0.4)
        streetShot(target, elapsed - streetEpoch, camera(elapsed));
      // Start the forest wash on takeoff, before the stag fades in.
      const washProgress = transition.leavingTrail
        ? (t - .389) / .248
        : chosen === 2 && transition.sourceIndex === 1
          ? (t - .305) / .52
          : (t - .406) / .46;
      paintWash(clamp(washProgress), false);
      atmosphere = worlds[transition.sourceIndex].dust.map((a, i) =>
        mix(a, worlds[chosen].dust[i], ease(t)),
      );
      if (t === 1) transition = null;
    }
    else if (chosen === 1) streetShot(pigment, elapsed - streetEpoch, camera(elapsed));
    animate(elapsed, atmosphere);
    if (!transition) finishCut();
    schedule();
  }
  function finishCut() {
    if (queued && loaded[queued.index]) {
      const {index,x,y} = queued;
      choose(index, x, y, touring);
      return;
    }
    const age = elapsed - enteredAt;
    const show = running && age < 5.25;
    if (show !== hintVisible) {
      hintVisible = show;
      publish();
    }
  }
  function setRunning(enabled: boolean) {
    running = enabled;
    // Leave the canvas, transition time and pose untouched during pause.
    frameTime = null;
    publish();
    schedule();
  }

  const events = new AbortController();
  const { signal } = events;
  reduced.addEventListener("change", () => {
    if (reduced.matches) {
      setTour(false);
      if (transition && !transition.simple) choose(queued?.index ?? chosen);
    }
    setRunning(!reduced.matches);
  }, { signal });
  document.addEventListener("visibilitychange", schedule, { signal });
  const observer = new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    schedule();
  });
  observer.observe(paper);
  publish();

  const requested = new URLSearchParams(location.search).get("scene");
  const initial = worlds.findIndex((world) => world.id === requested);
  if (initial >= 0) choose(initial);
  async function start() {
    // Start the lake independently of the road and forest. A selection
    // made while their artwork loads is applied as soon as it is ready.
    await load([images[0], sprites.canoe, sprites.crew, sprites.traveler]);
    pigment.drawImage(images[0], 0, 0, W, H);
    sampleRiver();
    await yieldToBrowser(signal);
    bakeVapor();
    await yieldToBrowser(signal);
    mistPaths = makeMist(mistScale);
    await yieldToBrowser(signal);
    updateReflections(0);
    waterAt = 0;
    // Warm the fog layers separately. The first paint reuses these textures.
    for (const layer of mistPaths) {
      await yieldToBrowser(signal);
      drift(layer, 0, [0, 0, 0], []);
    }
    await yieldToBrowser(signal);
    animate(0, atmosphere);
    pigment.canvas.hidden = false;
    ready = true;
    markLoaded(0);
    schedule();

    await Promise.all([
      load([images[1]]).then(async () => {
        streetShot = await createStreet(images[1], W, H, noise, signal);
        markLoaded(1);
      }),
      load([images[2], sprites.stag, sprites.broadside]).then(() => markLoaded(2)),
    ]);
  }
  async function load(assets: HTMLImageElement[]) {
    await Promise.all(assets.map(im => {
      im.loading = "eager";
      return im.decode();
    }));
    signal.throwIfAborted();
  }
  function markLoaded(index: number) {
    loaded[index] = true;
    if (queued?.index === index) choose(index, queued.x, queued.y, touring);
    else if (!queued && chosen === index) publish();
  }
  start().catch(error => {
    if (!signal.aborted) console.error("Could not start the painting", error);
  });

  return {
    choose, tap, toggleTour,
    toggleMotion: () => setRunning(!running),
    dispose() {
      ready = false;
      events.abort();
      observer.disconnect();
      cancelAnimationFrame(raf);
    },
  };
}
