import { useEffect, useRef, useState } from "react";
import { createSculpture } from "./sculpture";

export function useSculpture(initialColor: string) {
  const surface = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const shadow = useRef<HTMLDivElement>(null);
  const sculpture = useRef<ReturnType<typeof createSculpture> | null>(null);
  const [spinning, setSpinning] = useState(false);
  const [webgl, setWebgl] = useState(true);

  useEffect(() => {
    let instance: ReturnType<typeof createSculpture>;
    try {
      instance = createSculpture(
        canvas.current!,
        shadow.current!,
        surface.current!,
        initialColor,
        setSpinning,
        webgl,
      );
    } catch (error) {
      if (!webgl) throw error;
      // A canvas keeps its first context type. Remount it for Canvas 2D.
      // eslint-disable-next-line react-hooks/set-state-in-effect -- one retry after WebGL fails
      setWebgl(false);
      return;
    }
    sculpture.current = instance;
    return () => {
      instance.dispose();
      sculpture.current = null;
    };
  }, [initialColor, webgl]);

  return { surface, canvas, shadow, sculpture, spinning, webgl };
}
