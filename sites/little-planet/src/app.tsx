import { useState } from "react";
import {
  Cloud,
  Play,
  Moon,
  Sun,
  CloudRain,
  House,
  RotateCcw,
} from "lucide-react";
import Dialog from "./dialog";
import Island from "./island";
import { horizon } from "./atmosphere";
import { makeRoute, names, places, type Place } from "./trails";

export default function App() {
  const [mode, start] = useState<"home" | "explore" | "play">("home");
  const [round, setRound] = useState(0);
  const [night, toggle] = useState(false);
  const [rain, shower] = useState(false);
  const [route, setRoute] = useState<ReturnType<typeof makeRoute>>([]);
  const [found, setFound] = useState<Place[]>([]);
  const score = found.length;
  const [notice, tell] = useState("");
  const [panel, open] = useState("");
  const [hint, reveal] = useState(false);
  const playing = mode === "play";
  function changeLight() {
    toggle(!night);
    if (playing) tell("");
  }
  function changeRain() {
    shower(!rain);
    if (playing) tell("");
  }
  function begin(next: typeof mode) {
    if (next === "play") setRoute(makeRoute(route[0]?.place));
    start(next);
    setRound((current) => current + 1);
    tell("");
    setFound([]);
    reveal(false);
    open("");
  }
  const step = route[score];
  const won = playing && !step;
  const complete = playing ? won : score === names.length;
  function inspect(place: Place) {
    if (mode === "home" || won) return;
    if (!playing) {
      if (!found.includes(place)) setFound([...found, place]);
      tell(place + " · " + places[place].fact);
      return;
    }
    reveal(false);
    if (step.place !== place) {
      if (score % 2) {
        setFound(found.slice(0, -1));
        tell("Wrong turn. Try this pair again.");
      } else tell("Try another spot. Look for a detail in the clue.");
      return;
    }
    if (step.sky.night !== undefined && step.sky.night !== night) {
      tell(
        step.sky.night
          ? "Right place. Come back after dark."
          : "Right place. Come back in daylight.",
      );
      return;
    }
    if (step.sky.rain !== undefined && step.sky.rain !== rain) {
      tell(
        step.sky.rain
          ? "Right place. Try it in the rain."
          : "Right place. Wait for clear skies.",
      );
      return;
    }
    setFound([...found, place]);
    tell(
      score % 2
        ? "Trail complete. Follow the next pair."
        : "One more stop. A wrong turn restarts this pair.",
    );
  }
  return (
    <main
      className={night ? "night" : ""}
      data-trail={playing ? Math.min(4, Math.floor(score / 2) + 1) : undefined}
    >
      <canvas
        className="horizon"
        ref={horizon}
        width={1600}
        height={260}
        aria-hidden="true"
      />
      <header className="topbar">
        <button
          className="brand flex items-center gap-3"
          onClick={() => begin("home")}
        >
          <Cloud fill="currentColor" />
          Little Planet
        </button>
        <nav>
          <button onClick={() => open("Experiments")}>Experiments</button>
          <button onClick={() => begin("explore")}>World</button>
          <button onClick={() => open("Process")}>Process</button>
          <button onClick={() => open("About")}>About</button>
        </nav>
        <button className="pill" onClick={() => begin("play")}>
          Play <Play size={14} fill="currentColor" />
        </button>
      </header>
      <section className="world">
        <Island
          key={round}
          mode={mode}
          complete={complete}
          night={night}
          rain={rain}
          inspect={inspect}
        />
        {rain && <div className="rain" aria-hidden="true" />}
        <div className="copy">
          {mode === "home" ? (
            <>
              <h1>
                <span>Little</span> <span>Planet</span>
              </h1>
              <p>
                A tiny world of <br />
                interactive experiments.
              </p>
              <button className="pill" onClick={() => begin("explore")}>
                Explore World <Play size={14} fill="currentColor" />
              </button>
            </>
          ) : (
            <>
              <div className="weather flex items-center gap-2">
                <button
                  aria-label="Toggle night"
                  aria-pressed={night}
                  onClick={changeLight}
                >
                  {night ? <Sun /> : <Moon />}
                </button>
                <button
                  aria-label="Toggle rain"
                  aria-pressed={rain}
                  onClick={changeRain}
                >
                  <CloudRain />
                </button>
                <button onClick={() => begin("home")}>
                  <House size={19} /> Home
                </button>
              </div>
              <div className="guide" aria-live="polite">
                <h2>
                  {playing
                    ? won
                      ? "All found!"
                      : "Trail " + (Math.floor(score / 2) + 1)
                    : "Explore"}
                </h2>
                {playing && !won && (
                  <div
                    className="trail-progress"
                    role="progressbar"
                    aria-label="Clues solved"
                    aria-valuenow={score}
                    aria-valuemin={0}
                    aria-valuemax={route.length}
                  >
                    {route.map((_, i) => (
                      <i key={i} data-solved={i < score} />
                    ))}
                  </div>
                )}
                <p>
                  {playing
                    ? won
                      ? "Four trails, eight clues and a rainbow over the falls."
                      : step.clue
                    : notice ||
                      "Tap six places to make a rainbow. Try a rainy day to see the meadow bloom."}
                </p>
                {playing && !won && (
                  <span className="feedback">
                    {hint
                      ? step.hint
                      : notice ||
                        (score % 2
                          ? "Second clue · A miss restarts this pair."
                          : "Two clues per trail. Change the sky as you go.")}
                  </span>
                )}
                {!playing && (
                  <span>
                    {complete
                      ? "Rainbow unlocked!"
                      : `${score} / ${names.length} visited`}
                  </span>
                )}
              </div>
              {playing && !won ? (
                <button
                  className="hint-button"
                  aria-pressed={hint}
                  onClick={() => reveal(!hint)}
                >
                  {hint ? "Hide hint" : "Show hint"}
                </button>
              ) : (
                <button className="pill mt-3" onClick={() => begin("play")}>
                  {won ? (
                    <RotateCcw size={18} />
                  ) : (
                    <Play size={14} fill="currentColor" />
                  )}
                  {won ? "Play again" : "Play a game"}
                </button>
              )}
            </>
          )}
        </div>
      </section>
      {panel && (
        <Dialog title={panel} close={() => open("")}>
          <h2>{panel}</h2>
          {panel === "Experiments" ? (
            <>
              <p>
                Make it rain to grow wildflowers and feed the waterfall. After
                dark, tap the cottage to switch the lamps on or off.
              </p>
              <div className="flex flex-wrap gap-4 mt-6">
                <button className="pill" onClick={changeLight}>
                  {night ? "Sunrise" : "Nightfall"}
                </button>
                <button className="pill" onClick={changeRain}>
                  {rain ? "Clear skies" : "Make it rain"}
                </button>
              </div>
            </>
          ) : (
            <p>
              {panel === "Process"
                ? "The gulls, sheep, sails, smoke and water are drawn over a miniature landscape. Wind, light and rain change how they move."
                : "Follow four trails of two clues each. Change the time and weather, then tap a place. Use the rain button when a clue calls for a shower. A wrong second stop restarts that pair. Completed trails are safe."}
            </p>
          )}
          <button className="underline mt-6" onClick={() => begin("explore")}>
            Explore World →
          </button>
        </Dialog>
      )}
    </main>
  );
}
