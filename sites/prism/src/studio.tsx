import { useEffect, useEffectEvent, useMemo, useRef, useState } from "react";
import { ArrowLeft, Pause, Play, RotateCcw, Upload } from "lucide-react";
import { Collection, initialLights } from "./collection";
import { Effects, EffectSwitch } from "./effects";
import { rarities, type Card } from "./print";
import { ETCH } from "./renderer";
import { localPrint, sample } from "./reveal";

type Source = HTMLCanvasElement | null;
export type Setup = {
  gold: boolean;
  files: [Source, Source];
  name: string;
  animate: boolean;
  finish: number;
  foil: boolean;
};

function customPrints(
  [ssr, ur]: Setup["files"],
  gold: boolean,
  name: string,
): Card[] {
  // One upload can be tried in both finishes until the second is supplied.
  return [
    {
      id: "custom-ssr",
      name,
      series: "",
      rarity: "SSR",
      symbol: gold ? "star" : "spade",
      accent: gold ? "#ffb52b" : "#ff256e",
      art: ssr ?? ur ?? sample(gold, false),
    },
    {
      id: "custom-ur",
      name,
      series: "",
      rarity: "UR",
      symbol: gold ? "vortex" : "heart",
      accent: gold ? "#90e4d9" : "#36ccff",
      art: ur ?? ssr ?? sample(gold, true),
    },
  ];
}

