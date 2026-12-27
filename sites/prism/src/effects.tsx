import { ETCH, MATTE } from "./renderer";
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
  change: (mode: number) => void;
  etch?: boolean;
  locked?: boolean;
};

export function FinishControls({ finish, change, etch, locked }: Controls) {
  function option(name: string, mode: number) {
    const switchToUR = mode === ETCH && etch === false;
    return (
      <button
        aria-label={switchToUR ? "Etch on UR" : undefined}
        title={
          switchToUR
            ? "Switch to the UR edition and light up the engraving"
            : undefined
        }
        className="finish"
        aria-pressed={finish === mode}
        onClick={() => change(mode)}
      >
        <span className={name.toLowerCase()} />
        {name}
        {mode === ETCH && etch !== undefined && (
          <sup aria-hidden="true">UR</sup>
        )}
      </button>
    );
  }

  return (
    <div
      role="group"
      aria-label="Card finish"
      inert={locked}
      className="modes flex items-center"
    >
      {option("None", MATTE)}
      {option("Prism", 0)}
      {option("Shatter", 1)}
      {option("Etch", ETCH)}
    </div>
  );
}

export function Effects({
  tilt,
  setTilt,
  target,
  blocked,
  playing,
  reveal,
  locked = playing,
  ...controls
}: Controls & {
  tilt?: boolean;
  target?: string;
  blocked?: boolean;
  setTilt?: (tilt: boolean) => void;
  playing: boolean;
  reveal: () => void;
}) {
  return (
    <footer className="flex items-center justify-center">
      {setTilt && <span className="setting">View</span>}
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
      {!setTilt && (
        <p className="hint flex items-center">
          <MousePointer2 />
          {controls.finish !== MATTE
            ? "Move across a card to shift the light"
            : "Matte finish"}
        </p>
      )}
      {setTilt && <span className="setting">Finish</span>}
      <FinishControls {...controls} locked={locked} />
      <div className="reveal-action">
        <button
          aria-describedby={target ? "destination" : undefined}
          className="try-reveal"
          onClick={reveal}
          disabled={playing || blocked}
          aria-busy={playing}
        >
          Reveal
        </button>
        {target && (
          <span className="destination" id="destination">
            {target}
          </span>
        )}
      </div>
    </footer>
  );
}
