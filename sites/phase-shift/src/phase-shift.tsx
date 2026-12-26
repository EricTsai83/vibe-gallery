import { useState } from "react";
import { presets, type Settings } from "./controls";
import { useParticleWaves } from "./use-particle-waves";

const controls = ["rate", "depth", "mix"] as const;

export default function PhaseShift() {
  const [settings, setSettings] = useState<Settings>(presets.Drift);
  const { canvasRef, supported } = useParticleWaves(settings);

  return (
    <main className="waves relative isolate flex min-h-svh flex-col justify-between overflow-hidden box-border text-white">
      <canvas
        ref={canvasRef}
        aria-hidden="true"
        className="absolute inset-0 -z-10 size-full"
      />
      <header className="flex items-center justify-between gap-[16px] pr-[55px]">
        <strong className="flex items-center gap-[12px]">
          <svg
            className="size-[1.55em]"
            viewBox="0 0 32 32"
            aria-hidden="true"
            stroke="currentColor"
            strokeWidth="3"
            strokeLinecap="round"
          >
            <path d="M3 14v4m5-9v14m5-19v24m6-17v10m5-14v18m5-12v6" />
          </svg>
          Phase Shift
        </strong>
        <div
          role="group"
          aria-label="Wave presets"
          className="flex items-center gap-[1.5vw]"
        >
          {supported &&
            Object.entries(presets).map(([name, preset]) => (
              <button
                key={name}
                aria-pressed={settings === preset}
                onClick={() => setSettings(preset)}
              >
                {name}
              </button>
            ))}
        </div>
      </header>
      <section className="text-center">
        <h1 className="m-0 font-semibold leading-none">Phase Shift</h1>
        <p className="uppercase">
          {supported
            ? "Interactive particle waves"
            : "Canvas 2D is unavailable in this browser."}
        </p>
      </section>
      {supported && (
        <footer className="flex items-center justify-between gap-[16px]">
          {controls.map((key) => (
            <label
              key={key}
              className="flex items-center gap-[0.6em] uppercase"
            >
              {key}
              <span className="tabular-nums opacity-76">{settings[key] + "%"}</span>
              <input
                type="range"
                aria-label={key}
                value={settings[key]}
                onInput={(event) => {
                  const value = event.currentTarget.valueAsNumber;
                  setSettings((current) => ({ ...current, [key]: value }));
                }}
                className="m-0 h-[40px] w-[15vw] cursor-pointer accent-white"
              />
            </label>
          ))}
          <button
            id="reset"
            aria-label="Reset waves"
            title="Reset waves"
            onClick={() => setSettings(presets.Drift)}
          >
            <svg
              width="24"
              height="24"
              viewBox="0 0 24 24"
              aria-hidden="true"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
            >
              <path d="M3 3v6h6M3 9a9 9 0 1 1 0 6" />
            </svg>
          </button>
        </footer>
      )}
    </main>
  );
}
