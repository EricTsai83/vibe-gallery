import { buffer, clamp, cos, ease, mix, runCycles, sin, strideLength, TAU, unitX, unitY, yieldToBrowser } from "./drawing";

// A perspective ground plane below the far skyline and the nearby lamp
// posts. All measurements are in the same world units as the runner.
const roadOrigin = { x: 854, y: 344 };
const roadNear = -145, roadPeriod = 400;
const west = -4.14, east = 1.07;
const blockLength = 840;
const approach = strideLength * runCycles(1.05);

export function cityZoom(age: number) {
  // Rail lights and the skyline follow the same distance as the street.
  // Compress long visits so the towers keep advancing without filling the shot.
  const distance = Math.max(0, strideLength * runCycles(age) - approach);
  return 1 + .86 * distance / (6600 + distance);
}

// Build the cornice in the same unrolled space as the windows so that the
// joints and reflections move with the building, including at the repeat.
function cornice(layer: CanvasRenderingContext2D) {
  const { width, height } = layer.canvas;
  layer.save();
  const metal = layer.createLinearGradient(0, 0, 0, height);
  metal.addColorStop(0, "#07131f");
  metal.addColorStop(.012, "#193445");
  metal.addColorStop(.018, "#396173");
  metal.addColorStop(.029, "#122d3e");
  metal.addColorStop(.044, "#071624");
  metal.addColorStop(.049, "#030d16");
  metal.addColorStop(.053, "#193244");
  metal.addColorStop(.073, "#0b202e");
  metal.addColorStop(.113, "#071824");
  metal.addColorStop(.19, "#07182400");
  layer.fillStyle = metal;
  layer.fillRect(0, 0, width, height);
  for (let i = 0; i < width; i += 128) {
    layer.fillStyle = "#03111abb";
    layer.fillRect(i, 6, 4, 43);
    layer.fillStyle = "#46829a77";
    layer.fillRect(i + 4, 6, 2, 43);
  }
  const light = layer.createLinearGradient(0, 0, width, 0);
  light.addColorStop(0, "#45a7c3");
  light.addColorStop(.24, "#28677d");
  light.addColorStop(.62, "#96faff");
  light.addColorStop(.78, "#6edbf9");
  light.addColorStop(1, "#45a7c3");
  layer.fillStyle = light;
  layer.shadowColor = "#04cfff";
  layer.shadowBlur = 13;
  layer.fillRect(0, 13, width, 4);
  layer.restore();
}

// Unroll one block of the painting onto each side of the street. A square
// root falloff keeps the trees and signs from stretching like flat walls.
function shopfronts(image: HTMLCanvasElement, side: -1 | 1, W: number, H: number) {
  const { x, y } = roadOrigin;
  // Horizontal distances from the vanishing point to the block ends,
  // and the slopes of the roof and pavement edges in the painting.
  const near = side < 0 ? 464 : 185;
  const far = side < 0 ? 185 : 82;
  const roof = side < 0 ? .88 : 1.63;
  const ground = side < 0 ? .26 : .96;
  const origin = 1 / Math.sqrt(near);
  const span = 1 / Math.sqrt(far) - origin;
  const width = side < 0 ? 1024 : 512;
  const height = 880;
  const layer = buffer(width, height);
  const k = image.width / unitX;
  const overlap = .10;
  for (let col = 0; col < width; col++) {
    const phase = (col + .5) / width;
    // Blend the end of the previous block under the first shop.
    for (let i = phase < overlap ? 1 : 0; i >= 0; i--) {
      const r = 1 / (origin + (phase + i) * span) ** 2;
      const w = 2 * span * r * Math.sqrt(r) * k / width;
      const h = height / ((roof + ground) * r);
      layer.globalAlpha = i ? 1 : ease(clamp(phase / overlap));
      layer.drawImage(image, (x + side * r) * k - w / 2, 0, w, image.height,
        col, (roof * r - y) * h, 1, unitY * h);
    }
  }
  layer.globalAlpha = 1;
  if (side < 0) cornice(layer);
  const fade = layer.createLinearGradient(0, 0, 0, height * (side < 0 ? .009 : .11));
  fade.addColorStop(0, "transparent");
  fade.addColorStop(1, "black");
  layer.globalCompositeOperation = "destination-in";
  layer.fillStyle = fade;
  layer.fillRect(0, 0, width, height);

  // Prefilter distant blocks before projecting them to single-pixel columns.
  const distant = buffer(width / 4, height / 4);
  distant.imageSmoothingQuality = "high";
  distant.drawImage(layer.canvas, 0, 0, width / 4, height / 4);

  // Tint only the shops. The skyline and the suspended rails already
  // have their own atmospheric perspective in the original painting.
  distant.globalCompositeOperation = "source-atop";
  distant.fillStyle = "#37688066";
  distant.fillRect(0, 0, width / 4, height / 4);

  const kx = W / unitX, ky = H / unitY;
  // Beyond the last full block, keep the width of a tree proportional to
  // its height. Match the depth and its slope at the change of projection.
  const logScale = 1 / (2 * span * Math.sqrt(far));
  const fadeStart = .12;
  const start = Math.round((x + side * far * fadeStart) * kx);
  const end = side < 0 ? Math.floor(240 * kx) : W;
  // Cache the projection and blend weights. Only columns in the transition
  // between near and distant shops need both texture samples.
  const columns = [];
  for (let col = start; col !== end; col += side) {
    const r = side * ((col + .5) / kx - x);
    const projection = {
      col,
      depth: r < far ? 1 + logScale * Math.log(far / r) : (1 / Math.sqrt(r) - origin) / span,
      top: (y - roof * r) * ky,
      height: (roof + ground) * r * ky,
    };
    const detail = ease(clamp((r / far - .55) / .74));
    if (detail < 1) {
      const opacity = ease(clamp((r / far - fadeStart) / .21));
      columns.push({ ...projection, shops: distant.canvas, opacity });
    }
    if (detail > 0) columns.push({ ...projection, shops: layer.canvas, opacity: detail });
  }
  return columns;
}

