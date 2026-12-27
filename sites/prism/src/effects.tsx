import { ETCH } from "./renderer";
import { MousePointer2 } from "lucide-react";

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

export function Effects({
  finish,
  playing,
  hasUR,
  enabled,
  toggle,
  change,
  reveal,
  locked = playing,
}: {
  finish: number;
  playing: boolean;
  hasUR: boolean;
  enabled: boolean;
  toggle: () => void;
  change: (mode: number) => void;
  reveal: () => void;
  locked?: boolean;
}) {
  return (
    <footer className="flex items-center justify-center">
      <p className="hint flex items-center">
        <MousePointer2 />
        {enabled
          ? "Move across a card to shift the light"
          : "Matte finish · Foil off"}
      </p>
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
        {hasUR && (
          <button
            className="finish"
            aria-pressed={enabled && finish === ETCH}
            onClick={() => change(ETCH)}
            title="UR only"
          >
            <span className="etch" /> Etch
          </button>
        )}
      </div>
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
