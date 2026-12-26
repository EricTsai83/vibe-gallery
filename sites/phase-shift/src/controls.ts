export const presets = {
  Drift: { rate: 42, depth: 78, mix: 62 },
  Orbit: { rate: 76, depth: 45, mix: 85 },
  Still: { rate: 18, depth: 35, mix: 41 },
};

export type Settings = typeof presets.Drift;

export function waveParameters({ rate, depth, mix }: Settings) {
  return {
    speed: rate / 100000,
    height: 0.48 + depth * 0.007,
    ripple: mix / 100,
  };
}
