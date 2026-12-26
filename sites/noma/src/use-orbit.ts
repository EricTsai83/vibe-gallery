import { useEffect, useRef, type RefObject } from "react";
import type { createOrbit, Model } from "./orbit";

export const orbitMedia =
  "(hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference)";

type Viewer = NonNullable<ReturnType<typeof createOrbit>>;
type Controls = Pick<Viewer, "move" | "leave">;

export function useOrbit(
  canvas: RefObject<HTMLCanvasElement | null>,
  model?: Model,
) {
  const controls = useRef<Controls | null>(null);

  useEffect(() => {
    const node = canvas.current;
    if (!model || !node) return;
    const media = matchMedia(orbitMedia);
    let viewer: Viewer | null = null;
    let target: [number, number] | null = null;
    let loading = false;
    let unavailable = false;
    let disposed = false;

    function reset() {
      target = null;
      viewer?.dispose();
      viewer = null;
    }

    controls.current = {
      move(x, y) {
        if (!media.matches || unavailable) return;
        if (viewer) return viewer.move(x, y);
        target = [x, y];
        if (loading) return;
        loading = true;
        // A quick pass over the grid can end before the module arrives.
        // Only allocate a context for a card that is still active.
        import("./orbit")
          .then(({ createOrbit }) => {
            if (disposed || !target || !media.matches) return;
            viewer = createOrbit(node, model);
            unavailable = !viewer;
            viewer?.move(...target);
          })
          .catch(() => {
            // A missing chunk must leave a working poster and product button.
            unavailable = true;
          })
          .finally(() => {
            loading = false;
          });
      },
      leave() {
        target = null;
        viewer?.leave();
      },
    };
    media.addEventListener("change", reset);
    return () => {
      disposed = true;
      controls.current = null;
      media.removeEventListener("change", reset);
      reset();
    };
  }, [canvas, model]);

  return {
    move: (x = 0, y = 0) => controls.current?.move(x, y),
    leave: () => controls.current?.leave(),
  };
}
