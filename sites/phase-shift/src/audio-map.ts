export const presets = {
  Drift: { rate: 42, depth: 78, mix: 62 },
  Orbit: { rate: 76, depth: 45, mix: 85 },
  Still: { rate: 18, depth: 35, mix: 41 },
};

export type Settings = typeof presets.Drift & { volume: number };

export function modulation({ rate, depth, mix, volume }: Settings) {
  return {
    hz: 0.05 + rate * 0.012,
    cents: depth * 0.18,
    shimmer: mix / 100,
    gain: volume * 0.00075,
  };
}

// Root mean square of a short time-domain window, scaled for the quiet chord.
export function energy(samples: Float32Array) {
  let sum = 0;
  for (const sample of samples) sum += sample * sample;
  return Math.min(1, Math.sqrt(sum / samples.length) * 10);
}