export default function Studio({
  setup,
  update,
  editing,
  preview,
  close,
  compact,
  saveSlot,
}: {
  setup: Setup;
  update: (patch: Partial<Setup>) => void;
  editing: boolean;
  preview: () => void;
  close: () => void;
  compact: boolean;
  saveSlot: HTMLSpanElement | null;
}) {
  const { gold, files, animate, name, foil, finish } = setup;
  const custom = files.some(Boolean);
  const prints = useMemo(
    () => customPrints(files, gold, name),
    [files, gold, name],
  );
  const [error, setError] = useState("");
  const [current, setCurrent] = useState(0);
  const [single, setSingle] = useState(true);
  const [progress, setProgress] = useState(0);
  const [playing, setPlaying] = useState(
    () =>
      !editing &&
      animate &&
      !matchMedia("(prefers-reduced-motion: reduce)").matches,
  );
  const lightsRef = useRef(initialLights.slice(0, 2));
  const latest = useRef(files);
  const ticket = useRef([0, 0]);
  const transitioning = playing || (progress > 0 && progress < 1);
  const oneCard = single || compact;
  const hasUR = transitioning || !oneCard || current === 1;
  const activeFinish = !hasUR && finish === ETCH ? 0 : finish;

  function select(index: number, focus = true) {
    setPlaying(false);
    setCurrent(index);
    setProgress(index);
    setSingle(focus);
  }

  function cycle() {
    select(1 - current);
  }

  function reveal() {
    if (!animate || matchMedia("(prefers-reduced-motion: reduce)").matches) {
      cycle();
      return;
    }
    setSingle(true);
    setPlaying(true);
  }

  const keys = useEffectEvent((event: KeyboardEvent) => {
    if (
      event.target instanceof HTMLInputElement ||
      event.altKey ||
      event.ctrlKey ||
      event.metaKey
    )
      return;
    if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
      event.preventDefault();
      cycle();
    }
  });

  useEffect(() => {
    window.addEventListener("keydown", keys);
    return () => {
      window.removeEventListener("keydown", keys);
      ticket.current = ticket.current.map((n) => n + 1);
    };
  }, []);

  async function load(file: File, i: number) {
    const id = ++ticket.current[i];
    try {
      const source = await localPrint(file);
      if (ticket.current[i] !== id) return;
      const next: Setup["files"] = [...latest.current];
      next[i] = source;
      latest.current = next;
      setError("");
      select(i);
      update({ files: next });
    } catch {
      if (ticket.current[i] === id)
        setError("Choose a readable PNG, JPEG or WebP image.");
    }
  }

  function restore() {
    ticket.current = ticket.current.map((n) => n + 1);
    latest.current = [null, null];
    setError("");
    select(0);
    update({ files: latest.current, name: "" });
  }

  return (
    <>
      <section
        className="reveal-stage"
        aria-label={editing ? "Studio" : "Reveal demo"}
      >
        <Collection
          prints={prints}
          current={current}
          playing={transitioning}
          single={single}
          oneCard={oneCard}
          mode={foil ? activeFinish : 2}
          lightsRef={lightsRef}
          cycle={cycle}
          saveSlot={saveSlot}
          inspect={(i) => (single ? select(0, false) : select(i))}
          scrub={{ value: progress, running: playing, gold, seek: setProgress }}
        />
        <div className="tools">
          <div className="tool-heading">
            <h2>{editing ? "Studio" : custom ? "Your cards" : "Card backs"}</h2>
            {editing && !compact && (custom || name) && (
              <button
                className="reset"
                onClick={restore}
                aria-label="Restore samples"
              >
                <RotateCcw /> Reset
              </button>
            )}
          </div>
          {editing && (
            <>
              <div className="sources">
                {rarities.map((rarity, i) => (
                  <label key={rarity} data-filled={!!files[i]}>
                    <Upload />
                    {files[i] ? "Replace" : "Choose"} {rarity}
                    <input
                      aria-label={"Choose image " + rarity}
                      type="file"
                      accept="image/png,image/jpeg,image/webp"
                      onChange={(e) => {
                        const file = e.target.files?.[0];
                        if (file) void load(file, i);
                        e.target.value = "";
                      }}
                    />
                  </label>
                ))}
              </div>
              <div className="card-details">
                <input
                  key={name}
                  aria-label="Card name"
                  type="text"
                  placeholder={compact ? "Card name" : "Card name (optional)"}
                  maxLength={24}
                  defaultValue={name}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && !e.nativeEvent.isComposing)
                      e.currentTarget.blur();
                  }}
                  onBlur={(e) => {
                    const value = e.target.value.trim();
                    if (name !== value) {
                      select(current, single);
                      update({ name: value });
                    }
                  }}
                />
                {compact && (custom || name) && (
                  <button
                    className="reset"
                    onClick={restore}
                    aria-label="Restore samples"
                  >
                    <RotateCcw />
                  </button>
                )}
                {custom && (
                  <button className="use-pair" onClick={preview}>
                    Preview in Demo
                  </button>
                )}
              </div>
              <p>One image works for both cards. Files stay on this device.</p>
            </>
          )}
          <div className="transition-settings">
            <EffectSwitch
              name="Transition"
              enabled={animate}
              toggle={() => {
                if (transitioning) select(Math.round(progress));
                update({ animate: !animate });
              }}
            />
            <div className="tones">
              {["Solar", "Neon"].map((title, i) => (
                <button
                  key={title}
                  aria-pressed={animate && gold === (i === 0)}
                  onClick={() => {
                    if (transitioning) select(Math.round(progress));
                    update({ gold: i === 0, animate: true });
                  }}
                >
                  {title}
                </button>
              ))}
            </div>
          </div>
          <div className="scrubber">
            <span>SSR</span>
            <input
              type="range"
              aria-label="Reveal progress"
              min="0"
              max="1000"
              step={animate ? 1 : 1000}
              value={Math.round(progress * 1000)}
              onChange={(e) => {
                const value = Number(e.target.value) / 1000;
                if (value === 0 || value === 1) select(value);
                else {
                  setPlaying(false);
                  setSingle(true);
                  setProgress(value);
                }
              }}
            />
            <span>UR</span>
            {animate && (
              <button
                aria-label={playing ? "Pause" : "Play transition"}
                onClick={() => (playing ? setPlaying(false) : reveal())}
              >
                {playing ? <Pause /> : <Play />}
              </button>
            )}
          </div>
          {!editing && (
            <button className="back-to-cards" onClick={close}>
              <ArrowLeft /> Back to cards
            </button>
          )}
          {error && <p role="alert">{error}</p>}
        </div>
      </section>
      <Effects
        playing={playing}
        locked={transitioning}
        finish={activeFinish}
        hasUR={hasUR}
        enabled={foil}
        toggle={() => update({ foil: !foil })}
        change={(next) => update({ finish: next, foil: true })}
        reveal={reveal}
      />
    </>
  );
}
