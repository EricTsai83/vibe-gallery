import { useState } from "react";
import { Search, ArrowUpRight } from "lucide-react";
import { useBag } from "./bag";
import Dialog from "./dialog";

const pieces = [
  {
    name: "Moss lounge chair",
    price: 1280,
    category: "Seating",
    detail:
      "Olive wool bouclé over a kiln-dried beech frame. The wide seat curls gently around you.",
    size: "92 × 84 × 71",
  },
  {
    name: "Oval coffee table",
    price: 740,
    category: "Tables",
    detail:
      "A solid white oak top and two turned legs. Finished by hand with a clear hard wax oil.",
    size: "118 × 58 × 32",
  },
  {
    name: "Cloud floor lamp",
    price: 360,
    category: "Lighting",
    detail:
      "Layers of mulberry paper soften the light around a slender bamboo spine.",
    size: "42 × 42 × 128",
  },
  {
    name: "Dune sofa",
    price: 2450,
    category: "Seating",
    detail:
      "Two deep cushions in a removable oatmeal linen cover, raised on short oak feet.",
    size: "184 × 88 × 76",
  },
].map((p, i) => ({ ...p, image: "./" + i + ".webp" }));
export default function App() {
  const bag = useBag(pieces);
  const [filter, choose] = useState("All");
  const [query, search] = useState("");
  const [selected, set] = useState<(typeof pieces)[number]>();
  const [journal, read] = useState(false);
  const results = pieces.filter(
    (p) =>
      (filter === "All" || filter === p.category) &&
      [p.name, p.detail, p.category]
        .join(" ")
        .toLowerCase()
        .includes(query.toLowerCase().trim()),
  );
  function browse() {
    choose("All");
    search("");
  }
  return (
    <main>
      <section className="hero">
        <header className="topbar">
          <a className="logo" href="#">
            Noma
          </a>
          <nav>
            <a href="#shop" onClick={browse}>
              Shop
            </a>
            <a
              href="#shop"
              onClick={() => {
                choose("Seating");
                search("");
              }}
            >
              Collections
            </a>
            <a href="#about">About</a>
            <button onClick={() => read(true)}>Journal</button>
          </nav>
          <div className="tools">
            <button
              aria-label="Search furniture"
              onClick={() => {
                browse();
                document.getElementById("find")?.focus();
              }}
            >
              <Search />
            </button>
            {bag.trigger}
          </div>
        </header>
        <div className="intro">
          <h1>
            Quiet
            <br />
            Living
          </h1>
          <p>
            Timeless furniture for
            <br />
            calmer spaces.
          </p>
          <a href="#shop" className="cta" onClick={browse}>
            Shop
          </a>
        </div>
      </section>
      <section className="p-[5vw] py-20" id="shop">
        <h2>Collections</h2>
        <div className="flex flex-wrap items-center gap-5 mt-8 mb-10">
          {["All", "Seating", "Tables", "Lighting"].map((f) => (
            <button
              key={f}
              aria-pressed={filter === f}
              className="aria-pressed:underline underline-offset-8"
              onClick={() => choose(f)}
            >
              {f}
            </button>
          ))}
          <label className="flex items-center border-b sm:ml-auto">
            <Search size={17} />
            <input
              type="search"
              id="find"
              placeholder="Search furniture"
              className="p-2"
              value={query}
              onChange={(e) => search(e.target.value)}
            />
          </label>
        </div>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-5">
          {results.map((p) => (
            <button
              className="text-left group"
              onClick={() => set(p)}
              key={p.name}
            >
              <div className="overflow-hidden">
                <img className="group-hover:scale-105" src={p.image} alt="" />
              </div>
              <h3 className="mt-4">{p.name}</h3>${p.price}
            </button>
          ))}
        </div>
        {!results.length && (
          <button onClick={browse}>
            No matching pieces. <u>Clear filters</u>
          </button>
        )}
      </section>
      <section
        id="about"
        className="grid md:grid-cols-2 items-center bg-[#33301d] text-[#fff8ed]"
      >
        <img
          src="./3.webp"
          alt="Dune sofa in natural light"
          className="w-full"
        />
        <div className="p-[7vw]">
          <h2>
            Made for
            <br />
            slow days.
          </h2>
          <p className="my-8 text-lg">
            Noma is a small furniture studio working with local joiners and
            upholsterers. We choose natural materials for the way they change
            with everyday use.
          </p>
          <button className="flex gap-3 border-b" onClick={() => read(true)}>
            From the journal <ArrowUpRight />
          </button>
        </div>
      </section>
      {selected && (
        <Dialog title={selected.name} close={() => set(undefined)}>
          <h2>{selected.name}</h2>
          <img
            className="mt-5 max-h-[40vh] w-full object-cover"
            src={selected.image}
            alt={selected.name}
          />
          <p>{selected.detail}</p>
          <p>W × D × H · {selected.size} cm</p>
          <button
            className="cta mt-6"
            onClick={() => {
              bag.add(selected);
              set(undefined);
            }}
          >
            Add to bag · ${selected.price}
          </button>
        </Dialog>
      )}
      {journal && (
        <Dialog title="Journal" close={() => read(false)}>
          <h2>A chair by the window</h2>
          <p>Journal No. 01 · At home</p>
          <img
            className="my-5"
            alt="Moss in the afternoon sun"
            src="./hero.webp"
          />
          <p>
            We spent a week moving a chair around the studio. In the morning it
            sat by the east window. By three it was halfway across the room,
            following a stripe of sun.
          </p>
          <p>
            Try turning a reading chair a quarter turn away from the glass. The
            light falls across the page, and the view is still there when you
            look up. Leave a little space for a low table and a cup.
          </p>
        </Dialog>
      )}
      {bag.panel}
    </main>
  );
}
