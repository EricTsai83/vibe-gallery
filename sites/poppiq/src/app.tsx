import { useState } from "react";
import { Search, UserRound, ArrowRight } from "lucide-react";
import Dialog from "./dialog";
import SodaPop from "./soda-pop";
import { bloodOrange, flavors, type Flavor } from "./catalog";
import { FlavorDetails, SearchFlavors, Stockists, useFavorite } from "./shop";
import { BagButton, BagDialog, useBag } from "./bag";

type Panel = "Search" | "Find Us" | "My favorites" | "Shopping bag" | Flavor;

export default function App() {
  const [panel, show] = useState<Panel | null>(null);
  const bag = useBag();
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
        <div className="grid grid-cols-2 md:grid-cols-4 gap-[2vw] mt-12">
          {flavors.map((flavor) => (
            <button
              key={flavor.name}
              className="group"
              onClick={() => show(flavor)}
            >
              <img
                className="rounded-[15%] group-hover:rotate-3"
                src={flavor.image}
                width={615}
                height={615}
                loading="lazy"
                fetchPriority="low"
                alt=""
              />
              <h3 className="mt-5">{flavor.name}</h3>
              <small>12 cans · ${flavor.price}</small>
            </button>
          ))}
        </div>
      </section>
      <section
        id="story"
        className="grid md:grid-cols-2 items-center bg-[#ef3020] text-white"
      >
        <img
          src={bloodOrange.image}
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
