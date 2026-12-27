import {
  useEffect,
  useEffectEvent,
  useMemo,
  useState,
  type RefObject,
} from "react";
import { Pause, Play } from "lucide-react";
import { Collection, initialLights } from "./collection";
import { Effects, EffectSwitch } from "./effects";
import { Editor } from "./editor";
import type { Design } from "./composition";
import type { Card, Print } from "./print";
import { sample } from "./reveal";

export type Setup = {
  gold: boolean;
  draft?: Design;
  cover?: Design;
  result?: { front: Print; back: Print | null };
  animate: boolean;
  foil: boolean;
  finish: number;
};
export type StudioProps = {
  setup: Setup;
  update: (patch: Partial<Setup>) => void;
  editing: boolean;
  compact: boolean;
  saveSlot: HTMLSpanElement | null;
  lightsRef: RefObject<typeof initialLights>;
  preview: () => void;
};
export default function Studio(props: StudioProps) {
  return props.editing ? <Editor {...props} /> : <Preview {...props} />;
}

function reducedMotion() {
  return matchMedia("(prefers-reduced-motion: reduce)").matches;
}

function Preview({ setup, update, compact, saveSlot, lightsRef }: StudioProps) {
  const { gold, animate, result, foil, finish } = setup;
  const prints = useMemo<readonly Card[]>(
    () => [
      {
        id: "custom-back",
        name: "Custom",
        label: "Back",
        accent: "#acddff",
        art: result?.back ?? { image: sample(gold, false), silver: null },
      },
      {
        id: "custom-front",
        name: "Custom",
        label: "Front",
        accent: "#8dfae4",
        art: result?.front ?? { image: sample(gold, true), silver: null },
      },
    ],
    [result, gold],
  );
  const [running, setRunning] = useState(() => animate && !reducedMotion());
  const [current, setCurrent] = useState(() => (result && !running ? 1 : 0));
  const [progress, setProgress] = useState(current);
  const [compare, setCompare] = useState(false);
  const transitioning = running || (progress > 0 && progress < 1);

  function show(index: number) {
    setRunning(false);
    setCompare(false);
    setCurrent(index);
    setProgress(index);
  }
  function cycle() {
    show(1 - current);
  }
  function reveal() {
    setCompare(false);
    if (!animate || reducedMotion()) cycle();
    else setRunning(true);
  }

  const keys = useEffectEvent((e: KeyboardEvent) => {
    if (
      e.defaultPrevented ||
      e.metaKey ||
      e.ctrlKey ||
      e.altKey ||
      e.target instanceof HTMLInputElement
    )
      return;
    if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
      e.preventDefault();
      cycle();
    }
  });
  useEffect(() => {
    window.addEventListener("keydown", keys);
    return () => window.removeEventListener("keydown", keys);
  }, []);

  return (
    <>
      <Collection
        prints={prints}
        current={current}
        playing={transitioning}
        single={!compare}
        oneCard={compact || !compare || transitioning}
        mode={foil ? finish : 2}
        lightsRef={lightsRef}
        cycle={cycle}
        saveSlot={saveSlot}
        inspect={(index) => {
          show(index);
          setCompare(!compare);
        }}
        scrub={{ value: progress, running, gold, seek: setProgress }}
      />
      <div className="playback" role="group" aria-label="Reveal controls">
        <div className="tones">
          {["Solar", "Neon"].map((name, i) => (
            <button
              key={name}
              aria-pressed={gold === (i === 0)}
              onClick={() => {
                update({ gold: i === 0, animate: true });
              }}
            >
              {name}
            </button>
          ))}
        </div>
        <EffectSwitch
          name="Transition"
          enabled={animate}
          toggle={() => {
            show(Math.round(progress));
            update({ animate: !animate });
          }}
        />
        <div className="scrubber">
          <button onClick={() => show(0)} aria-pressed={progress === 0}>
            Back
          </button>
          <input
            type="range"
            min="0"
            max="1000"
            step={animate ? 1 : 1000}
            aria-label="Reveal progress"
            value={Math.round(progress * 1000)}
            onChange={(e) => {
              const value = Number(e.target.value) / 1000;
              if (value === 0 || value === 1) show(value);
              else {
                setCompare(false);
                setRunning(false);
                setProgress(value);
              }
            }}
          />
          <button onClick={() => show(1)} aria-pressed={progress === 1}>
            Front
          </button>
          <button
            className="pause"
            aria-label={running ? "Pause" : "Resume"}
            disabled={!transitioning}
            onClick={() => setRunning(!running)}
          >
            {running ? <Pause /> : <Play />}
          </button>
        </div>
      </div>
      <Effects
        playing={running}
        locked={transitioning}
        finish={finish}
        enabled={foil}
        etch
        toggle={() => update({ foil: !foil })}
        change={(mode) => update({ finish: mode, foil: true })}
        reveal={reveal}
      />
    </>
  );
}
