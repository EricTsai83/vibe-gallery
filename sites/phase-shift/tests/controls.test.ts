import { describe, expect, it } from "vitest";
import { presets, waveParameters } from "../src/controls";

describe("wave controls", () => {
  it("orders motion from Still to Drift to Orbit", () => {
    const drift = waveParameters(presets.Drift);
    const orbit = waveParameters(presets.Orbit);
    const still = waveParameters(presets.Still);
    expect(still.speed).toBeGreaterThan(0);
    expect(still.speed).toBeLessThan(drift.speed);
    expect(drift.speed).toBeLessThan(orbit.speed);
    expect(orbit.height).toBeLessThan(drift.height);
    expect(orbit.ripple).toBeGreaterThan(drift.ripple);
  });

  it("freezes motion at zero rate without changing the wave shape", () => {
    for (const preset of Object.values(presets)) {
      expect(waveParameters({ ...preset, rate: 0 })).toEqual({
        ...waveParameters(preset),
        speed: 0,
      });
    }
  });

  it("allows the wave height and fine ripples to change independently", () => {
    const flat = waveParameters({ rate: 0, depth: 0, mix: 0 });
    const deep = waveParameters({ rate: 0, depth: 100, mix: 0 });
    expect(deep.height).toBeGreaterThan(flat.height);
    expect(deep.ripple).toBe(0);
    expect(waveParameters({ rate: 0, depth: 100, mix: 100 })).toEqual({
      ...deep,
      ripple: 1,
    });
  });
});
