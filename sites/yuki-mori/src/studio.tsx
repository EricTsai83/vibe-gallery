import { useState } from "react";
import { ArrowDown, Menu, Moon, ShoppingBag, Sun, X } from "lucide-react";
import { artist } from "./content";
import { HomeLink, Lettering } from "./lettering";

const portrait = "(max-aspect-ratio: 5/6), (max-width: 520px)";

export default function Studio({ openShop }: { openShop: () => void }) {
  const [night, setNight] = useState(false);
  // Warm the hidden painting on intent. Keep daylight legible until it loads.
  const [nightWanted, setNightWanted] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);

  const [nightReady, setNightReady] = useState(false);
  const prepareNight = () => setNightWanted(true);
  const closeMenu = () => setMenuOpen(false);

  return (
    <section id="top" className={night && nightReady ? "night" : undefined}>
      <header
        className="topbar relative z-2 flex items-center justify-between"
        onKeyDown={(event) => {
          if (event.key === "Escape") closeMenu();
        }}
        onBlur={(event) => {
          if (!event.currentTarget.contains(event.relatedTarget)) closeMenu();
        }}
      >
        <HomeLink onClick={closeMenu} />
        <button
          className="menu order-1 hidden h-11 w-10 place-items-center text-[22px]"
          aria-label="Menu"
          aria-controls="links"
          aria-expanded={menuOpen}
          onClick={() => setMenuOpen(!menuOpen)}
        >
          {menuOpen ? <X /> : <Menu />}
        </button>
        <nav id="links" className="flex items-center" aria-label="Main" onClick={closeMenu}>
          <a href="#work">Work</a>
          <a href="#about">About</a>
          <a href="#contact">Contact</a>
        </nav>
        <div className="tools flex items-center">
          <button
            className="time relative isolate justify-between"
            role="switch"
            aria-checked={night}
            onPointerEnter={prepareNight}
            onFocus={prepareNight}
            aria-label="Night in the studio"
            title={night ? "Bring back the sunshine" : "See the studio at night"}
            onClick={() => {
              closeMenu();
              prepareNight();
              setNight(!night);
            }}
          >
            <Sun />
            <Moon className="fill-(--cream)" />
          </button>
          <button
            className="pill shop"
            onClick={() => {
              closeMenu();
              openShop();
            }}
          >
            <ShoppingBag /> Print shop
          </button>
        </div>
      </header>
      <div className="scene relative">
        <picture className="absolute inset-0">
          <source
            media={portrait}
            srcSet="./studio-tall-828.webp 828w, ./studio-tall.webp 941w"
            sizes="100vw"
          />
          <img
            className="size-full object-cover"
            src="./studio.webp"
            alt="A rabbit in a red beret draws at a Tokyo studio window while a ginger kitten watches."
            fetchPriority="high"
          />
        </picture>
        {nightWanted && (
          <picture className="evening absolute inset-0">
            <source
              media={portrait}
              srcSet="./studio-night-tall-828.webp 828w, ./studio-night-tall.webp 941w"
              sizes="100vw"
            />
            <img
              className="size-full object-cover"
              src="./studio-night.webp"
              alt=""
              onLoad={() => setNightReady(true)}
              onError={() => {
                setNight(false);
                setNightReady(false);
                setNightWanted(false);
              }}
            />
          </picture>
        )}
        <div className="intro relative flex flex-col items-center justify-center">
          <Lettering />
          <p>{artist.tagline}</p>
          <a href="#work" className="pill explore">
            Explore my work <ArrowDown />
          </a>
        </div>
      </div>
    </section>
  );
}
