"use client";

import { useEffect, useRef, useState } from "react";
import { AudioLines, Pause, Play, RotateCcw } from "lucide-react";
import { paintWaves } from "./waves";
import styles from "./synth.module.css";

const presets = {
  Drift: { rate: 42, depth: 78, mix: 62 },
  Orbit: { rate: 76, depth: 45, mix: 85 },
  Still: { rate: 18, depth: 35, mix: 41 },
};
type Settings = typeof presets.Drift;

function createVoice() {
  const audio = new AudioContext();
  const volume = audio.createGain();
  volume.gain.value = 0;
  volume.connect(audio.destination);
  const lfo = audio.createOscillator();
  const modulation = audio.createGain();
  lfo.connect(modulation);
  lfo.start();
  // A low chord with gently detuned upper harmonics.
  const shimmer = audio.createGain();
  shimmer.connect(volume);
  for (const frequency of [110, 164.81, 220.25, 277.18, 329.63, 441]) {
    const voice = audio.createOscillator();
    voice.frequency.value = frequency;
    modulation.connect(voice.detune);
    voice.connect(frequency > 230 ? shimmer : volume);
    voice.start();
  }
  return {
    play: async () => {
      await audio.resume();
      volume.gain.setTargetAtTime(0.045, audio.currentTime, 0.16);
    },
    stop: () => volume.gain.setTargetAtTime(0, audio.currentTime, 0.035),
    set({ rate, depth, mix }: Settings) {
      lfo.frequency.setTargetAtTime(
        0.05 + rate * 0.012,
        audio.currentTime,
        0.05,
      );
      modulation.gain.setTargetAtTime(depth * 0.18, audio.currentTime, 0.05);
      shimmer.gain.setTargetAtTime(mix * 0.01, audio.currentTime, 0.05);
    },
    close: () => audio.close(),
  };
}

export default function Synth() {
  const [settings, setSettings] = useState(presets.Drift);
  const [playing, setPlaying] = useState(false);
  const [error, setError] = useState(false);
  const canvas = useRef<HTMLCanvasElement>(null);
  const voice = useRef<ReturnType<typeof createVoice> | null>(null);
  const options = useRef(settings);

  useEffect(() => {
    options.current = settings;
    voice.current?.set(settings);
  }, [settings]);

  useEffect(() => {
    const dispose = paintWaves(canvas.current!, () => options.current);
    return () => {
      dispose();
      void voice.current?.close();
      voice.current = null;
    };
  }, []);

  async function toggle() {
    try {
      voice.current ??= createVoice();
      voice.current.set(settings);
      if (playing) voice.current.stop();
      else await voice.current.play();
      setPlaying(!playing);
      setError(false);
    } catch {
      setError(true);
    }
  }

  return (
    <main className={styles.synth}>
      <canvas ref={canvas} aria-hidden="true" />
      <header>
        <strong>
          <AudioLines />
          Phase Shift
        </strong>
        <div role="group" aria-label="Presets">
          {Object.entries(presets).map(([name, value]) => (
            <button
              key={name}
              onClick={() => setSettings(value)}
              aria-pressed={settings === value}
            >
              {name}
            </button>
          ))}
        </div>
      </header>
      <section>
        <h1>Phase Shift</h1>
        <p>Generative audio synthesizer</p>
        <button
          className={styles.play}
          onClick={toggle}
          aria-label={playing ? "Pause sound" : "Play sound"}
        >
          {playing ? <Pause /> : <Play />}
        </button>
        {error && <div role="alert">Audio is unavailable in this browser.</div>}
      </section>
      <footer>
        {(Object.keys(settings) as (keyof Settings)[]).map((key) => (
          <label key={key}>
            {key} <output>{(settings[key] / 100).toFixed(2)}</output>
            <input
              aria-label={key}
              type="range"
              value={settings[key]}
              onChange={(e) =>
                setSettings({ ...settings, [key]: Number(e.target.value) })
              }
            />
          </label>
        ))}
        <button
          onClick={() => setSettings(presets.Drift)}
          aria-label="Reset synth"
          title="Reset synth"
        >
          <RotateCcw />
        </button>
      </footer>
    </main>
  );
}
