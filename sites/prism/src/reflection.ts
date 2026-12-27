// Degrees, in the same order as CSS rotateX(pitch) rotateY(yaw).
export type Pose = { pitch: number; yaw: number };
export const level: Pose = { pitch: 0, yaw: 0 };

export function reflection({ pitch, yaw }: Pose) {
  const a = (pitch * Math.PI) / 180;
  const b = (yaw * Math.PI) / 180;
  // Rotate the print normal, then reflect the viewing ray about it.
  const nx = Math.sin(b);
  const ny = -Math.sin(a) * Math.cos(b);
  const nz = Math.cos(a) * Math.cos(b);
  const rx = 2 * nz * nx;
  const ry = 2 * nz * ny;

  // Two perpendicular pairs of strip lights sit just outside the flat
  // print's field of view. Distances are in card widths from its centre.
  const across = 2.35 * (0.94 * rx + 0.342 * ry);
  const along = 2.35 * (-0.342 * rx + 0.94 * ry);

  // Sweep a grazing light around the relief. A straight path through the
  // viewing axis would flatten every raised detail at the same angle.
  const turn = -4.1 * nx - 1.2 * ny;
  const grazing = 0.8 + 0.8 * ny + 0.85 * nx * nx;
  return {
    key: (across < 0 ? -1.05 : 1.05) - across,
    fill: (along < 0 ? -1.18 : 1.18) - along,
    // Opposite angles expose different foils bonded to the same print.
    hue: 0.57 + 0.65 * rx - 0.48 * ry,
    turn,
    grazing,
    // Fixed overhead light in the card's local tangent frame.
    edgeX: -0.22 - nx * 2.4,
    edgeY: -0.45 - ny * 2.2,
  };
}
