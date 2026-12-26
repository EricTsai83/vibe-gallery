import { useState } from "react";
import {
  Cloud,
  Play,
  Moon,
  Sun,
  CloudRain,
  Check,
  RotateCcw,
} from "lucide-react";
import Dialog from "./dialog";
const places = [
  {
    label: "Windmill",
    x: 38,
    y: 22,
    clue: "Find the four sails that turn above the hill.",
    fact: "The mill catches the wind above the trees. Its sails turn a pair of millstones inside.",
  },
  {
    label: "Sheep",
    x: 42,
    y: 51,
    clue: "Who trims the grass without a mower?",
    fact: "These two woolly gardeners leave the daisies alone.",
  },
  {
    label: "Waterfall",
    x: 69,
    y: 69,
    clue: "Follow the stream to the edge of the island.",
    fact: "Water tumbles into the clouds. Try the rain button to bring it back.",
  },
  {
    label: "Cottage",
    x: 64,
    y: 36,
    clue: "Look for the little red door under the tall tree.",
    fact: "At the end of the path, the baker turns the mill’s flour into bread.",
  },
];
export default function App() {
  const [mode, start] = useState<"home" | "explore" | "play">("home");
  const [night, toggle] = useState(false);
  const [rain, shower] = useState(false);
  const [score, setScore] = useState(0);
  const [notice, tell] = useState("");
  const [panel, open] = useState("");
  const [hint, reveal] = useState(false);
  const playing = mode === "play";
  function begin(next: typeof mode) {
    start(next);
    tell("");
    setScore(0);
    reveal(false);
    open("");
  }
  function inspect(i: number) {
    if (!playing) {
      tell(places[i].label + " · " + places[i].fact);
      return;
    }
    if (score !== i) {
      tell(
        "That’s the " + places[i].label.toLowerCase() + ". Try another spot!",
      );
      return;
    }
    setScore(score + 1);
    tell("Found the " + places[i].label.toLowerCase() + "!");
    reveal(false);
  }
  const won = score === places.length;
  return (
    <main className={night ? "night" : ""}>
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
        <div className="island">
          <img
            src="./hero.webp"
            alt="A floating island with a windmill, cottage, sheep and waterfall"
          />
          {mode !== "home" &&
            !won &&
            places.map((p, i) => (
              <button
                key={p.label}
                className={"spot " + (hint && score === i ? "hint" : "")}
                style={{ left: p.x + "%", top: p.y + "%" }}
                aria-label={p.label}
                disabled={playing && i < score}
                onClick={() => inspect(i)}
              >
                {playing && i < score ? <Check /> : "+"}
              </button>
            ))}
        </div>
        {rain && <div className="rain" aria-hidden="true" />}
        <div className="copy">
          {mode === "home" ? (
            <>
              <h1>
                Little
                <br />
                Planet
              </h1>
              <p>
                A tiny world of
                <br />
                interactive experiments.
              </p>
              <button className="pill" onClick={() => begin("explore")}>
                Explore World <Play size={14} fill="currentColor" />
              </button>
            </>
          ) : (
            <>
              <div className="flex items-center gap-4">
                <button
                  aria-label="Toggle night"
                  aria-pressed={night}
                  onClick={() => toggle(!night)}
                >
                  {night ? <Sun /> : <Moon />}
                </button>
                <button
                  aria-label="Toggle rain"
                  aria-pressed={rain}
                  onClick={() => shower(!rain)}
                >
                  <CloudRain />
                </button>
                <button onClick={() => begin("home")}>Home</button>
              </div>
              <div aria-live="polite">
                <h2>
                  {playing ? (won ? "All found!" : score + " / 4") : "Explore"}
                </h2>
                <p>
                  {playing
                    ? won
                      ? "You found every landmark on Little Planet."
                      : places[score].clue
                    : notice || "Tap a marker to meet the island."}
                </p>
                {playing && !won && <span>{notice}</span>}
              </div>
              {playing && !won ? (
                <button
                  className="underline mt-2"
                  onClick={() => reveal(!hint)}
                >
                  {hint ? "Hide hint" : "Show hint"}
                </button>
              ) : (
                <button className="pill mt-3" onClick={() => begin("play")}>
                  <RotateCcw size={18} />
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
                Change the weather on the island. Combine both settings for a
                rainy night.
              </p>
              <div className="flex flex-wrap gap-4 mt-6">
                <button className="pill" onClick={() => toggle(!night)}>
                  {night ? "Sunrise" : "Nightfall"}
                </button>
                <button className="pill" onClick={() => shower(!rain)}>
                  {rain ? "Clear skies" : "Make it rain"}
                </button>
              </div>
            </>
          ) : (
            <p>
              {panel === "Process"
                ? "Start with a miniature landscape. Place four landmarks on the same square as the artwork, then give each a clue. The markers stay aligned as the island changes size. Rain is drawn with a repeating pattern of fine lines."
                : "A pocket-sized hide-and-seek game. Choose Play and follow the clues in order, or explore at your own pace. Each round has four stops and no time limit."}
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
