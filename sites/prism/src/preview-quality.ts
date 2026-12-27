// Sample only consecutive frames that actually drew the preview. A pause
// between pointer events should never count as a slow frame.
export function trackFrames(restore: () => void) {
  let previous = 0;
  let pressure = 0;
  let pending = 0;
  let drawn = false;
  let idle = 0;

  function reset() {
    cancelAnimationFrame(pending);
    clearTimeout(idle);
    previous = pressure = pending = idle = 0;
    drawn = false;
  }

  function sample(now: number) {
    if (!drawn || document.hidden) {
      reset();
      return;
    }
    drawn = false;
    const elapsed = now - previous;
    if (previous && elapsed > 0 && elapsed < 500) {
      // Four late frames (~40 fps) or two severe stalls (~20 fps).
      // Good frames offset isolated spikes, including shader warmup.
      const cost = elapsed >= 50 ? 2 : elapsed >= 24 ? 1 : -1;
      pressure = Math.max(0, pressure + cost);
    } else {
      pressure = 0;
    }
    previous = now;
    // If the gesture just ended, discard the decision before the next one.
    pending = requestAnimationFrame(pressure >= 4 ? reset : sample);
  }

  return {
    frame() {
      if (pressure >= 4) {
        // Hold the cheaper surface through the gesture. Its faster frames
        // don't tell us whether the full print can meet the same budget.
        cancelAnimationFrame(pending);
        pending = 0;
        clearTimeout(idle);
        idle = window.setTimeout(() => {
          reset();
          restore();
        }, 200);
        return true;
      }
      drawn = true;
      if (!pending) {
        previous = performance.now();
        pending = requestAnimationFrame(sample);
      }
      return false;
    },
    reset,
  };
}
