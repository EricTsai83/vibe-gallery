export const unitX = 1040,
  unitY = 585;
export function buffer(w: number, h: number, options?: CanvasRenderingContext2DSettings) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  const ctx = c.getContext("2d", options);
  if (!ctx) throw new Error("Canvas 2D is unavailable");
  return ctx;
}
export const clamp = (x: number) => Math.min(1, Math.max(0, x));
export const ease = (x: number) => x * x * (3 - 2 * x);
export const mix = (a: number, b: number, t: number) => a + (b - a) * t;
export const TAU = 2 * Math.PI,
  { sin, cos } = Math;
// Count pairs of steps from the first landing in the city. The slight
// changes of pace move the road and the planted foot by the same distance.
export const strideLength = 196;
export function runCycles(streetAge: number) {
  // Both entrances touch down about 1.62 s into the wash. Start three
  // cycles ahead so the curb light offsets stay positive on the approach.
  const t = streetAge - 1.62;
  return 3 + t * (170 / 120) + .016 * sin(2.04 * t) + .008 * sin(3.05 * t);
}

export function createNoise() {
  let seed = 319;
  function rnd() {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  }

  // Layer different scales of smooth noise to produce feathery, uneven edges.
  const lattice = new Float32Array(65536);
  for (let i = 0; i < lattice.length; i++) lattice[i] = rnd();
  function noise(x: number, y: number) {
    const ix = Math.floor(x),
      iy = Math.floor(y),
      fx = ease(x - ix),
      fy = ease(y - iy);
    const left = ix & 255, right = (ix + 1) & 255;
    const top = (iy & 255) * 256, bottom = ((iy + 1) & 255) * 256;
    return mix(
      mix(lattice[top + left], lattice[top + right], fx),
      mix(lattice[bottom + left], lattice[bottom + right], fx),
      fy,
    );
  }
  return { noise, rnd, lattice };
}

// Yield between batches of scanlines so input and paints can run during setup.
export async function yieldToBrowser(signal: AbortSignal) {
  await new Promise<void>(resolve => {
    const { port1, port2 } = new MessageChannel();
    port1.onmessage = () => {
      port1.close();
      port2.close();
      resolve();
    };
    port2.postMessage(null);
  });
  signal.throwIfAborted();
}
