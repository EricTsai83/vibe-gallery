import { useRef, useState, type CSSProperties } from "react";
import { preview } from "./strand";
import { useSculpture } from "./use-sculpture";

const objects = ["Loop", "Orbit", "Knot"].map((name, index) => ({
  name,
  points: preview(index),
}));
const colors = { Vermilion: "#ff4b16", Citron: "#d6fc3e", Iris: "#ae9aff" };

export default function Forma() {
  const { surface, canvas, shadow, sculpture, spinning, webgl } = useSculpture(
    colors.Vermilion,
  );
  const [shape, setShape] = useState(0);
  const [paper, setPaper] = useState(colors.Vermilion);
  const choices = useRef<HTMLDialogElement>(null);
  const about = useRef<HTMLDialogElement>(null);
  const number = useRef<HTMLSpanElement>(null);
  const name = useRef<HTMLSpanElement>(null);

  function select(index: number) {
    if (index === shape) return;
    sculpture.current?.select(index);
    setShape(index);
    if (!matchMedia("(prefers-reduced-motion: reduce)").matches) {
      for (const label of [number.current, name.current]) {
        label?.animate(
          [
            { opacity: 0, transform: "translateY(8px)" },
            { opacity: 1, transform: "none" },
          ],
          450,
        );
      }
    }
  }

  function open(dialog: HTMLDialogElement | null) {
    dialog?.showModal();
    sculpture.current?.setPaused(true);
  }
  function resume() {
    if (!choices.current?.open && !about.current?.open)
      sculpture.current?.setPaused(false);
  }

  return (
    <div
      ref={surface}
      className="forma grid h-dvh grid-cols-1 grid-rows-[auto_1fr_auto] overflow-clip select-none"
    >
      <header className="relative z-2 flex items-center justify-between">
        <svg className="mark" viewBox="0 0 80 80" aria-hidden="true">
          <path id="spoke" d="M37 34 32 1H48L43 34ZM37 46 32 79H48L43 46Z" />
          <use href="#spoke" transform="rotate(36 40 40)" />
          <use href="#spoke" transform="rotate(72 40 40)" />
          <use href="#spoke" transform="rotate(108 40 40)" />
          <use href="#spoke" transform="rotate(144 40 40)" />
        </svg>
        <nav className="flex items-center gap-[3vw]">
          <button
            id="work"
            onClick={() => open(choices.current)}
            aria-haspopup="dialog"
          >
            <svg viewBox="0 0 16 16" aria-hidden="true">
              <path d="M1 1h6v6H1zM9 1h6v6H9zM1 9h6v6H1zM9 9h6v6H9z" />
            </svg>
            Objects
          </button>
          <button
            id="studio"
            onClick={() => open(about.current)}
            aria-haspopup="dialog"
          >
            About
          </button>
        </nav>
      </header>
      <main className="relative flex min-h-0 items-center">
        <div className="intro pointer-events-none relative z-1">
          <h1 className="flex overflow-hidden font-bold leading-none">
            <span>F</span>
            <span>o</span>
            <span>r</span>
            <span>m</span>
            <span>a</span>
          </h1>
          <p>
            Studies in shape,
            <br />
            light and material.
          </p>
          <div className="browse flex items-center gap-[0.65em]">
            <button
              id="previous"
              onClick={() =>
                select((shape + objects.length - 1) % objects.length)
              }
              aria-label="Previous object"
            >
              <svg className="icon" viewBox="0 0 24 24" aria-hidden="true">
                <path id="arrow" d="M2 12h19m-8-8 8 8-8 8" />
              </svg>
            </button>
            <button
              id="next"
              onClick={() => select((shape + 1) % objects.length)}
            >
              Next object
              <svg className="icon" viewBox="0 0 24 24" aria-hidden="true">
                <use href="#arrow" />
              </svg>
            </button>
          </div>
        </div>
        <div className="stage absolute aspect-square">
          <div
            ref={shadow}
            className="sculpture-shadow pointer-events-none absolute mix-blend-multiply"
          ></div>
          <canvas
            key={webgl ? "webgl" : "2d"}
            ref={canvas}
            className="block w-full touch-none cursor-grab active:cursor-grabbing"
            width="960"
            height="960"
            tabIndex={0}
            aria-label={
              objects[shape].name +
              ", chrome sculpture. Drag or use arrow keys to rotate."
            }
            role="img"
          ></canvas>
        </div>
      </main>
      <footer className="relative grid items-center">
        <div
          id="caption"
          className="flex items-center gap-[0.55em] tabular-nums"
          aria-live="polite"
          aria-atomic="true"
        >
          <span id="number" ref={number}>
            {"0" + (shape + 1)}
          </span>
          <span className="total">/ 03</span>
          <span id="name" ref={name}>
            {objects[shape].name}
          </span>
        </div>
        <span className="hint flex items-center gap-[0.65em] font-medium">
          <svg className="icon" viewBox="0 0 32 24" aria-hidden="true">
            <path d="M1 12h30M6 7l-5 5 5 5m20-10 5 5-5 5" />
            <ellipse cx="16" cy="12" rx="6" ry="10" />
          </svg>
          Drag to rotate
        </span>
        <div className="flex items-center justify-self-end">
          <button
            id="turn"
            onClick={() => sculpture.current?.toggleSpin()}
            aria-pressed={spinning}
          >
            <svg className="icon" viewBox="0 0 24 24" aria-hidden="true">
              <path d="M21 10a9 9 0 1 0-2.2 8M21 3v7h-7" />
            </svg>
            <span>{spinning ? "Stop" : "Spin"}</span>
          </button>
          <div
            className="swatches relative flex items-center"
            aria-label="Background color"
            role="group"
          >
            {Object.entries(colors).map(([label, hex]) => (
              <button
                key={label}
                style={{ "--color": hex } as CSSProperties}
                aria-label={label}
                aria-pressed={paper === hex}
                onClick={() => {
                  setPaper(hex);
                  sculpture.current?.changeColor(hex);
                }}
              />
            ))}
          </div>
        </div>
      </footer>
      <dialog
        ref={choices}
        onClose={resume}
        id="objects"
        aria-labelledby="objects-title"
      >
        <form method="dialog">
          <button aria-label="Close">×</button>
        </form>
        <h2 id="objects-title">Objects</h2>
        <div id="choices">
          {objects.map(({ name, points }, index) => (
            <button
              key={name}
              aria-pressed={index === shape}
              onClick={() => {
                choices.current?.close();
                select(index);
              }}
            >
              <svg viewBox="-1 -1 2 2" aria-hidden="true">
                <polygon points={points} />
              </svg>
              {name}
            </button>
          ))}
        </div>
      </dialog>
      <dialog
        ref={about}
        onClose={resume}
        id="about"
        aria-labelledby="about-title"
      >
        <form method="dialog">
          <button aria-label="Close">×</button>
        </form>
        <h2 id="about-title">Forma</h2>
        <p>
          One strand of chrome takes three shapes. Follow the color of the room
          as it bends around each curve.
        </p>
        <p>
          Drag or use the arrow keys to rotate. Choose Spin to keep the
          sculpture turning.
        </p>
      </dialog>
    </div>
  );
}
