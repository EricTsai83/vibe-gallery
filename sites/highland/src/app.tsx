import { useEffect, useState } from "react";
import { ArrowDown, Bookmark, Search } from "lucide-react";
import Dialog from "./dialog";
const entries = [
  [
    "The long way to Seceda",
    "Journeys",
    "Dolomites · 12 km",
    "The last cable car had barely left when the whole ridge changed colour. Below us the grass went gold, and a flock of sheep crossed the path single file. We sat on our packs until the bells faded.",
    "The map showed two ways back. We followed the wider track past the hay barns, stopping to watch the first lights come on in the valley. It took an extra hour. I remember every turn.",
  ],
  [
    "First light above the clouds",
    "Journal",
    "Cadini · Field notes",
    "Our headlamps picked out only the next few stones. Then a bright seam opened in the east and the trail appeared, a thread running along the spine of the mountain.",
    "I had carried three lenses up the ridge. For the best ten minutes I left them in the bag and watched the shadow of each peak slip down its neighbour.",
  ],
  [
    "The lake beyond the pines",
    "Journeys",
    "Lake Carezza · 5 km",
    "A flash of green between two trunks was our first sight of the water. We took the path clockwise, watching the reflection of the Latemar break apart with each passing breeze.",
    "The busiest part was by the road. At the far side the trail turned to soft needles. We unfolded our jackets on a bench and ate pears from the market in Bolzano.",
  ],
  [
    "What stays in my daypack",
    "Guides",
    "Packing · Field notes",
    "At the end of a walk I empty everything onto the kitchen table. Wet layers go over a chair. The map goes under a stack of books to flatten. Then I write down what I reached for most.",
    "A small side pocket holds a pencil, folded route notes and a piece of fruit. The camera rides high against my back. A dry pair of socks lives in its own bag at the bottom, waiting for the train home.",
  ],
];
export default function App() {
  const [filter, choose] = useState("All");
  const [query, search] = useState("");
  const [article, read] = useState<number>();
  const [saved, save] = useState<number[]>(() => {
    try {
      return entries
        .map((_, i) => i)
        .filter((i) => localStorage.getItem("highland:" + i) === "1");
    } catch {
      return [];
    }
  });
  useEffect(() => {
    try {
      entries.forEach((_, i) =>
        localStorage.setItem("highland:" + i, saved.includes(i) ? "1" : "0"),
      );
    } catch {
      /* Session only */
    }
  }, [saved]);
  function select(name: string) {
    choose(name);
    search("");
  }
  const displayed = entries
    .map((_, i) => i)
    .filter(
      (i) =>
        (filter === "All" ||
          (filter === "Saved"
            ? saved.includes(i)
            : entries[i][1] === filter)) &&
        entries[i].join(" ").toLowerCase().includes(query.trim().toLowerCase()),
    );
  return (
    <main>
      <section className="vista">
        <header className="topbar">
          <a className="brand mr-auto" href="#">
            Highland
          </a>
          <nav>
            {["Journeys", "Guides", "Journal"].map((n) => (
              <a key={n} href="#stories" onClick={() => select(n)}>
                {n}
              </a>
            ))}
            <a href="#about">About</a>
          </nav>
          <div className="tools">
            <button
              aria-label="Search stories"
              onClick={() => {
                select("All");
                document.getElementById("search")?.focus();
              }}
            >
              <Search />
            </button>
          </div>
        </header>
        <h1>Highland</h1>
        <p>A hiking journal</p>
        <a href="#stories" aria-label="Explore stories" className="down">
          <ArrowDown size={56} strokeWidth={1.3} />
        </a>
      </section>
      <section id="stories" className="px-[6vw] py-20">
        <h2>From the trail</h2>
        <div className="flex flex-wrap gap-x-5 gap-y-3 my-9">
          {["All", "Journeys", "Guides", "Journal", "Saved"].map((n) => (
            <button
              className="aria-pressed:underline underline-offset-8"
              aria-pressed={filter === n}
              key={n}
              onClick={() => select(n)}
            >
              {n}
            </button>
          ))}
          <input
            id="search"
            value={query}
            onChange={(e) => search(e.target.value)}
            type="search"
            placeholder="Search the journal"
            className="border-b md:ml-auto p-1"
          />
        </div>
        <div className="grid sm:grid-cols-2 gap-[5vw]">
          {displayed.map((i) => (
            <article key={i}>
              <button
                className="w-full overflow-hidden"
                onClick={() => read(i)}
              >
                <img
                  loading="lazy"
                  className="aspect-[5/4] w-full object-cover hover:scale-105"
                  src={"./" + i + ".webp"}
                  alt={entries[i][0]}
                />
              </button>
              <div className="flex items-center justify-between mt-4">
                <small>{entries[i][2]}</small>
                <button
                  aria-label={"Save " + entries[i][0]}
                  aria-pressed={saved.includes(i)}
                  onClick={() =>
                    save(
                      saved.includes(i)
                        ? saved.filter((k) => k !== i)
                        : [...saved, i],
                    )
                  }
                >
                  <Bookmark
                    fill={saved.includes(i) ? "currentColor" : "none"}
                  />
                </button>
              </div>
              <button className="headline" onClick={() => read(i)}>
                {entries[i][0]}
              </button>
            </article>
          ))}
        </div>
        {!displayed.length && (
          <p>
            {filter === "Saved" && !saved.length
              ? "Bookmark a story to keep it here."
              : "No stories found."}{" "}
            <button className="underline" onClick={() => select("All")}>
              See all stories
            </button>
          </p>
        )}
      </section>
      <footer
        id="about"
        className="flex flex-wrap gap-6 justify-between p-[6vw] bg-[#253b2c] text-white"
      >
        <a className="brand" href="#">
          Highland ↑
        </a>
        <p className="max-w-md text-lg">
          An independent journal of walks through the Alps. Written on the
          trail, edited on the train home. New essays each season.
        </p>
      </footer>
      {article !== undefined && (
        <Dialog
          title={entries[article][0]}
          key={article}
          close={() => read(undefined)}
        >
          <small>{entries[article][2]}</small>
          <h2 className="mt-3">{entries[article][0]}</h2>
          <img
            className="aspect-video w-full object-cover mt-6"
            src={"./" + article + ".webp"}
            alt=""
          />
          {entries[article].slice(3).map((p) => (
            <p key={p}>{p}</p>
          ))}
          <button
            className="mt-7 underline"
            onClick={() => read((article + 1) % entries.length)}
          >
            Next story →
          </button>
        </Dialog>
      )}
    </main>
  );
}
