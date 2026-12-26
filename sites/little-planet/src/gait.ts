const { abs, sin, PI } = Math;

function ease(t: number) {
  const u = Math.max(0, Math.min(t, 1));
  return u * u * (3 - 2 * u);
}

// Each crossing has two walks separated by a grazing stop, then a turn.
export function pasture(i: number, clock: number) {
  const duration = i ? 14.2 : 12.5;
  const lap = Math.floor(clock / duration);
  const t = clock % duration;
  const direction = (i + lap) % 2 ? -1 : 1;
  const turning = t >= duration - 1.45;
  const second = t >= duration - 7.1;
  const start = turning ? duration - 1.45 : second ? duration - 7.1 : 0.6;
  const length = turning ? 1.45 : second ? 3.5 : 3.3;
  const phase = Math.max(0, Math.min(1, (t - start) / length));
  const scale = i ? 0.51 : 0.48;

  function position(u: number) {
    const travel = turning ? 1 : (Number(second) + ease(u)) / 2;
    const progress = direction > 0 ? travel : 1 - travel;
    return {
      x: (i ? 500 : 388) + progress * 164,
      y: (i ? 694 : 628) - 17 * progress - 5 * sin(progress * PI),
      facing: direction * (turning ? 1 - 2 * ease(u) : 1),
    };
  }

  const body = position(phase);
  const looking =
    t < 3.6 || (t > duration - 7.6 && t < duration - 3.9) || t > duration - 1.9;
  const steps = turning ? 3 : 5;
  // Stagger the four legs by a quarter cycle. The last hoof lands exactly
  // at the end of the segment, including when taking short turning steps.
  const swing = 0.4;
  const cycles = steps - 1 + 0.75 + swing;
  const stride = phase * cycles;

  function hoof(j: number) {
    const front = j % 2;
    const near = j >= 2;
    const offset = (near ? 0.5 : 0) + front * 0.25;
    const step = Math.max(0, Math.min(steps - 1, Math.floor(stride - offset)));
    const liftOff = step + offset;
    const arc = Math.max(0, Math.min(1, (stride - liftOff) / swing));

    // Choose the footprint under the hip at mid-stance. In between swings
    // that point stays fixed in world space, regardless of body speed.
    function anchor(u: number) {
      const pos = position(u);
      const spread = 9 + 10 * (1 - abs(pos.facing));
      const lateral =
        (front ? 36 : -36) * pos.facing + (near ? spread : -spread);
      return { x: pos.x + scale * lateral, y: pos.y - (near ? 0 : 4 * scale) };
    }
    const middle = liftOff + swing / 2;
    const from = anchor(step === 0 ? 0 : (middle - 0.5) / cycles);
    const to = anchor(step === steps - 1 ? 1 : (middle + 0.5) / cycles);
    const blend = ease(arc);
    return {
      x: from.x + (to.x - from.x) * blend,
      y: from.y + (to.y - from.y) * blend,
      lift: 10 * sin(PI * arc) ** 2,
      hip: anchor(phase).x,
    };
  }

  return {
    ...body,
    scale,
    turning,
    looking,
    hoof,
    turn: turning ? sin(PI * ease(phase)) : 0,
    bob: 2.6 * sin(PI * phase) * sin(4 * PI * stride),
  };
}
