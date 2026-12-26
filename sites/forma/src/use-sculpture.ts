import { useEffect, useRef, useState } from "react";
import { createSculpture } from "./sculpture";

export function useSculpture(initialColor: string) {
  const surface = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const shadow = useRef<HTMLDivElement>(null);
  const sculpture = useRef<ReturnType<typeof createSculpture> | null>(null);
  const [spinning, setSpinning] = useState(false);

  useEffect(() => {
    const instance = createSculpture(
      canvas.current!,
      shadow.current!,
      surface.current!,
      initialColor,
      setSpinning,
    );
    sculpture.current = instance;
    return () => {
      instance.dispose();
      sculpture.current = null;
    };
  }, [initialColor]);

  return { surface, canvas, shadow, sculpture, spinning };
}
