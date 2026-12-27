import { useEffect, useRef, useState } from "react";
import { ArrowLeft, ArrowRight, ArrowUp, ArrowUpRight, Mail, ShoppingBag } from "lucide-react";
import { artist, works, type Work } from "./content";
import Dialog from "./dialog";
import { HomeLink, Poppy } from "./lettering";
import Studio from "./studio";

function Artwork({
  work,
  print = false,
  load = true,
}: {
  work: Work;
  print?: boolean;
  load?: boolean;
}) {
  return (
    <span className="artwork grid aspect-square w-full place-items-center">
      <span className={`mockup relative isolate ${print ? "poster" : work.format}`}>
        <img
          width="600"
          height="600"
          alt={work.alt}
          src={load ? work.image : undefined}
          // Collection cards also have a 400 px copy. Prints use the full image.
          srcSet={
            print || !load
              ? undefined
              : `${work.image.replace(".webp", "-400.webp")} 400w, ${work.image} 615w`
          }
          sizes={print ? undefined : "(max-width: 1000px) 42vw, 20vw"}
        />
      </span>
    </span>
  );
}

function Collection({ onSelect }: { onSelect: (index: number) => void }) {
  // The grid starts below the studio. Dialogs still load their art immediately.
  const grid = useRef<HTMLDivElement>(null);
  const [load, setLoad] = useState(() => !("IntersectionObserver" in window));
  useEffect(() => {
    if (load) return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) setLoad(true);
      },
      { rootMargin: "96px 0px" },
    );
    observer.observe(grid.current!);
    return () => observer.disconnect();
  }, [load]);

  return (
    <section id="work" className="relative">
      <h2 className="flex items-center justify-center gap-[0.35em]">
        <Poppy /> Selected work <Poppy />
      </h2>
      <div ref={grid} className="collection mx-auto grid">
        {works.map((work, index) => (
          <button
            key={work.image}
            className="piece flex-col gap-[0.15em]"
            onClick={() => onSelect(index)}
          >
            <Artwork work={work} load={load} />
            <span className="caption mt-[0.85em] flex items-center gap-[0.3em]">
              {work.name} <ArrowUpRight />
            </span>
            <span className="kind">{work.kind}</span>
          </button>
        ))}
      </div>
    </section>
  );
}

function About() {
  return (
    <section id="about">
      <div className="note mx-auto grid items-center">
        <div>
          <h2>{artist.greeting}</h2>
          <p className="my-[1.15em]">{artist.bio}</p>
          <a
            id="contact"
            className="w-fit border-b-3 border-(--red)"
            href={`mailto:${artist.email}`}
          >
            <Mail /> {artist.email}
          </a>
        </div>
        <div className="stamp">
          <img
            width="520"
            height="520"
            loading="lazy"
            src="./hero.webp"
            srcSet="./hero-400.webp 400w, ./hero-800.webp 800w, ./hero.webp 1254w"
            sizes="(max-width: 760px) 36vw, 25vw"
            alt="A rabbit running with a giant pencil"
          />
        </div>
      </div>
    </section>
  );
}

function PrintShop({ index, onSelect }: { index: number; onSelect: (index: number) => void }) {
  const work = works[index];
  const subject = encodeURIComponent(`Print request: ${work.name}`);
  return (
    <>
      <Artwork work={work} print />
      <select
        className="w-full border-b-2 font-bold"
        aria-label="Choose print"
        value={index}
        onChange={(event) => onSelect(Number(event.target.value))}
      >
        {works.map(({ name, image }, i) => (
          <option key={image} value={i}>
            {name}
          </option>
        ))}
      </select>
      <p>{artist.print}</p>
      <a className="pill shop" href={`mailto:${artist.email}?subject=${subject}`}>
        Request by email <ArrowRight />
      </a>
    </>
  );
}

function twoDigits(value: number) {
  return String(value).padStart(2, "0");
}

export default function App() {
  const [view, setView] = useState<"detail" | "shop">();
  const [index, setIndex] = useState(0);
  const work = works[index];
  const openShop = () => setView("shop");
  function openWork(index: number) {
    setIndex(index);
    setView("detail");
  }
  function turn(direction: number) {
    setIndex((current) => (current + direction + works.length) % works.length);
  }

  return (
    <main className="overflow-clip">
      <Studio openShop={openShop} />
      <Collection onSelect={openWork} />
      <About />
      <footer className="flex items-center justify-between">
        <HomeLink />
        <button onClick={openShop}>
          Print shop <ShoppingBag />
        </button>
        <a href="#top">
          Back to top <ArrowUp />
        </a>
      </footer>
      {view && (
        <Dialog title={view === "shop" ? "Print shop" : work.name} close={() => setView(undefined)}>
          {view === "shop" ? (
            <PrintShop index={index} onSelect={setIndex} />
          ) : (
            <>
              <div className="paging clear-both grid items-center">
                <button aria-label="Previous work" onClick={() => turn(-1)}>
                  <ArrowLeft />
                </button>
                <Artwork work={work} />
                <button aria-label="Next work" onClick={() => turn(1)}>
                  <ArrowRight />
                </button>
              </div>
              <p className="kind">
                {work.kind} · {twoDigits(index + 1)} / {twoDigits(works.length)}
              </p>
              <p>{work.story}</p>
              <button className="pill shop" onClick={openShop}>
                Order a print <ArrowRight />
              </button>
            </>
          )}
        </Dialog>
      )}
    </main>
  );
}