export async function createStreet(image: HTMLImageElement, W: number, H: number, noise: (x: number, y: number) => number, signal: AbortSignal) {
  const pavement = buffer(1320, 1024);
  async function buildRoad() {
    // Tile the *material* in world space. The light falloff crosses the
    // boundary continuously and the grout sits on the same opaque surface.
    const { width, height } = pavement.canvas;
    const pixels = pavement.createImageData(width, height);
    const data = pixels.data;
    const wrap = (x: number, m: number) => (x % m + m) % m;
    const lights = [
      // lateral position, reflection width, hue
      [-417, 20, 133, 71, 26],
      [-350, 33, 75, 35, 9],
      [-302, 17, 10, 57, 73],
      [-236, 26, 31, 17, 7],
      [-89, 35, 4, 23, 32],
      [-22, 15, 15, 62, 73],
      [60, 24, 65, 35, 15],
      [101, 12, 6, 52, 68],
    ];
    // Precompute light reflected in the wet stone across the width.
    const bands = Array.from({length: 600}, (_, i) => {
      const rgb = [0,0,0];
      for (const [centre, spread, ...color] of lights) {
        const falloff = Math.exp(-(((i - 465 - centre) / spread) ** 2));
        color.forEach((c,k) => rgb[k] += c * falloff);
      }
      return rgb;
    });
    // Each course alternates between two sets of paving joints.
    const columns = Array.from({ length: width }, (_, col) => 111 * mix(west, east, col / width));
    const joints = [0, 35].map(offset => columns.map(x => wrap(x + offset, 70)));
    const shade = new Float64Array(width);
    let course = -1;
    let slice = performance.now();
    for (let row = 0, k = 0; row < height; row++) {
      if (performance.now() - slice > 5) {
        await yieldToBrowser(signal);
        slice = performance.now();
      }
      const z = roadPeriod * row / height;
      const seam = z % 40;
      const iz = Math.floor(z / 40);
      const across = joints[iz % 2];
      if (course !== iz) {
        course = iz;
        for (let col = 0; col < width; col++)
          shade[col] = noise(Math.floor((columns[col] + (iz % 2) * 35) / 70), iz);
      }
      const wet = 0.65 + 0.22 * cos(z * TAU / roadPeriod * 3) + 0.13 * sin(z * TAU / roadPeriod);
      for (let col = 0; col < width; col++) {
        const x = columns[col];
        const grain = noise(col, row);
        const grit = noise(col * .16, row * .29);
        const glint = noise(col * .028, row * .125);
        const sample = Math.round(465 + x + (glint - 0.5) * 12);
        const [r,g,b] = bands[Math.max(0, Math.min(bands.length - 1, sample))];
        const s = (grain + grit + glint - 1.5);
        const joint = Math.min(seam, across[col]);
        const light = wet * (0.88 + s * .54 + shade[col] * 0.22);
        const mortar = joint < 0.74 ? 0.52 : joint < 1.3 ? 1.16 : 1;
        const stone = 11 + shade[col] * 8 + s * 7;
        data[k++] = (stone + light*r) * mortar;
        data[k++] = (stone + 19 + light*g) * mortar;
        data[k++] = (stone + 29 + light*b) * mortar;
        data[k++] = 255;
      }
    }
    pavement.putImageData(pixels, 0, 0);
  }
  await buildRoad();
  // Sample the decoded painting from a single canvas. Drawing narrow
  // crops from the WebP directly can decode it again for every column.
  await yieldToBrowser(signal);
  const plate = buffer(image.naturalWidth, image.naturalHeight);
  plate.drawImage(image, 0, 0);
  const left = shopfronts(plate.canvas, -1, W, H);
  await yieldToBrowser(signal);
  const walls = [left, shopfronts(plate.canvas, 1, W, H)];
  return function streetShot(ctx: CanvasRenderingContext2D, age: number, scale: number) {
    const {x, y} = roadOrigin;
    const zoom = cityZoom(age);
    const travel = strideLength * runCycles(age);
    ctx.save();
    ctx.setTransform(W / unitX, 0, 0, H / unitY, 0, 0);
    ctx.drawImage(image, x * (1 - zoom), y * (1 - zoom), unitX * zoom, unitY * zoom);
    ctx.restore();

    // The same distance moves every block. Distant shop windows drift
    // slowly against the skyline while the nearest ones pass the camera.
    const kx = W / unitX, ky = H / unitY;
    const offset = (travel - approach) / blockLength;
    ctx.save();
    for (const columns of walls) {
      for (const { col, depth, top, height, shops, opacity } of columns) {
        const u = depth + offset;
        const sx = (u - Math.floor(u)) * (shops.width - 1);
        ctx.globalAlpha = opacity;
        ctx.drawImage(shops, sx, 0, 1, shops.height, col, top, 1, height);
      }
    }
    ctx.restore();

    // Inverse perspective, one scan line per output pixel. The moving stone
    // is opaque from curb to curb. At the skyline use atmospheric haze.
    ctx.save();
    for (let row = Math.floor((y + 13) * ky); row < H; row++) {
      const d = (row + 0.5) / ky - y;
      const z = (111 * scale / d - 1) / 0.00265;
      const u = (z + travel - roadNear) / roadPeriod;
      const textureY = (u - Math.floor(u)) * 1023;
      const left = Math.floor((x + west * d) * kx);
      const width = Math.ceil((east - west) * d * kx) + 1;
      ctx.globalAlpha = ease(clamp((d - 13) / 19));
      ctx.drawImage(pavement.canvas, 0, textureY, 1320, 1, left, row, width, 1);
    }
    ctx.restore();

    // Lane-side running lights and their reflections travel at the same
    // depth as the pavement. The camera passes each post on its way forward.
    ctx.save();
    ctx.scale(kx, ky);
    // Keep the dark margin of the original illustration under the prose.
    const shade = ctx.createLinearGradient(0, 0, 574, 0);
    shade.addColorStop(0, "#02121eff");
    shade.addColorStop(.39, "#02121efa");
    shade.addColorStop(.62, "#02121ee0");
    shade.addColorStop(.85, "#02121e54");
    shade.addColorStop(1, "#02121e00");
    ctx.fillStyle = shade;
    ctx.fillRect(0, 0, 574, unitY);

    // Flush kerbs run all the way into the haze. Foreground posts pass
    // across the shopfronts, well in front of the overhead rail.
    for (const side of [-1,1]) {
      const edge = side < 0 ? west : east;
      const rim = ctx.createLinearGradient(0,y,0,585);
      rim.addColorStop(0, 'transparent');
      rim.addColorStop(.23, side < 0 ? '#ffd49d' : '#78cbdc');
      rim.addColorStop(1, side < 0 ? '#c46835' : '#85b2c1');
      ctx.beginPath();
      ctx.moveTo(x + edge*14, y+14);
      ctx.lineTo(x + edge*250, y+250);
      const border = ctx.createLinearGradient(0,y,0,y+104);
      border.addColorStop(0,'transparent');
      border.addColorStop(1,'#0c1720b0');
      ctx.strokeStyle=border;
      ctx.lineWidth=2.4;
      ctx.stroke();
      ctx.lineWidth=1.2;
      ctx.strokeStyle=rim;
      ctx.stroke();
    }
    // Soften the last row of shops and the subpixel grout lines together.
    const radius = 112;
    const haze = ctx.createRadialGradient(x, y+5, 0, x, y+5, radius);
    haze.addColorStop(0, 'rgba(145,228,255,.55)');
    haze.addColorStop(1, 'rgba(71,182,244,0)');
    ctx.fillStyle = haze;
    ctx.fillRect(x - radius, y + 5 - radius, 2 * radius, 2 * radius);
    // Low curb reflectors rush past much faster than the distant
    // windows. Keep their glints and reflected streaks in perspective.
    for (const side of [-1,1]) {
      const edge = side < 0 ? west : east;
      ctx.fillStyle = side < 0 ? "#ffcc88" : "#99f5ff";
      for (let n=0;n<32;n++) {
        const z = n*62 - travel%62 - 186;
        const q = scale / (1+.00265*z);
        const gx = x + (edge*111-side*10)*q;
        const gy = y + 111*q;
        if (gx < 0 || gx > unitX || gy > unitY) continue;
        ctx.globalAlpha = .84*ease(clamp((q-.25)/.34));
        ctx.beginPath();
        ctx.ellipse(gx,gy,6*q,1.08*q,Math.atan(1/edge),0,TAU);
        ctx.fill();
        ctx.globalAlpha *= .22;
        ctx.fillRect(gx-q,gy+2*q,2*q,q*10);
      }
    }
    ctx.globalAlpha = 1;
    const pitch = 238;
    const first = Math.floor((travel - 225) / pitch);
    for (let n = first + 12; n >= first; n--) {
      const z = n * pitch - travel;
      const q = scale / (1 + 0.00265 * z);
      const gy = y + 111 * q;
      for (const side of [-1, 1]) {
        const edge = side < 0 ? west : east;
        const gx = x + (edge * 111 - side * 4) * q;
        if (gx < 310 || gx > 1090 || gy > 646) continue;
        const rgb = side < 0 ? '255,169,87' : '103,229,255';
        ctx.save();
        ctx.translate(gx, gy);
        ctx.scale(q, q);
        ctx.globalAlpha = ease(clamp((q - 0.116) / 0.21)) * ease(clamp((gx - 310) / 145)) * ease(clamp((1090-gx)/38));
        if (n % 3 === 0) {
          const post = ctx.createLinearGradient(-2.4,0,2.4,0);
          post.addColorStop(0, '#112c3d');
          post.addColorStop(.6, '#091722');
          post.addColorStop(1, 'rgba('+rgb+',.9)');
          ctx.fillStyle = post;
          ctx.fillRect(-2.4,-205,4.8,206);
          ctx.fillRect(-4,-23,8,24);
          const lamp = ctx.createRadialGradient(0,-202,1,0,-202,38);
          lamp.addColorStop(0,'rgba('+rgb+',.63)');
          lamp.addColorStop(1,'rgba('+rgb+',0)');
          ctx.fillStyle=lamp;
          ctx.fillRect(-38,-240,76,76);
          ctx.fillStyle='#0a1d28';
          ctx.beginPath();
          ctx.ellipse(0,-206,19,4,0,0,TAU);
          ctx.fill();
          ctx.fillStyle='rgb('+rgb+')';
          ctx.fillRect(-19,-205,38,2.8);
          ctx.fillStyle='#fff5df';
          ctx.fillRect(-16,-204,32,1.6);
          ctx.restore();
          continue;
        }
        const light = ctx.createRadialGradient(0, -28, 0, 0, -28, 14);
        light.addColorStop(0, 'rgba('+rgb+',.65)');
        light.addColorStop(1, 'rgba('+rgb+',0)');
        ctx.fillStyle = light;
        ctx.fillRect(-14, -42, 28, 28);
        ctx.fillStyle = '#101b24';
        ctx.fillRect(-2.1,-31,4.2,31);
        ctx.fillStyle = 'rgb('+rgb+')';
        ctx.fillRect(-1.9,-29,3.8,4.2);
        ctx.fillStyle = 'rgba('+rgb+',.36)';
        ctx.fillRect(-0.65,-23,1.3,20);
        ctx.scale(1, 0.32);
        ctx.fillStyle = light;
        ctx.translate(0,38);
        ctx.fillRect(-14,-42,28,28);
        ctx.restore();
      }
    }
    ctx.restore();
  };
}
