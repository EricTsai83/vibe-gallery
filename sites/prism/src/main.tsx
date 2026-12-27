import { createRoot } from "react-dom/client";
import {
  lazy,
  Suspense,
  useEffectEvent,
  useEffect,
  useRef,
  useState,
} from "react";
import {
  SlidersHorizontal,
  ChevronLeft,
  Maximize,
  Minimize,
  X,
} from "lucide-react";
import { cards } from "./print";
import { Collection, otherEdition, initialLights } from "./collection";
import { ETCH } from "./renderer";
import { Effects } from "./effects";
import type { Setup } from "./studio";
import "./style.css";

const Studio = lazy(() => import("./studio"));
type View = "demo" | "reveal" | "studio";
const narrow = window.matchMedia("(max-width: 720px)");

const characters = [
  { name: "Hisoka", portrait: "hisoka" },
  { name: "Frieza", portrait: "frieza-gold" },
] as const;
const params = new URLSearchParams(location.search);
const start = cards.findIndex((card) => card.id === params.get("card"));
const initialScene = cards.findIndex(
  (card) => card.name.toLowerCase() === params.get("scene"),
);

function App() {
  const [finish, setFinish] = useState(0);
  const [foil, setFoil] = useState(true);
  const [current, setCurrent] = useState(
    start >= 0 ? start : Math.max(0, initialScene),
  );
  const [single, setInspecting] = useState(start >= 0);
  const [tilt, setTilt] = useState(params.get("mode") === "3d");
  const [playing, setPlaying] = useState(false);
  const [compact, setCompact] = useState(narrow.matches);
  const oneCard = single || compact;
  const character = cards[current].name;
  const hasUR = playing || !oneCard || cards[current].rarity === "UR";
  const activeFinish = !hasUR && finish === ETCH ? 0 : finish;
  const [view, setView] = useState<View>(
    params.has("studio") || params.has("lab")
      ? "studio"
      : params.has("reveal")
        ? "reveal"
        : "demo",
  );
  const editing = view === "studio";
  const inStudioOrReveal = view !== "demo";
  const [setup, setSetup] = useState<Setup>({
    gold: true,
    animate: true,
    foil: false,
    finish: 0,
  });
  const gold = inStudioOrReveal ? setup.gold : character === "Frieza";
  const [saveSlot, setSaveSlot] = useState<HTMLSpanElement | null>(null);
  const [full, setFull] = useState(false);
  const lightsRef = useRef(initialLights.slice());

  const studioLights = useRef([
    { x: 0.25, y: 0.52 },
    { x: 0.72, y: 0.65 },
  ]);

  function updateSetup(patch: Partial<Setup>) {
    setSetup((old) => ({ ...old, ...patch }));
  }

  function backToCollection() {
    setPlaying(false);
    setInspecting(false);
  }

  function cycleEdition() {
    setCurrent(otherEdition);
    setPlaying(false);
    if (oneCard) setInspecting(true);
  }

  function revealEdition() {
    if (playing) return;
    // Flat Reveal opens one print. In a 3D pair both slots change in place.
    const from =
      !tilt && !oneCard && cards[current].rarity === "UR"
        ? otherEdition(current)
        : current;
    if (!tilt || oneCard) setInspecting(true);
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setCurrent(otherEdition(from));
      return;
    }
    setCurrent(from);
    setPlaying(true);
  }

  const link = single ? "card" : "scene";
  const slug = single ? cards[current].id : character.toLowerCase();
  useEffect(() => {
    const url = new URL(location.href);
    for (const key of ["lab", "studio", "reveal", "card", "scene"])
      url.searchParams.delete(key);
    if (tilt && !inStudioOrReveal) url.searchParams.set("mode", "3d");
    else if (url.searchParams.get("mode") === "3d")
      url.searchParams.delete("mode");
    if (inStudioOrReveal) url.searchParams.set(view, "");
    else url.searchParams.set(link, slug);
    if (url.href !== location.href)
      history.replaceState(history.state, "", url);
  }, [link, slug, view, inStudioOrReveal, tilt]);

  function selectCharacter(name: (typeof cards)[number]["name"]) {
    setPlaying(false);
    setCurrent((index) =>
      cards[index].name === name
        ? index
        : cards.findIndex((card) => card.name === name),
    );
  }

  const keys = useEffectEvent((e: KeyboardEvent) => {
    if (e.isComposing) return;
    if (e.key === "Escape") {
      if (view === "reveal" && setup.result) setView("studio");
      else if (inStudioOrReveal) setView("demo");
      else backToCollection();
    }
    if (inStudioOrReveal || e.target instanceof HTMLInputElement) return;
    if (
      e.altKey ||
      e.ctrlKey ||
      e.metaKey ||
      (e.key !== "ArrowLeft" && e.key !== "ArrowRight")
    )
      return;
    e.preventDefault();
    const step = e.key === "ArrowLeft" ? -1 : 1;
    const target = e.target;
    if (target instanceof HTMLButtonElement && target.closest(".characters")) {
      const options = Array.from(
        target.parentElement!.querySelectorAll("button"),
      );
      const next =
        options[
          (options.indexOf(target) + step + options.length) % options.length
        ];
      next.focus();
      next.click();
    } else if (oneCard) {
      cycleEdition();
    } else {
      const index = characters.findIndex((item) => item.name === character);
      selectCharacter(
        characters[(index + step + characters.length) % characters.length].name,
      );
    }
  });

  useEffect(() => {
    function resize() {
      setCompact(narrow.matches);
    }
    narrow.addEventListener("change", resize);
    function fullscreen() {
      setFull(!!document.fullscreenElement);
    }
    document.addEventListener("fullscreenchange", fullscreen);
    window.addEventListener("keydown", keys);
    return () => {
      document.removeEventListener("fullscreenchange", fullscreen);
      window.removeEventListener("keydown", keys);
      narrow.removeEventListener("change", resize);
    };
  }, []);
  return (
    <main
      className={
        (window.top !== window.self ? "embedded " : "") +
        (editing
          ? "editor-view"
          : inStudioOrReveal
            ? "transition-view"
            : "demo")
      }
      data-tone={gold ? "gold" : "rose"}
    >
      <header className="flex items-center justify-between">
        <h1 className="flex items-center">
          <img src="./badass.svg" alt="Badass" width="136" height="31" />
          <span className="view-name" aria-hidden="true">
            {view === "reveal" ? "Preview" : editing ? "Studio" : "Demo"}
          </span>
        </h1>
        {!inStudioOrReveal && (
          <div className="characters" role="group" aria-label="Character">
            {characters.map(({ name, portrait }) => (
              <button
                key={name}
                className={name.toLowerCase()}
                aria-pressed={character === name}
                onClick={() => selectCharacter(name)}
              >
                <span
                  className="portrait"
                  style={{ backgroundImage: `url(./thumbs/${portrait}.webp)` }}
                />
                {name.toUpperCase()}
              </button>
            ))}
          </div>
        )}
        <div className="actions flex items-center">
          <a
            href={
              editing ? `?${tilt ? "mode=3d&" : ""}${link}=${slug}` : "?studio"
            }
            className="view-link"
            onClick={(e) => {
              if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
              e.preventDefault();
              setPlaying(false);
              setView(editing ? "demo" : "studio");
            }}
          >
            {editing ? <ChevronLeft /> : <SlidersHorizontal />}
            {editing ? "Demo" : "Studio"}
          </a>
          {compact ? (
            <span className="mobile-save" ref={setSaveSlot} />
          ) : single && !inStudioOrReveal ? (
            <button aria-label="Back to collection" onClick={backToCollection}>
              <X />
            </button>
          ) : (
            document.fullscreenEnabled && (
              <button
                aria-label={full ? "Exit fullscreen" : "Fullscreen"}
                title="Fullscreen"
                onClick={() =>
                  full
                    ? document.exitFullscreen()
                    : document.documentElement.requestFullscreen()
                }
              >
                {full ? <Minimize /> : <Maximize />}
              </button>
            )
          )}
        </div>
      </header>
      {inStudioOrReveal ? (
        <Suspense
          fallback={
            <p className="loading" role="status">
              Loading preview…
            </p>
          }
        >
          <Studio
            key={view}
            setup={setup}
            update={updateSetup}
            editing={editing}
            saveSlot={compact ? saveSlot : null}
            preview={() => setView("reveal")}
            compact={compact}
            lightsRef={studioLights}
          />
        </Suspense>
      ) : (
        <>
          <Collection
            current={current}
            tilt={tilt}
            reveal={revealEdition}
            playing={playing}
            single={single}
            oneCard={oneCard}
            mode={foil ? activeFinish : 2}
            lightsRef={lightsRef}
            cycle={cycleEdition}
            saveSlot={compact ? saveSlot : null}
            inspect={(index) => {
              setCurrent(index);
              if (single) backToCollection();
              else setInspecting(true);
            }}
          />
          <Effects
            tilt={tilt}
            setTilt={setTilt}
            playing={playing}
            finish={activeFinish}
            etch={hasUR}
            enabled={foil}
            toggle={() => setFoil(!foil)}
            change={(next) => {
              setFinish(next);
              setFoil(true);
            }}
            reveal={revealEdition}
          />
        </>
      )}
    </main>
  );
}
createRoot(document.getElementById("root")!).render(<App />);
