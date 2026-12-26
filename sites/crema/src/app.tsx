import { useEffect, useState } from "react";
import { ArrowUp, ArrowUpRight, Search } from "lucide-react";
import { BagButton, BagDialog, useBag } from "./bag";
import {
  hours,
  location,
  scenes,
  type Filter,
  type Scene,
  type Story,
} from "./content";
import DeferredImage from "./deferred-image";
import { Journal, SearchDialog, StoryDialog } from "./journal";
import Postcard, { MenuDialog } from "./postcard";
import Shop from "./shop";

type Panel =
  { kind: "menu" | "search" | "bag" } | { kind: "story"; story: Story };

export default function App() {
  const [scene, setScene] = useState<Scene>(scenes[0]);
  const [filter, setFilter] = useState<Filter>("All stories");
  const [panel, setPanel] = useState<Panel | null>(null);
  const bag = useBag();
  const close = () => setPanel(null);
  const openMenu = () => setPanel({ kind: "menu" });
  const read = (story: Story) => setPanel({ kind: "story", story });

  // A shared section link can arrive before React creates its target.
  useEffect(() => {
    const section = document.getElementById(window.location.hash.slice(1));
    section?.scrollIntoView({ behavior: "instant" });
  }, []);

  return (
    <main>
      <section className="trattoria" id="trattoria">
        <header className="topbar">
          <a href="#trattoria" className="brand">
            Tavola
          </a>
          <nav>
            <a href="#trattoria" aria-current="page">
              Trattoria
            </a>
            <a href="#issue" onClick={() => setFilter("All stories")}>
              Journal
            </a>
            <a href="#issue" onClick={() => setFilter("Recipes")}>
              Recipes
            </a>
            <a href="#shop">Shop</a>
            <a href="#about">About</a>
          </nav>
          <div className="tools">
            <button
              aria-label="Search stories"
              aria-haspopup="dialog"
              onClick={() => setPanel({ kind: "search" })}
            >
              <Search />
            </button>
            <BagButton
              count={bag.count}
              open={() => setPanel({ kind: "bag" })}
            />
          </div>
        </header>
        <Postcard scene={scene} select={setScene} openMenu={openMenu} />
      </section>
      <Journal filter={filter} setFilter={setFilter} read={read} />
      <Shop
        add={(product) => {
          bag.change(product, 1);
          setPanel({ kind: "bag" });
        }}
      />
      <section id="about" className="about">
        <DeferredImage
          src="./window.webp"
          alt="Cacio e pepe and a glass of red wine overlooking Rome at dusk"
        />
        <div className="about-copy">
          <p className="label">Trastevere, Roma</p>
          <h2>
            Our corner
            <br />
            <em>of Rome.</em>
          </h2>
          <p>
            We set the first tables under the striped awning at eight. By noon
            Luca is tossing tonnarelli with pecorino and black pepper. Stay
            until the lights come on for a slice of lemon ricotta cake.
          </p>
          <button className="cta" onClick={openMenu} aria-haspopup="dialog">
            Browse the menu <ArrowUpRight size={18} />
          </button>
        </div>
      </section>
      <footer>
        <a className="brand" href="#trattoria">
          Tavola
        </a>
        <span>
          {location} <b aria-hidden="true">✦</b> {hours}
        </span>
        <a className="back" href="#trattoria">
          Back to top <ArrowUp size={16} />
        </a>
      </footer>
      {panel?.kind === "menu" && <MenuDialog scene={scene} close={close} />}
      {panel?.kind === "search" && <SearchDialog read={read} close={close} />}
      {panel?.kind === "bag" && <BagDialog bag={bag} close={close} />}
      {panel?.kind === "story" && (
        <StoryDialog
          key={panel.story.image}
          story={panel.story}
          read={read}
          close={close}
        />
      )}
    </main>
  );
}
