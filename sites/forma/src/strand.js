// Closed curves, in camera space. Each sample carries its local tube radius.
export const sections = 240;
const { sin, cos, PI } = Math;

export function trace(path, weights, yaw, pitch, roll, time) {
  const [loop, orbit, knot] = weights;
  const cy = cos(yaw),
    sy = sin(yaw);
  const cp = cos(pitch),
    sp = sin(pitch);
  const cr = cos(roll),
    sr = sin(roll);
  for (let i = 0; i < sections; i++) {
    const t = (2 * PI * i) / sections;
    const a = sin(t),
      b = cos(t);
    const c = sin(2 * t),
      d = cos(2 * t);
    const e = sin(3 * t),
      f = cos(3 * t);
    const wave = sin(4 * t - time * 1.35);
    const x =
      loop * (0.295 * a + 0.49 * c) +
      orbit * 0.72 * a +
      knot * (0.22 * e + 0.55 * c);
    const y =
      loop * (0.295 * b - 0.49 * d) +
      orbit * 0.396 * c +
      knot * (0.22 * f - 0.55 * d);
    const z =
      loop * 0.255 * e +
      orbit * 0.385 * b +
      knot * 0.245 * sin(5 * t) +
      0.035 * wave;
    const u = cy * x + sy * z;
    const depth = cy * z - sy * x;
    const v = cp * y - sp * depth;
    const k = i * 4;
    path[k] = cr * u - sr * v;
    path[k + 1] = sr * u + cr * v;
    path[k + 2] = cp * depth + sp * y;
    path[k + 3] =
      (0.157 * loop + 0.183 * orbit + 0.116 * knot) * (1 + 0.075 * wave);
  }
}
