import { useEffect, useRef, useState } from "react";
import { Search, UserRound, ArrowRight } from "lucide-react";
import Dialog from "./dialog";
import SodaPop from "./soda-pop";
import { bloodOrange, flavors, photoSet, type Flavor } from "./catalog";
import { FlavorDetails, SearchFlavors, Stockists, useFavorite } from "./shop";
import { BagButton, BagDialog, useBag } from "./bag";

type Panel = "Search" | "Find Us" | "My favorites" | "Shopping bag" | Flavor;

// Two short trails of fizz beside the can. Positions and sizes are percentages.
// prettier-ignore
const flavorBubbles = [
  [8, 28, 5, 60], [16, 19, 2.4, 115], [12, 9, 3.4, 170],
  [85, 26, 3, 30], [90, 16, 5.6, 95], [82, 8, 2, 150], [88, 5, 2.8, 210],
].map(([x, y, size, delay]) => (
  <span
    key={x}
    style={{
      left: x + "%",
      top: y + "%",
      width: size + "%",
      animationDelay: delay + "ms",
      animationDuration: 510 + size * 48 + "ms",
    }}
  />
));

// Native lazy loading starts all five shop images from the top of the hero.
// Reserve their space and start requests as the first row approaches instead.
function useShopPhotos() {
  const grid = useRef<HTMLDivElement>(null);
  const story = useRef<HTMLElement>(null);
  const [load, setLoad] = useState(false);
  useEffect(() => {
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setLoad(true);
          observer.disconnect();
        }
      },
      { rootMargin: "160px" },
    );
    observer.observe(grid.current!);
    // Visitors can jump straight to Our Story from the header.
    observer.observe(story.current!);
    return () => observer.disconnect();
  }, []);
  return { grid, story, load };
}

function FlavorArt({ flavor, load }: { flavor: Flavor; load: boolean }) {
  const photo = (
    <img
      src={load ? flavor.image : undefined}
      srcSet={load ? photoSet(flavor) : undefined}
      sizes="(min-width: 768px) 21vw, 44vw"
      width={615}
      height={615}
      loading="lazy"
      fetchPriority="low"
      alt=""
    />
  );
  return (
    <span className="flavor-art" aria-hidden="true">
      <span className="block overflow-hidden rounded-[inherit]">{photo}</span>
      <span className="flavor-rim">{photo}</span>
      <span className="bubbles">{flavorBubbles}</span>
    </span>
  );
}

export default function App() {
  const [panel, show] = useState<Panel | null>(null);
  const bag = useBag();
  const { grid, story, load } = useShopPhotos();
  const { favorite, toggleFavorite } = useFavorite();
  const close = () => show(null);
  const openBag = () => show("Shopping bag");

  function add(flavor: Flavor) {
    bag.change(flavor, 1);
    openBag();
  }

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
            <BagButton count={bag.count} open={openBag} />
          </div>
        </header>
        <SodaPop />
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
        <div
          ref={grid}
          className="grid grid-cols-2 md:grid-cols-4 gap-x-[2vw] gap-y-[5vw] mt-[max(3rem,4.5vw)]"
        >
          {flavors.map((flavor) => (
            <button
              key={flavor.name}
              className="flavor-card"
              onClick={() => show(flavor)}
            >
              <FlavorArt flavor={flavor} load={load} />
              <h3 className="mt-5">{flavor.name}</h3>
              <small>12 cans · ${flavor.price}</small>
            </button>
          ))}
        </div>
      </section>
      <section
        ref={story}
        id="story"
        className="grid md:grid-cols-2 items-center bg-[#ef3020] text-white"
      >
        <img
          src={load ? bloodOrange.image : undefined}
          width={615}
          height={615}
          loading="lazy"
          fetchPriority="low"
          className="w-full"
          alt={bloodOrange.name}
        />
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
      {panel === "Shopping bag" && <BagDialog bag={bag} close={close} />}
      {panel === "Search" && (
        <Dialog title={panel} close={close}>
          <SearchFlavors select={show} />
        </Dialog>
      )}
      {panel === "Find Us" && (
        <Dialog title={panel} close={close}>
          <Stockists />
        </Dialog>
      )}
      {panel === "My favorites" && (
        <Dialog title={panel} close={close}>
          {favorite ? (
            <button className="cta mt-6" onClick={() => show(favorite)}>
              {favorite.name} →
            </button>
          ) : (
            <p>
              Pick a flavor and set it as your favorite to find it here.{" "}
              <button className="underline" onClick={() => show("Search")}>
                Choose a flavor
              </button>
            </p>
          )}
        </Dialog>
      )}
      {panel && typeof panel === "object" && (
        <Dialog title={panel.name} close={close}>
          <FlavorDetails
            flavor={panel}
            favorite={favorite === panel}
            toggleFavorite={() => toggleFavorite(panel)}
            add={add}
          />
        </Dialog>
      )}
    </main>
  );
}
