import { describe, expect, it } from "vitest";
import { energy, modulation, presets } from "../src/audio-map";

describe("synth controls", () => {
  it("keeps the output silent at zero volume across presets", () => {
    for (const preset of Object.values(presets)) {
      expect(modulation({ ...preset, volume: 0 }).gain).toBe(0);
    }
  });

  it("makes Orbit faster than Drift without changing the output gain", () => {
    const drift = modulation({ ...presets.Drift, volume: 60 });
    const orbit = modulation({ ...presets.Orbit, volume: 60 });
    expect(orbit.hz).toBeGreaterThan(drift.hz);
    expect(orbit.gain).toBe(drift.gain);
    expect(orbit.cents).toBeLessThan(drift.cents);
    expect(orbit.shimmer).toBeGreaterThan(drift.shimmer);
  });

  it("measures signed samples without phase cancellation and caps peaks", () => {
    expect(energy(new Float32Array(1024))).toBe(0);
    expect(energy(Float32Array.of(-0.05, 0.05))).toBeCloseTo(0.5);
    expect(energy(Float32Array.of(-1, 1))).toBe(1);
  });
});
