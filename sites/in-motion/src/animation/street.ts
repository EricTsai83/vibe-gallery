import { buffer, clamp, cos, ease, mix, runCycles, sin, strideLength, TAU, unitX, unitY } from "./drawing";

// A perspective ground plane below the far skyline and the nearby lamp
// posts. All measurements are in the same world units as the runner.
const roadOrigin = { x: 854, y: 344 };
const roadNear = -145, roadPeriod = 400;
const west = -4.14, east = 1.07;
const blockLength = 1640;
const approach = strideLength * runCycles(1.05);

export function cityZoom(age: number) {
  const s = Math.max(0, age - 1.05);
  return 1 + 0.067 * (s <= 6.6 ? s : 6.6 + 1.25 * (1 - Math.exp(-(s - 6.6) / 1.25)));
}

// Extract the two rows of shops along the painted eaves. Each successive
// block meets the previous one on the same rays from the vanishing point.
function shopfronts(image: HTMLImageElement) {
  const { x, y } = roadOrigin;
  const layer = buffer(image.naturalWidth, image.naturalHeight);
  layer.scale(layer.canvas.width / unitX, layer.canvas.height / unitY);
  layer.drawImage(image, 0, 0, unitX, unitY);
  layer.globalCompositeOperation = "destination-in";
  const edges = layer.createLinearGradient(0, 0, unitX, 0);
  for (const [at, alpha] of [
    [427, 0], [446, 1], [697, 1], [715, 0],
    [912, 0], [926, 1], [1032, 1], [1040, 0],
  ]) {
    edges.addColorStop(at / unitX, "rgba(0,0,0," + alpha + ")");
  }
  layer.fillStyle = edges;
  layer.fillRect(0, 0, unitX, unitY);
  // Feather the roofline into the more slowly moving towers and sky.
  for (const side of [-1, 1]) {
    const slope = side < 0 ? -.78 : 1.84;
    const roof = layer.createLinearGradient(x, y - 22, x + slope * 20, y - 2);
    roof.addColorStop(0, "transparent");
    roof.addColorStop(1, "black");
    layer.save();
    layer.fillStyle = roof;
    layer.beginPath();
    layer.rect(x, 0, side * unitX, unitY);
    layer.clip();
    layer.fillRect(0, 0, unitX, unitY);
    layer.restore();
  }
  return layer.canvas;
}

export function createStreet(image: HTMLImageElement, W: number, H: number, noise: (x: number, y: number) => number) {
  const pavement = buffer(1320, 1024);
  function buildRoad() {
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
    for (let row = 0, k = 0; row < height; row++) {
      const z = roadPeriod * row / height;
      const seam = z % 40;
      const iz = Math.floor(z / 40);
      const wet = 0.65 + 0.22 * cos(z * TAU / roadPeriod * 3) + 0.13 * sin(z * TAU / roadPeriod);
      for (let col = 0; col < width; col++) {
        const x = 111 * mix(west, east, col/width);
        const tile = x + (iz % 2) * 35;
        const across = wrap(tile, 70);
        const shade = noise(Math.floor(tile/70), iz);
        const grain = noise(col, row);
        const grit = noise(col * .16, row * .29);
        const glint = noise(col * .028, row * .125);
        const sample = Math.round(465 + x + (glint - 0.5) * 12);
        const [r,g,b] = bands[Math.max(0, Math.min(bands.length - 1, sample))];
        const s = (grain + grit + glint - 1.5);
        const joint = Math.min(seam, across);
        const light = wet * (0.88 + s * .54 + shade * 0.22);
        const mortar = joint < 0.74 ? 0.52 : joint < 1.3 ? 1.16 : 1;
        const stone = 11 + shade * 8 + s * 7;
        data[k++] = (stone + light*r) * mortar;
        data[k++] = (stone + 19 + light*g) * mortar;
        data[k++] = (stone + 29 + light*b) * mortar;
        data[k++] = 255;
      }
    }
    pavement.putImageData(pixels, 0, 0);
  }
  buildRoad();
  const shops = shopfronts(image);
  return function streetShot(ctx: CanvasRenderingContext2D, age: number, scale: number) {
    const {x, y} = roadOrigin;
    const zoom = cityZoom(age);
    const travel = strideLength * runCycles(age);
    ctx.save();
    ctx.setTransform(W / unitX, 0, 0, H / unitY, 0, 0);
    ctx.drawImage(image, x * (1 - zoom), y * (1 - zoom), unitX * zoom, unitY * zoom);
    // Slide the near façades outwards continuously even when a manual
    // visit outlasts the skyline push. Wrap only outside the visible area.
    const blocks = (travel - approach) / blockLength;
    const phase = blocks - Math.floor(blocks);
    ctx.translate(x, y);
    // Draw from near to far to cover the join with the next tree.
    // The entering and exiting blocks have zero opacity at the wrap.
    for (let i = 1; i >= -2; i--) {
      const size = 2.3 ** (phase + i);
      if (size >= 4 || size <= .24) continue;
      ctx.globalAlpha = ease(clamp((size - .24) / .21)) * ease(clamp((4 - size) / 1.25));
      ctx.drawImage(shops, -x * size, -y * size, unitX * size, unitY * size);
    }
    ctx.restore();

    // Inverse perspective, one scan line per output pixel. The moving stone
    // is opaque from curb to curb. At the skyline use atmospheric haze.
    const kx = W / unitX, ky = H / unitY;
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
    // Haze at the end of the avenue softens the subpixel grout lines.
    const haze = ctx.createRadialGradient(x, y+5, 0, x, y+5, 79);
    haze.addColorStop(0, 'rgba(145,228,255,.45)');
    haze.addColorStop(1, 'rgba(71,182,244,0)');
    ctx.fillStyle = haze;
    ctx.fillRect(x-79, y-74, 158, 158);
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
