import { useState } from "react";
import { useSection } from "./use-section";
import { categories, pieces, price, type Piece } from "./catalog";
import PieceCard from "./piece-card";
import Photo from "./photo";
import Studio from "./studio";
import Showroom from "./showroom";
import { Search, ArrowUp } from "lucide-react";
import { useBag } from "./bag";
import Dialog from "./dialog";

export default function App() {
  const bag = useBag(pieces);
  const {
    section: collection,
    near: showPhotos,
    prepare: prepareShop,
  } = useSection("0px 0px -1px");
  const [filter, choose] = useState("All");
  const [query, search] = useState("");
  const [selected, set] = useState<Piece>();
  const [journal, read] = useState(false);
  const term = query.trim().toLowerCase();
  const results = pieces.filter(
    (p) =>
      (filter === "All" || filter === p.category) &&
      [p.name, p.detail, p.category, p.material]
        .join(" ")
        .toLowerCase()
        .includes(term),
  );
  function browse() {
    prepareShop();
    choose("All");
    search("");
  }
  return (
    <main>
      <Showroom
        inspect={set}
        prepareShop={prepareShop}
        browse={browse}
        journal={() => read(true)}
        bag={bag.trigger}
      />
      <section id="shop" ref={collection} aria-label="Collection">
        <h2>
          The pieces{" "}
          <sup aria-hidden="true">
            ({String(results.length).padStart(2, "0")})
          </sup>
        </h2>
        <span className="sr-only" aria-live="polite">
          {results.length} {results.length === 1 ? "piece" : "pieces"} found
        </span>
        <div className="filters">
          {categories.map((f) => (
            <button
              key={f}
              aria-pressed={filter === f}
              className="filter"
              onClick={() => choose(f)}
            >
              {f}
            </button>
          ))}
          <label className="flex items-center sm:ml-auto">
            <Search size={17} aria-hidden="true" />
            <input
              aria-label="Search furniture"
              type="search"
              id="find"
              placeholder="Search furniture"
              className="p-2"
              value={query}
              onChange={(e) => search(e.target.value)}
            />
          </label>
        </div>
        <div className="pieces">
          {results.map((p) => (
            <PieceCard
              key={p.id}
              piece={p}
              showPhotos={showPhotos}
              inspect={() => set(p)}
            />
          ))}
        </div>
        {!results.length && (
          <div className="empty-results">
            <p>No matching pieces</p>
            <button onClick={browse}>Clear filters</button>
          </div>
        )}
      </section>
      <Studio inspect={set} journal={() => read(true)} />
      <footer>
        <a className="logo" href="#top">
          noma
        </a>
        <a href="#top">
          Back to top <ArrowUp size={16} />
        </a>
      </footer>
      {selected && (
        <Dialog
          title={selected.name}
          className="product-card"
          close={() => set(undefined)}
        >
          <Photo src={selected.image} alt={selected.name} />
          <div className="product-info">
            <h2>{selected.name}</h2>
            <p>{selected.detail}</p>
            <dl className="specs">
              <div>
                <dt>Material</dt>
                <dd>{selected.material}</dd>
              </div>
              <div>
                <dt>W × D × H</dt>
                <dd>{selected.size} cm</dd>
              </div>
            </dl>
            <button
              className="cta mt-6"
              onClick={() => {
                bag.add(selected);
                set(undefined);
              }}
            >
              Add to bag <span>{price(selected.price)}</span>
            </button>
          </div>
        </Dialog>
      )}
      {journal && (
        <Dialog title="Journal" close={() => read(false)}>
          <h2>A chair by the window</h2>
          <p>Journal No. 01 · At home</p>
          <Photo
            className="my-5"
            alt="Morning light on the Moss chair by the sea"
            src="./morning.webp"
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
