export const unitX = 1040,
  unitY = 585;
export function buffer(w: number, h: number) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  const ctx = c.getContext("2d");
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
  const lattice = Float32Array.from({ length: 65536 }, rnd);
  function noise(x: number, y: number) {
    const ix = Math.floor(x),
      iy = Math.floor(y),
      fx = ease(x - ix),
      fy = ease(y - iy);
    const n = (a: number, b: number) => lattice[(a & 255) + 256 * (b & 255)];
    return mix(
      mix(n(ix, iy), n(ix + 1, iy), fx),
      mix(n(ix, iy + 1), n(ix + 1, iy + 1), fx),
      fy,
    );
  }
  return { noise, rnd, lattice };
}
