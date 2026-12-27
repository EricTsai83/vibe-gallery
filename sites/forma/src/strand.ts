// Closed curves, in camera space. Each sample carries its local tube radius.
export const sections = 240;
const { sin, cos, PI } = Math;

// Sample the three fixed centerlines once. Only the blend, the travelling
// wave and the camera orientation vary from one frame to the next.
const curves = Array.from({ length: sections }, (_, i) => {
  const t = (2 * PI * i) / sections;
  const a = sin(t), b = cos(t);
  const c = sin(2 * t), d = cos(2 * t);
  const e = sin(3 * t), f = cos(3 * t);
  return {
    loopX: 0.295 * a + 0.49 * c,
    loopY: 0.295 * b - 0.49 * d,
    loopZ: 0.255 * e,
    orbitX: 0.72 * a,
    orbitY: 0.396 * c,
    orbitZ: 0.385 * b,
    knotX: 0.22 * e + 0.55 * c,
    knotY: 0.22 * f - 0.55 * d,
    knotZ: 0.245 * sin(5 * t),
    waveSin: sin(4 * t),
    waveCos: cos(4 * t),
  };
});

export function trace(
  path: Float32Array,
  weights: number[],
  yaw: number,
  pitch: number,
  roll: number,
  time: number,
) {
  const [loop, orbit, knot] = weights;
  const cy = cos(yaw),
    sy = sin(yaw);
  const cp = cos(pitch),
    sp = sin(pitch);
  const cr = cos(roll),
    sr = sin(roll);
  const phaseSin = sin(time * 1.35), phaseCos = cos(time * 1.35);
  const radius = 0.157 * loop + 0.183 * orbit + 0.116 * knot;
  for (let i = 0; i < sections; i++) {
    const p = curves[i];
    const wave = p.waveSin * phaseCos - p.waveCos * phaseSin;
    const x = loop * p.loopX + orbit * p.orbitX + knot * p.knotX;
    const y = loop * p.loopY + orbit * p.orbitY + knot * p.knotY;
    const z = loop * p.loopZ + orbit * p.orbitZ + knot * p.knotZ + 0.035 * wave;
    const u = cy * x + sy * z;
    const depth = cy * z - sy * x;
    const v = cp * y - sp * depth;
    const k = i * 4;
    path[k] = cr * u - sr * v;
    path[k + 1] = sr * u + cr * v;
    path[k + 2] = cp * depth + sp * y;
    path[k + 3] = radius * (1 + 0.075 * wave);
  }
}

export type Draw = (
  path: Float32Array,
  color: number[],
  light: number,
  progress: number,
) => void;

export function preview(index: number) {
  const path = new Float32Array(sections * 4);
  const basis = [0, 1, 2].map((i) => Number(i === index));
  trace(path, basis, 0, 0, -0.34, 0);
  const points = [];
  for (let i = 0; i < path.length; i += 8)
    points.push(path[i].toFixed(3) + "," + path[i + 1].toFixed(3));
  return points.join(" ");
}
