import { useEffect, useRef, useState } from "react";
import { landscape } from "./landscape";
import { names, places, type Place, type Sky } from "./trails";
import "./island.css";

type IslandProps = Sky & {
  mode: "home" | "explore" | "play";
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
