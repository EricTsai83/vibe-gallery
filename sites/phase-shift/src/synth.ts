import { energy, modulation, presets, type Settings } from "./audio-map";
import { paintWaves } from "./waves";

function createVoice() {
  const audio = new AudioContext();
  const volume = audio.createGain();
  volume.gain.value = 0;
  const analyser = audio.createAnalyser();
  analyser.fftSize = 1024;
  const samples = new Float32Array(analyser.fftSize);
  volume.connect(analyser);
  analyser.connect(audio.destination);
  const lfo = audio.createOscillator();
  const modulationGain = audio.createGain();
  lfo.connect(modulationGain);
  lfo.start();
  // A low chord with gently detuned upper harmonics.
  const shimmer = audio.createGain();
  shimmer.connect(volume);
  for (const frequency of [110, 164.81, 220.25, 277.18, 329.63, 441]) {
    const voice = audio.createOscillator();
    voice.frequency.value = frequency;
    modulationGain.connect(voice.detune);
    voice.connect(frequency > 230 ? shimmer : volume);
    voice.start();
  }
  let suspendTimer: number | undefined;
  return {
    pause() {
      // Let the gain ramp settle before suspending the oscillators.
      suspendTimer = window.setTimeout(() => {
        if (audio.state === "running") void audio.suspend();
      }, 200);
    },
    async play() {
      clearTimeout(suspendTimer);
      await audio.resume();
    },
    level() {
      analyser.getFloatTimeDomainData(samples);
      return energy(samples);
    },
    set(settings: Settings, playing: boolean) {
      const { hz, cents, shimmer: brightness, gain } = modulation(settings);
      const now = audio.currentTime;
      lfo.frequency.setTargetAtTime(hz, now, 0.05);
      modulationGain.gain.setTargetAtTime(cents, now, 0.05);
      shimmer.gain.setTargetAtTime(brightness, now, 0.05);
      volume.gain.setTargetAtTime(playing ? gain : 0, now, 0.035);
    },
    close() {
      clearTimeout(suspendTimer);
      return audio.close();
    },
  };
}

const initial: Settings = { ...presets.Drift, volume: 60 };
let settings = initial;
let voice: ReturnType<typeof createVoice> | undefined;
let playing = false;
const play = document.querySelector<HTMLButtonElement>(".play")!;
const error = document.querySelector<HTMLElement>("[role=alert]")!;
const reset = document.querySelector<HTMLButtonElement>("#reset")!;
const group = document.querySelector("[role=group]")!;

const presetsUI = Object.entries(presets).map(([name, values]) => {
  const button = document.createElement("button");
  button.textContent = name;
  button.onclick = () => update({ ...settings, ...values });
  group.append(button);
  return { button, values };
});

const controls = (Object.keys(initial) as (keyof Settings)[]).map((key) => {
  const label = document.createElement("label");
  const output = document.createElement("output");
  const input = document.createElement("input");
  input.type = "range";
  input.setAttribute("aria-label", key);
  input.oninput = () => update({ ...settings, [key]: input.valueAsNumber });
  label.append(key, output, input);
  reset.before(label);
  return { key, output, input };
});

function update(next: Settings) {
  settings = next;
  voice?.set(settings, playing);
  for (const { input, output, key } of controls) {
    input.value = String(settings[key]);
    output.value = settings[key] + "%";
  }
  for (const { button, values } of presetsUI) {
    const active =
      settings.rate === values.rate &&
      settings.depth === values.depth &&
      settings.mix === values.mix;
    button.setAttribute("aria-pressed", String(active));
  }
}

function playback(on: boolean) {
  playing = on;
  voice?.set(settings, on);
  play.classList.toggle("playing", on);
  play.setAttribute("aria-label", on ? "Pause sound" : "Play sound");
}

play.onclick = async () => {
  if (play.getAttribute("aria-busy") === "true") return;
  play.setAttribute("aria-busy", "true");
  try {
    const current = (voice ??= createVoice());
    if (playing) current.pause();
    else await current.play();
    if (current === voice) playback(!playing);
    error.hidden = true;
  } catch {
    error.hidden = false;
  } finally {
    play.removeAttribute("aria-busy");
  }
};

reset.onclick = () => update(initial);
update(initial);
paintWaves(
  document.querySelector("canvas")!,
  () => settings,
  () => (playing ? voice!.level() : 0),
);
window.addEventListener("pagehide", () => {
  playback(false);
  void voice?.close();
  voice = undefined;
});
