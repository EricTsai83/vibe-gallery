import { useState } from "react";
import { flavors, stockists, thumbnail, type Flavor } from "./catalog";

type SelectFlavor = (flavor: Flavor) => void;

export function SearchFlavors({ select }: { select: SelectFlavor }) {
  const [query, setQuery] = useState("");
  const term = query.trim().toLowerCase();
  const results = flavors.filter((flavor) =>
    flavor.name.toLowerCase().includes(term),
  );

  return (
    <>
      <input
        className="p-3 my-5 w-full border-b"
        type="search"
        aria-label="Search flavors"
        placeholder="Search flavors"
        value={query}
        onChange={(event) => setQuery(event.target.value)}
      />
      {results.map((flavor) => (
        <button
          className="flex items-center gap-5 my-3"
          key={flavor.name}
          onClick={() => select(flavor)}
        >
          <img src={thumbnail(flavor)} alt="" className="rounded-xl size-16" />
          {flavor.name}
        </button>
      ))}
      {!results.length && <p>No flavors match.</p>}
    </>
  );
}

export function Stockists() {
  const [city, setCity] = useState("");
  return (
    <>
      <p>Sample stockists</p>
      <select
        className="border-b py-3 w-full"
        aria-label="City"
        value={city}
        onChange={(event) => setCity(event.target.value)}
      >
        <option value="">All cities</option>
        {stockists.map(([name]) => (
          <option key={name}>{name}</option>
        ))}
      </select>
      {stockists
        .filter(([name]) => !city || name === city)
        .map(([name, store]) => (
          <p key={name}>
            {name}
            <br />
            {store}
          </p>
        ))}
    </>
  );
}

export function FlavorDetails({
  flavor,
  add,
  favorite,
  toggleFavorite,
}: {
  flavor: Flavor;
  add: SelectFlavor;
  favorite: boolean;
  toggleFavorite: () => void;
}) {
  return (
    <>
      <img
        src={flavor.image}
        alt={flavor.name}
        className="max-h-[36vh] mx-auto my-5 rounded-3xl"
      />
      <p>{flavor.description} 12 × 330 ml.</p>
      <button className="cta mt-5" onClick={() => add(flavor)}>
        Add to bag · ${flavor.price}
      </button>
      <button className="block mt-5 underline" onClick={toggleFavorite}>
        {favorite ? "Remove favorite" : "Set as favorite"}
      </button>
    </>
  );
}

const favoriteKey = "poppiq:favorite";

export function useFavorite() {
  const [favorite, setFavorite] = useState(() => {
    try {
      const name = localStorage.getItem(favoriteKey);
      return flavors.find((flavor) => flavor.name === name);
    } catch {
      return undefined;
    }
  });

  function toggleFavorite(flavor: Flavor) {
    const next = favorite === flavor ? undefined : flavor;
    setFavorite(next);
    try {
      if (next) localStorage.setItem(favoriteKey, next.name);
      else localStorage.removeItem(favoriteKey);
    } catch {
      // The selection still works for this visit when storage is restricted.
    }
  }
  return { favorite, toggleFavorite };
}
