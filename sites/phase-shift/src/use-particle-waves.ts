import { useCallback, useLayoutEffect, useRef, useState } from "react";
import { presets, type Settings } from "./controls";
import { createWaves } from "./waves";

export function useParticleWaves(settings: Settings) {
  const waves = useRef<ReturnType<typeof createWaves> | null>(null);
  const [supported, setSupported] = useState(true);

  const canvasRef = useCallback((canvas: HTMLCanvasElement) => {
    const context = canvas.getContext("2d");
    setSupported(!!context);
    if (!context) return;
    const instance = createWaves(context, presets.Drift);
    waves.current = instance;
    return () => {
      instance.dispose();
      waves.current = null;
    };
  }, []);

  useLayoutEffect(() => {
    waves.current?.update(settings);
  }, [settings]);

  return { canvasRef, supported };
}
