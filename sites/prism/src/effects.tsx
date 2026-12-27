import { ETCH } from "./renderer";
import { Box, MousePointer2, RectangleVertical } from "lucide-react";

export function EffectSwitch({
  name,
  enabled,
  toggle,
}: {
  name: string;
  enabled: boolean;
  toggle: () => void;
}) {
  return (
    <button
      className="effect-switch"
      role="switch"
      aria-checked={enabled}
      aria-label={name}
      onClick={toggle}
    >
      <span aria-hidden="true" />
      {name}
    </button>
  );
}

type Controls = {
  finish: number;
  enabled: boolean;
  toggle: () => void;
  change: (mode: number) => void;
  etch: boolean;
  locked?: boolean;
};

export function FinishControls({
  finish,
  enabled,
  toggle,
  change,
  etch,
  locked,
}: Controls) {
  return (
    <div
      role="group"
      aria-label="Card finish"
      inert={locked}
      className="modes flex items-center"
    >
      <EffectSwitch name="Foil" enabled={enabled} toggle={toggle} />
      {["Prism", "Shatter"].map((name, i) => (
        <button
          key={name}
          className="finish"
          aria-pressed={enabled && finish === i}
          onClick={() => change(i)}
        >
          <span className={name.toLowerCase()} />
          {name}
        </button>
      ))}
      {etch && (
        <button
          className="finish"
          aria-pressed={enabled && finish === ETCH}
          onClick={() => change(ETCH)}
        >
          <span className="etch" /> Etch
        </button>
      )}
    </div>
  );
}

export function Effects({
  tilt,
  setTilt,
  playing,
  reveal,
  locked = playing,
  ...controls
}: Controls & {
  tilt?: boolean;
  setTilt?: (tilt: boolean) => void;
  playing: boolean;
  reveal: () => void;
}) {
  return (
    <footer className="flex items-center justify-center">
      {setTilt && (
        <div
          className="card-mode flex items-center"
          role="group"
          aria-label="Card mode"
          inert={playing}
        >
          <button aria-pressed={!tilt} onClick={() => setTilt(false)}>
            <RectangleVertical /> Flat
          </button>
          <button aria-pressed={tilt} onClick={() => setTilt(true)}>
            <Box /> 3D
          </button>
        </div>
      )}
      <p className="hint flex items-center">
        <MousePointer2 />
        {tilt
          ? "Move to tilt · Click to switch cards"
          : controls.enabled
            ? setTilt
              ? "Hover to catch the light"
              : "Move across a card to shift the light"
            : "Matte finish · Foil off"}
      </p>
      <FinishControls {...controls} locked={locked} />
      <button
        className="try-reveal"
        onClick={reveal}
        disabled={playing}
        aria-busy={playing}
      >
        Reveal
      </button>
    </footer>
  );
}
