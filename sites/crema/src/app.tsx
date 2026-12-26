import { useState } from "react";
import { ArrowRight, Search } from "lucide-react";
import { useBag } from "./bag";
import Dialog from "./dialog";
const stories = [
  [
    "The standing room",
    "Culture",
    "A morning at the bar in Rome",
    "The bar occupies a wedge of pavement between a newsstand and a florist. At seven the first customers are already here, helmets dangling from their wrists.",
    "Nobody asks for an espresso. Un caffè is enough. A coin lands on the counter, a cup slides across the marble, and two neighbours pick up a conversation they left unfinished yesterday.",
  ],
  [
    "The kitchen moka",
    "Recipes",
    "A slow start for two",
    "For a three-cup moka pot, use 15 g of medium-fine ground coffee and enough water to reach just below the valve. Level the grounds in the basket without pressing.",
    "Assemble the pot and brew over low heat. Once the stream turns pale, take the pot off the heat. Stir the coffee in the upper chamber before sharing it between two warm cups.",
  ],
  [
    "Hands behind the bar",
    "Culture",
    "In conversation with Luca",
    "Luca recognises the morning regulars by their orders. A glass of water first for the tailor. A long coffee for the nurse coming off shift. A warm cup for the bookseller.",
    "The busiest hour is also his favourite. He says he can tell how the day will go by the sound of the first spoon hitting a saucer.",
  ],
  [
    "Orange peel espresso",
    "Recipes",
    "A citrus finish",
    "Pull a double espresso into a small ceramic cup. Cut a narrow strip of orange peel, leaving the bitter white pith behind.",
    "Twist the peel over the surface to release the oil and brush the rim with the orange side. Serve immediately with the peel on the saucer.",
  ],
];
const products = [
  { name: "Crema No. 14", price: 22, image: "./0.webp" },
  { name: "Terracotta cup", price: 32, image: "./3.webp" },
];
export default function App() {
  const [filter, choose] = useState("Magazine");
  const [index, read] = useState<number>();
  const [finding, find] = useState(false);
  const [query, search] = useState("");
  const bag = useBag(products);
  return (
    <main>
      <header className="topbar">
        <a href="#" className="brand">
          Crema
        </a>
        <nav>
          {["Magazine", "Culture", "Recipes"].map((n) => (
            <a key={n} href="#issue" onClick={() => choose(n)}>
              {n}
            </a>
          ))}
          <a href="#shop">Shop</a>
          <a href="#about">About</a>
        </nav>
        <div className="tools">
          <button
            aria-label="Search stories"
            onClick={() => {
              search("");
              find(true);
            }}
          >
            <Search />
          </button>
          {bag.trigger}
        </div>
      </header>
      <div className="mast">
        <h1>Crema</h1>
        <p>
          The
          <br />
          Coffee
          <br />
          Culture
          <br />
          Magazine
        </p>
      </div>
      <div className="front">
        <section className="issue">
          <h2>
            Coffee,
            <br />
            People,
            <br />
            Print.
          </h2>
          <div className="w-10 border-t my-[1.25vw]" />
          <a className="cta" href="#issue" onClick={() => choose("Magazine")}>
            Read the Issue <ArrowRight size={20} />
          </a>
        </section>
        <button className="side" onClick={() => read(0)}>
          <img className="object-cover" src="./0.webp" alt="A café in Rome" />
          <h3>Issue No. 14</h3>
          <p>A journey through Italy’s coffee culture.</p>
        </button>
      </div>
      <section className="p-[4vw] py-16" id="issue">
        <h2>{filter === "Magazine" ? "Inside No. 14" : filter}</h2>
        <div className="tabs flex gap-6 my-7">
          {["Magazine", "Culture", "Recipes"].map((n) => (
            <button
              className="aria-pressed:underline underline-offset-4"
              key={n}
              aria-pressed={filter === n}
              onClick={() => choose(n)}
            >
              {n}
            </button>
          ))}
        </div>
        {stories.map(([title, tag, summary], i) =>
          filter === "Magazine" || filter === tag ? (
            <button className="story" key={title} onClick={() => read(i)}>
              <img
                className="w-[18vw] max-w-56"
                src={"./" + i + ".webp"}
                alt=""
              />
              <div>
                <small>
                  {tag} · 0{i + 1}
                </small>
                <h3>{title}</h3>
                {summary}
              </div>
              <ArrowRight className="ml-auto" />
            </button>
          ) : null,
        )}
      </section>
      <section className="shop p-[5vw] grid gap-8 sm:grid-cols-3" id="shop">
        <h2>Shop</h2>
        {products.map((p) => (
          <article key={p.name}>
            <img src={p.image} alt={p.name} className="w-full" />
            <h3 className="my-5">{p.name}</h3>
            <button className="cta" onClick={() => bag.add(p)}>
              Add to bag · ${p.price}
            </button>
          </article>
        ))}
      </section>
      <footer
        id="about"
        className="p-[5vw] flex flex-wrap justify-between gap-4"
      >
        <a className="brand" href="#">
          Crema ↑
        </a>
        <p className="max-w-lg">
          An independent print magazine based in Rome. Twice a year we follow
          the people, rituals and recipes behind a cup of coffee.
        </p>
      </footer>
      {index !== undefined && (
        <Dialog
          key={index}
          title={stories[index][0]}
          close={() => read(undefined)}
        >
          <small>Issue No. 14 / {stories[index][1]}</small>
          <h2 className="mt-5">{stories[index][0]}</h2>
          <img
            className="my-5 aspect-[2] w-full object-cover"
            src={"./" + index + ".webp"}
            alt=""
          />
          {stories[index].slice(3).map((p) => (
            <p key={p}>{p}</p>
          ))}
          <button
            className="underline mt-6"
            onClick={() => read((index + 1) % stories.length)}
          >
            Next story →
          </button>
        </Dialog>
      )}
      {finding && (
        <Dialog title="Search" close={() => find(false)}>
          <h2>Search</h2>
          <input
            type="search"
            className="w-full p-2 border-b my-6"
            placeholder="Stories and recipes"
            value={query}
            onChange={(e) => search(e.target.value)}
          />
          <div className="results">
            {stories.map((s, i) =>
              s.join(" ").toLowerCase().includes(query.trim().toLowerCase()) ? (
                <button
                  className="py-2 block"
                  key={i}
                  onClick={() => {
                    read(i);
                    find(false);
                  }}
                >
                  {s[0]} ↗
                </button>
              ) : null,
            )}
          </div>
        </Dialog>
      )}
      {bag.panel}
    </main>
  );
}
