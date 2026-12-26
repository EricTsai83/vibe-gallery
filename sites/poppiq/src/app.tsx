import { useState } from "react";
import { Search, UserRound, ArrowRight } from "lucide-react";
import Dialog from "./dialog";
import { useBag } from "./bag";
const flavors = ["Strawberry", "Blood Orange", "Lime", "Grape"].map(
  (name, i) => ({
    name,
    price: 18,
    image: "./" + i + ".webp",
    description: [
      "A soft, jammy burst of summer berries.",
      "A ruby citrus kick with a bittersweet finish.",
      "Bright green zest with a clean sour snap.",
      "Juicy purple grapes and a gentle fizz.",
    ][i],
  }),
);
const stockists = [
  ["Brooklyn", "Corner Grocer · 11 Wythe Lane"],
  ["Austin", "Peach Market · 52 Rio Walk"],
  ["Portland", "Good Day · 71 Fir Street"],
];
export default function App() {
  const [panel, open] = useState("");
  const [query, search] = useState("");
  const [chosen, pick] = useState(0);
  const [favorite, save] = useState(() => {
    try {
      return localStorage.getItem("poppiq:favorite");
    } catch {
      return null;
    }
  });
  const bag = useBag(flavors);
  const flavor = flavors[chosen];
  function show(name: string) {
    open(name);
    search("");
  }
  function detail(i: number) {
    pick(i);
    show("Flavor");
  }
  const results = flavors.filter((f) =>
    f.name.toLowerCase().includes(query.toLowerCase()),
  );
  return (
    <main>
      <section className="soda">
        <header className="topbar">
          <a className="brand" href="#">
            Poppiq
          </a>
          <nav>
            <a href="#flavors">Shop</a>
            <a href="#flavors">Flavors</a>
            <a href="#story">Our Story</a>
            <button onClick={() => show("Find Us")}>Find Us</button>
          </nav>
          <div className="tools">
            <button aria-label="Search flavors" onClick={() => show("Search")}>
              <Search />
            </button>
            <button
              aria-label="My favorites"
              onClick={() => show("My favorites")}
            >
              <UserRound />
            </button>
            {bag.trigger}
          </div>
        </header>
        <h1>Poppiq</h1>
        <img
          className="cans"
          src="./hero.webp"
          alt="Poppiq strawberry and blood orange cans splashing into sparkling water"
        />
        <div className="pitch">
          <p>
            Fizzy drinks
            <br />
            with real fruit.
          </p>
          <a className="cta" href="#flavors">
            Shop Now <ArrowRight />
          </a>
        </div>
      </section>
      <section className="p-[5vw] py-20 text-center" id="flavors">
        <h2>Pick your pop!</h2>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-[2vw] mt-12">
          {flavors.map((f, i) => (
            <button key={f.name} className="group" onClick={() => detail(i)}>
              <img
                className="rounded-[15%] group-hover:rotate-3"
                src={f.image}
                alt=""
              />
              <h3 className="mt-5">{f.name}</h3>
              <small>12 cans · $18</small>
            </button>
          ))}
        </div>
      </section>
      <section
        id="story"
        className="grid md:grid-cols-2 items-center bg-[#ef3020] text-white"
      >
        <img src="./1.webp" className="w-full" alt="Blood Orange" />
        <div className="p-[6vw]">
          <h2>Our Story</h2>
          <p className="my-8">
            We started with a crate of blood oranges, a countertop carbonator
            and a very sticky kitchen. Four flavors later, our recipe is still
            simple. Squeezed fruit, sparkling water and a splash of lemon.
          </p>
          <button className="underline" onClick={() => show("Find Us")}>
            Find Us →
          </button>
        </div>
      </section>
      {panel && (
        <Dialog
          key={panel}
          title={panel === "Flavor" ? flavor.name : panel}
          close={() => open("")}
        >
          <h2>{panel === "Flavor" ? flavor.name : panel}</h2>
          {panel === "Flavor" && (
            <>
              <img
                src={flavor.image}
                alt={flavor.name}
                className="max-h-[36vh] mx-auto my-5 rounded-3xl"
              />
              <p>{flavor.description} 12 × 330 ml.</p>
              <button
                className="cta mt-5"
                onClick={() => {
                  bag.add(flavor);
                  open("");
                }}
              >
                Add to bag · $18
              </button>
              <button
                className="block mt-5 underline"
                onClick={() => {
                  const next = favorite === flavor.name ? "" : flavor.name;
                  save(next);
                  try {
                    localStorage.setItem("poppiq:favorite", next);
                  } catch {
                    /* Session only */
                  }
                }}
              >
                {favorite === flavor.name
                  ? "Remove favorite"
                  : "Set as favorite"}
              </button>
            </>
          )}
          {panel === "Search" && (
            <>
              <input
                className="p-3 my-5 w-full border-b"
                type="search"
                placeholder="Search flavors"
                value={query}
                onChange={(e) => search(e.target.value)}
              />
              {results.map((f) => (
                <button
                  className="flex items-center gap-5 my-3"
                  key={f.name}
                  onClick={() => detail(flavors.indexOf(f))}
                >
                  <img src={f.image} alt="" className="rounded-xl size-16" />
                  {f.name}
                </button>
              ))}
              {!results.length && <p>No flavors match.</p>}
            </>
          )}
          {panel === "My favorites" &&
            (favorite && flavors.some((f) => f.name === favorite) ? (
              <button
                className="cta mt-6"
                onClick={() =>
                  detail(flavors.findIndex((f) => f.name === favorite))
                }
              >
                {favorite} →
              </button>
            ) : (
              <p>
                Pick a flavor and set it as your favorite to find it here.{" "}
                <button className="underline" onClick={() => show("Search")}>
                  Choose a flavor
                </button>
              </p>
            ))}
          {panel === "Find Us" && (
            <>
              <p>Sample stockists</p>
              <select
                className="border-b py-3 w-full"
                aria-label="City"
                value={query}
                onChange={(e) => search(e.target.value)}
              >
                <option value="">All cities</option>
                {stockists.map(([city]) => (
                  <option key={city}>{city}</option>
                ))}
              </select>
              {stockists
                .filter(([city]) => !query || city === query)
                .map(([city, store]) => (
                  <p key={city}>
                    {city}
                    <br />
                    {store}
                  </p>
                ))}
            </>
          )}
        </Dialog>
      )}
      {bag.panel}
    </main>
  );
}
