import { createRoot } from "react-dom/client";
import {
  lazy,
  Suspense,
  useEffectEvent,
  useEffect,
  useRef,
  useState,
} from "react";
import { PenTool, ChevronLeft, Maximize, Minimize } from "lucide-react";
import { cards } from "./print";
import { Collection, otherEdition, initialLights } from "./collection";
import { ETCH, MATTE } from "./renderer";
import { Effects } from "./effects";
import type { Setup } from "./studio";
import { Archive, characters, Guide } from "./archive";
import "./style.css";
import "./archive.css";

const Studio = lazy(() => import("./studio"));
type View = "demo" | "reveal" | "studio";
const narrow = window.matchMedia("(max-width: 720px)");

const params = new URLSearchParams(location.search);
const start = cards.findIndex((card) => card.id === params.get("card"));
const initialScene = cards.findIndex(
  (card) => card.name.toLowerCase() === params.get("scene"),
);

function App() {
  const [finish, setFinish] = useState(0);
  const [current, setCurrent] = useState(
    start >= 0 ? start : Math.max(0, initialScene),
  );
  const [single, setInspecting] = useState(start >= 0);
  const [tilt, setTilt] = useState(params.get("mode") === "3d");
  const [playing, setPlaying] = useState(false);
  const [blocked, setBlocked] = useState(false);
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
    finish: MATTE,
  });
  const visitedStudio = useRef(inStudioOrReveal);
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
        : cards.findIndex(
            (card) =>
              card.name === name &&
              (!oneCard || activeFinish !== ETCH || card.rarity === "UR"),
          ),
    );
  }

  const keys = useEffectEvent((e: KeyboardEvent) => {
    if (e.isComposing || document.querySelector("dialog[open]")) return;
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
            {view === "reveal"
              ? "Preview"
              : editing
                ? "Studio"
                : "Holo Archive"}
          </span>
        </h1>
        <div className="actions flex items-center">
          {!inStudioOrReveal && <Guide />}
          <a
            title={editing ? "Return to the archive" : "Design your own card"}
            href={
              editing ? `?${tilt ? "mode=3d&" : ""}${link}=${slug}` : "?studio"
            }
            className="view-link"
            onClick={(e) => {
              if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
              e.preventDefault();
              setPlaying(false);
              if (!visitedStudio.current) {
                updateSetup({ finish: activeFinish });
                visitedStudio.current = true;
              }
              setView(editing ? "demo" : "studio");
            }}
          >
            {editing ? <ChevronLeft /> : <PenTool />}
            {editing ? (
              "Archive"
            ) : (
              <>
                {!inStudioOrReveal && (
                  <span className="create-label">Create in </span>
                )}
                Studio
              </>
            )}
          </a>
          {compact ? (
            <span className="mobile-save" ref={setSaveSlot} />
          ) : (
            document.fullscreenEnabled && (
              <button
                aria-label={full ? "Exit fullscreen" : "Fullscreen"}
                title={full ? "Exit fullscreen" : "Fullscreen"}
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
          <Archive
            blocked={blocked}
            card={cards[current]}
            select={selectCharacter}
            finish={activeFinish}
            tilt={tilt}
            oneCard={oneCard}
          />
          <Collection
            current={current}
            tilt={tilt}
            reveal={revealEdition}
            onBlocked={setBlocked}
            playing={playing}
            single={single}
            oneCard={oneCard}
            mode={activeFinish}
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
            blocked={blocked}
            target={
              tilt && !oneCard
                ? "Swap editions"
                : oneCard && cards[current].rarity === "UR"
                  ? "Gold SSR"
                  : "Silver UR"
            }
            tilt={tilt}
            setTilt={setTilt}
            playing={playing}
            finish={activeFinish}
            etch={hasUR}
            change={(mode) => {
              if (mode === ETCH && !hasUR) cycleEdition();
              setFinish(mode);
            }}
            reveal={revealEdition}
          />
        </>
      )}
    </main>
  );
}
createRoot(document.getElementById("root")!).render(<App />);
