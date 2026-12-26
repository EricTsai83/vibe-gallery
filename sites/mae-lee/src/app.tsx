import { useEffect, useState } from "react";
import { Menu, ArrowLeft, ArrowRight, ArrowUpRight } from "lucide-react";
import Dialog from "./dialog";
const photos = [
  ["Still / Moving", "Editorial", "Wind study, Tokyo Bay", "2026"],
  ["Last Train", "Campaign", "After hours in Shinjuku", "2025"],
  ["In Between", "Editorial", "Tailoring and the spaces of Setagaya", "2025"],
  ["The Warm Hour", "Beauty", "Natural light study, Nakameguro", "2024"],
];
const links = ["Portfolio", "Projects", "About", "Contact"];
export default function App() {
  const [menu, open] = useState(false);
  const [index, select] = useState<number>();
  const [type, filter] = useState("All");
  const visible = photos
    .map((_, i) => i)
    .filter((i) => type === "All" || type === photos[i][1]);
  function move(by: number) {
    select((i) =>
      i === undefined ? undefined : (i + by + photos.length) % photos.length,
    );
  }
  useEffect(() => {
    function navigate(e: KeyboardEvent) {
      if (e.key === "ArrowLeft") move(-1);
      if (e.key === "ArrowRight") move(1);
    }
    window.addEventListener("keydown", navigate);
    return () => window.removeEventListener("keydown", navigate);
  }, []);
  const nav = links.map((l) => (
    <a key={l} href={"#" + l} onClick={() => open(false)}>
      {l}
    </a>
  ));
  return (
    <main>
      <section className="hero">
        <header className="topbar">
          <a className="logo" href="#">
            Mae Lee
          </a>
          <nav>{nav}</nav>
          <button aria-label="Menu" onClick={() => open(true)}>
            <Menu size={30} strokeWidth={1.2} />
          </button>
        </header>
        <p>
          Fashion
          <br />
          Photographer
          <br />
          Tokyo
        </p>
        <h1>
          <a href="#Portfolio">
            <svg viewBox="0 0 1000 174" role="img" aria-label="Mae Lee">
              <text
                x="-8"
                y="170"
                textLength="1016"
                lengthAdjust="spacingAndGlyphs"
              >
                MAE LEE
              </text>
            </svg>
          </a>
        </h1>
      </section>
      <section className="p-[4vw] py-16" id="Portfolio">
        <div className="flex flex-wrap justify-between gap-6 items-center mb-12">
          <h2>Portfolio</h2>
          <div className="flex flex-wrap gap-5">
            {["All", "Editorial", "Campaign", "Beauty"].map((t) => (
              <button
                key={t}
                aria-pressed={t === type}
                className="opacity-55 aria-pressed:opacity-100 aria-pressed:underline underline-offset-8"
                onClick={() => filter(t)}
              >
                {t}
              </button>
            ))}
          </div>
        </div>
        <div className="grid sm:grid-cols-2 gap-[4vw]">
          {visible.map((i) => (
            <button key={i} className="photo group" onClick={() => select(i)}>
              <div className="overflow-hidden">
                <img
                  loading="lazy"
                  className="w-full group-hover:scale-105"
                  src={"./" + i + ".webp"}
                  alt={photos[i][2]}
                />
              </div>
              <div className="flex justify-between mt-3">
                {photos[i][0]}
                <span>{photos[i][3]}</span>
              </div>
            </button>
          ))}
        </div>
      </section>
      <section id="Projects" className="p-[4vw] py-16 bg-[#e5e4df] text-black">
        <h2>Projects</h2>
        {photos.map(([name, kind, , year], i) => (
          <button
            key={name}
            onClick={() => select(i)}
            className="flex w-full items-center justify-between py-6 border-b hover:pl-2"
          >
            <span>{name}</span>
            <span className="hidden sm:inline">{kind}</span>
            {year}
            <ArrowUpRight />
          </button>
        ))}
      </section>
      <footer className="grid md:grid-cols-2 p-[5vw] py-20 gap-16">
        <section id="About">
          <h2>About</h2>
          <p className="max-w-lg mt-6">
            Mae Lee is a fashion photographer based in Tokyo. Her portraits
            follow the movement of fabric and the changing light of the city,
            from quiet studio sessions to late trains through Shinjuku.
          </p>
        </section>
        <section id="Contact">
          <h2>Contact</h2>
          <p className="my-6">Editorial commissions and bookings</p>
          <a className="underline" href="mailto:studio@maelee.example">
            studio@maelee.example ↗
          </a>
        </section>
      </footer>
      {menu && (
        <Dialog title="Menu" close={() => open(false)}>
          <nav>{nav}</nav>
        </Dialog>
      )}
      {index !== undefined && (
        <Dialog title="Photograph" close={() => select(undefined)}>
          <div className="counter">0{index + 1} / 04</div>
          <img
            className="mx-auto max-h-[61dvh] my-5"
            src={"./" + index + ".webp"}
            alt={photos[index][2]}
          />
          <div className="flex gap-3 items-center justify-between">
            <button aria-label="Previous photograph" onClick={() => move(-1)}>
              <ArrowLeft />
            </button>
            <div className="text-center" aria-live="polite">
              {photos[index][0]}
              <br />
              <small>{photos[index][2]}</small>
            </div>
            <button aria-label="Next photograph" onClick={() => move(1)}>
              <ArrowRight />
            </button>
          </div>
        </Dialog>
      )}
    </main>
  );
}
