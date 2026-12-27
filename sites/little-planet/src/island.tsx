import { useEffect, useRef, useState } from "react";
import { landscape } from "./landscape";
import { names, places, type Mode, type Place, type Sky } from "./trails";
import "./island.css";

// Keep in sync with the preload in index.html and the .island widths in style.css.
const meadow = {
  srcSet: "./meadow-800.webp 800w, ./meadow.webp 1254w",
  sizes:
    "(max-aspect-ratio: 1/1) min(103vw, max(330px, 60vh)), (max-width: 760px) min(103vw, max(330px, 60vh)), min(67vw, 100vh)",
};

type IslandProps = Sky & {
  mode: Mode;
  complete: boolean;
  inspect: (place: Place) => void;
};

export default function Island({
  mode,
  rain,
  night,
  complete,
  inspect,
}: IslandProps) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const scene = useRef<ReturnType<typeof landscape> | null>(null);
  const [initial] = useState({ night, rain, complete });

  useEffect(() => {
    const renderer = landscape(canvas.current!, initial);
    scene.current = renderer;
    return () => renderer.destroy();
  }, [initial]);
  useEffect(
    () => scene.current?.update({ night, rain, complete }),
    [night, rain, complete],
  );

  function visit(place: Place) {
    scene.current?.visit(place);
    inspect(place);
  }

  return (
    <div className="island" data-mode={mode}>
      <img
        src="./meadow.webp"
        srcSet={meadow.srcSet}
        sizes={meadow.sizes}
        fetchPriority="high"
        width={1254}
        height={1254}
        draggable={false}
        alt="A floating island with a windmill, cottage, sheep and waterfall"
      />
      <canvas ref={canvas} aria-hidden="true" />
      {names.flatMap((name) =>
        places[name].bounds.map(([x, y, w, h], j) => (
          <button
            key={name + j}
            className={name === "Sheep" ? "spot sheep" : "spot"}
            style={{
              left: x / 12.54 + "%",
              top: y / 12.54 + "%",
              width: w / 12.54 + "%",
              height: h / 12.54 + "%",
            }}
            aria-label={j ? undefined : name}
            aria-hidden={j > 0}
            tabIndex={j > 0 ? -1 : 0}
            onClick={() => visit(name)}
          />
        )),
      )}
    </div>
  );
}
