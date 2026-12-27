import { useRef, useSyncExternalStore } from "react";
import { CircleHelp, Hand, MousePointer2, X } from "lucide-react";
import { ETCH, MATTE } from "./renderer";
import { cards } from "./print";

export const characters = [
  { name: "Hisoka", portrait: "hisoka", series: "Hunter × Hunter" },
  { name: "Frieza", portrait: "frieza-gold", series: "Dragon Ball" },
] as const;
const reduced = matchMedia("(prefers-reduced-motion: reduce)");
function listen(callback: () => void) {
  reduced.addEventListener("change", callback);
  return () => reduced.removeEventListener("change", callback);
}

type Character = (typeof cards)[number]["name"];
type Props = {
  card: (typeof cards)[number];
  select: (name: Character) => void;
  tilt: boolean;
  finish: number;
  oneCard: boolean;
  blocked: boolean;
};

export function Archive({
  card,
  select,
  tilt,
  finish,
  oneCard,
  blocked,
}: Props) {
  const character = card.name;
  const still = useSyncExternalStore(listen, () => reduced.matches);
  const index = characters.findIndex((item) => item.name === character);
  const { series, portrait } = characters[index];
  const coating = finish === 1 ? "shards of light" : "a rainbow reflection";
  const detail = {
    spade: "The gold spade matches the card in Hisoka’s hand.",
    heart: "Fine threads form a hidden heart. Try Etch to bring it into view.",
    star: "A gold star echoes the exploding planet behind Frieza.",
    vortex: "A silver vortex mirrors the energy swirling above Frieza’s hand.",
  }[card.symbol];
  const action = oneCard ? "switch editions" : "swap the cards";
  function hint(touch: boolean) {
    if (blocked) return "Retry the print to restore the card effects.";
    if (tilt) {
      const tap = touch ? "Tap" : "Click";
      return still
        ? `${tap} to ${action}. Reduced motion.`
        : `${touch ? "Drag" : "Move"} to tilt. ${tap} to ${action}.`;
    }
    if (finish === ETCH)
      return oneCard
        ? `UR selected. ${touch ? "Drag" : "Move"} along the engraved edges.`
        : "Etch lights the UR edges. The SSR keeps its rainbow foil.";
    if (finish === MATTE) return "No foil. Choose a finish to add light.";
    return `${touch ? "Drag" : "Move"} across ${oneCard || touch ? "the" : "a"} card for ${coating}.`;
  }
  return (
    <>
      <div className="mural" aria-hidden="true">
        <div style={{ backgroundImage: `url(./thumbs/${portrait}.webp)` }} />
      </div>
      <div className="identity">
        <div className="series">{oneCard ? card.series : series}</div>
        <h2>{character}</h2>
        <p className="edition-note">
          {oneCard
            ? detail
            : "Compare the gold-framed SSR with the rainbow-framed UR."}
        </p>
        <div className="guidance" role="status">
          <span className="pointer-tip">
            <MousePointer2 />
            {hint(false)}
          </span>
          <span className="touch-tip">
            <Hand />
            {hint(true)}
          </span>
        </div>
        <div className="roster">
          <div className="roster-label">
            Character{" "}
            <span>
              {oneCard ? `${card.rarity} edition` : `0${index + 1} / 02`}
            </span>
          </div>
          <div className="characters" role="group" aria-label="Character">
            {characters.map(({ name, portrait }) => (
              <button
                key={name}
                className={name.toLowerCase()}
                aria-pressed={character === name}
                onClick={() => select(name)}
              >
                <span
                  className="portrait"
                  style={{ backgroundImage: `url(./thumbs/${portrait}.webp)` }}
                />
                {name.toUpperCase()}
              </button>
            ))}
          </div>
        </div>
      </div>
    </>
  );
}

export function Guide() {
  const dialog = useRef<HTMLDialogElement>(null);
  return (
    <>
      <button
        aria-label="How to use the archive"
        title="How to use the archive"
        onClick={() => dialog.current?.showModal()}
      >
        <CircleHelp />
      </button>
      <dialog
        ref={dialog}
        aria-labelledby="guide-heading"
        onClick={(e) => {
          if (e.target === dialog.current) dialog.current.close();
        }}
      >
        <div className="guide">
          <div className="flex items-center justify-between">
            <h2 id="guide-heading">Holo Archive</h2>
            <button
              aria-label="Close guide"
              onClick={() => dialog.current?.close()}
            >
              <X />
            </button>
          </div>
          <h3>Explore two editions</h3>
          <p>
            Use the side arrows to switch editions instantly. Reveal plays a
            light transition to the named edition. In a 3D pair it swaps both
            cards. Reduced motion skips the transition.
          </p>
          <h3>Try the light</h3>
          <p>
            Drag across the print. Prism casts a rainbow and Shatter splits it
            into facets. Etch lights the UR engraving. On a single SSR it
            switches to UR. Choose None for a matte print.
          </p>
          <h3>Save your print</h3>
          <p>
            Check the details at 2×. Save downloads a 1060 × 1484 PNG with your
            finish. Flat mode remembers the last light position.
          </p>
          <h3>Create in Studio</h3>
          <p>
            Upload an image, frame it and add text. Your first visit starts with
            this finish. Export before reloading to keep your work.
          </p>
          <h3>Keyboard</h3>
          <p>
            <kbd>←</kbd> <kbd>→</kbd> Browse characters or single cards
            <br />
            <kbd>Enter</kbd> Switch a focused 3D card
            <br />
            <kbd>Esc</kbd> Close this guide or leave inspection
          </p>
        </div>
      </dialog>
    </>
  );
}
