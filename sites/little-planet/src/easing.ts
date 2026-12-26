export function smoothstep(t: number) {
  const u = Math.max(0, Math.min(t, 1));
  return u * u * (3 - 2 * u);
}
