const { sin, cos, PI, hypot } = Math;

// Two continuous flight paths in island coordinates. Depth increases toward
// the viewer. The nearer bird ranges over the oak, the other circles the mill.
const flights = [
  [
    [12, 320, -44],
    [150, 230, 105],
    [372, 116, 170],
    [610, 168, 30],
    [797, 288, 136],
    [1030, 245, 190],
    [1210, 175, 40],
    [1085, 117, -125],
    [837, 151, -210],
    [595, 102, -108],
    [389, 151, -224],
    [166, 152, -168],
  ],
  [
    [80, 162, -180],
    [237, 348, -62],
    [412, 290, 124],
    [629, 190, 56],
    [558, 106, -134],
    [342, 171, -189],
    [172, 351, -12],
    [47, 412, 88],
  ],
];

// A periodic cubic B-spline keeps velocity and acceleration continuous at
// every waypoint, including the join. Use its tangent for the bird's heading.
function flight(path: number[][], phase: number) {
  const step = Math.floor(phase);
  const t = phase - step;
  const s = 1 - t;
  const point = (axis: number) => {
    const a = path[step % path.length][axis];
    const b = path[(step + 1) % path.length][axis];
    const c = path[(step + 2) % path.length][axis];
    const d = path[(step + 3) % path.length][axis];
    const pos =
      (s ** 3 * a +
        (4 - 6 * t * t + 3 * t ** 3) * b +
        (4 - 6 * s * s + 3 * s ** 3) * c +
        t ** 3 * d) /
      6;
    const speed =
      (s * s * (b - a) + (1 + 2 * t * s) * (c - b) + t * t * (d - c)) / 2;
    return [pos, speed];
  };
  const [x, dx] = point(0);
  const [y, dy] = point(1);
  const [z, dz] = point(2);
  return { x, y, z, dx, dy, dz };
}

// Project each wing from the shoulder through the wrist to the primaries.
// The tips lag the power stroke and spread out as the bird starts to glide.
function wing(
  c: CanvasRenderingContext2D,
  side: number,
  forward: number,
  across: number,
  beat: number,
  effort: number,
  roll: number,
) {
  const bank = side * roll;
  const arm = 0.38 + bank + 0.86 * effort * sin(beat);
  const hand = 0.04 + bank + 1.01 * effort * sin(beat - 0.7);
  const elbow = side * 20 * cos(arm);
  const span = elbow + side * 27 * cos(hand);
  const x = across * elbow + 4 * forward;
  const y = 0.43 * forward * elbow - 20 * sin(arm) - 3;
  const tx = across * span - 11 * forward;
  const ty = 0.43 * forward * span - 20 * sin(arm) - 27 * sin(hand);
  const shade = c.createLinearGradient(0, 0, tx, ty);
  shade.addColorStop(0, "#b4c8d8");
  shade.addColorStop(0.4, "#fffef6");
  shade.addColorStop(0.72, "#e2ecf6");
  shade.addColorStop(0.78, "#5b6877");
  shade.addColorStop(1, "#222d40");
  c.fillStyle = shade;
  // Measure the feather width across the projected wing, even on a turn.
  const width =
    (3.2 + Math.abs(forward) * 1.4) / Math.max(9, Math.hypot(tx, ty));
  const u = -ty * width;
  const v = tx * width;
  c.beginPath();
  c.moveTo(u, v);
  c.bezierCurveTo(
    x + u - tx * 0.28,
    y + v - ty * 0.28,
    x + u - tx * 0.16,
    y + v - ty * 0.16,
    x + u,
    y + v,
  );
  c.quadraticCurveTo(x + u + tx * 0.19, y + v + ty * 0.19, tx, ty);
  c.quadraticCurveTo(x - u + tx * 0.18, y - v + ty * 0.18, x - u, y - v);
  c.bezierCurveTo(
    x - u - tx * 0.12,
    y - v - ty * 0.12,
    x - u - tx * 0.28,
    y - v - ty * 0.28,
    -u,
    -v,
  );
  c.fill();
}

export function gulls(c: CanvasRenderingContext2D, time: number, wind: number) {
  for (let i = 1; i >= 0; i--) {
    const phase = time / (i ? 2.55 : 2.36);
    const { x, y, z, dx, dy, dz } = flight(flights[i], phase);
    const ahead = flight(flights[i], phase + 0.24);
    const horizontal = hypot(dx, dz);
    const forward = dx / horizontal;
    const across = -dz / horizontal;
    const roll =
      0.42 *
      Math.tanh(
        Math.atan2(
          dx * ahead.dz - dz * ahead.dx,
          dx * ahead.dx + dz * ahead.dz,
        ) * 1.5,
      );
    // Short climbing strokes give way to long glides, especially in a gust.
    const beat = time * (14 + i) + i * 2 + 0.8;
    const burst = sin(time * (1.26 + 0.16 * i) + 0.7 + 2 * i);
    const effort =
      Math.max(0, Math.min(1, burst - dy / 420 - wind * 0.35)) ** 2;
    const size = (i ? 0.86 : 1) * (1 + z * 0.0011);
    c.save();
    c.translate(x + 9 * wind, y - 12 * wind + 1.6 * effort * sin(beat));
    c.scale(size, size);
    c.rotate(Math.atan2(dy * forward, horizontal) * 0.72);
    wing(c, -1, forward, across, beat, effort, roll);
    wing(c, 1, forward, across, beat, effort, roll);
    const tail = -23 * forward;
    c.fillStyle = "#d7e3ee";
    c.beginPath();
    c.moveTo(0, 0);
    c.lineTo(tail - 6 * across, 4 * across - 3);
    c.quadraticCurveTo(
      tail * 1.08,
      4 * across,
      tail + 6 * across,
      4 * across + 4,
    );
    c.closePath();
    c.fill();
    const white = c.createLinearGradient(0, -6, 0, 6);
    white.addColorStop(0, "#fffffa");
    white.addColorStop(0.5, "#f4f5ef");
    white.addColorStop(1, "#98b2cb");
    c.fillStyle = white;
    c.beginPath();
    c.ellipse(0, 0, 6 + 10 * Math.abs(forward), 6, 0, 0, PI * 2);
    c.fill();
    const head = 14 * forward;
    const height = -3 - 3 * across;
    c.beginPath();
    c.arc(head, height, 4.6, 0, PI * 2);
    c.fill();
    c.fillStyle = "#ff9947";
    c.beginPath();
    c.moveTo(head + forward * 3 - across, height - 1);
    c.lineTo(head + forward * 10, height + 2);
    c.lineTo(head + forward * 3 + across, height + 2);
    c.fill();
    c.fillStyle = "#372c22";
    c.beginPath();
    c.arc(head + forward, height - 0.6, 0.9, 0, PI * 2);
    c.fill();
    c.restore();
  }
}
