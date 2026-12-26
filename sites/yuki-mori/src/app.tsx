import { useState } from "react";
import { Rabbit, Flower, ArrowRight } from "lucide-react";
import Dialog from "./dialog";
const works = [
  [
    "Roller Club",
    "Poster",
    "A Saturday skating club for kids in Koenji. The rabbit started as a doodle on my train ticket.",
  ],
  [
    "Kite Day",
    "Picture book",
    "A little cat borrows the wind for one afternoon. A two-colour spread for the story’s first flight.",
  ],
  [
    "Bear on Air",
    "Record sleeve",
    "A sleepy bear plays an evening concert for the neighbourhood. Sleeve artwork for a collection of lullabies.",
  ],
  [
    "Garden Friends",
    "Stationery",
    "Spring postcards for a neighbourhood flower shop. Printed on a soft, speckled stock.",
  ],
];
export default function App() {
  const [work, see] = useState<number>();
  const [shop, open] = useState(false);
  const [print, pick] = useState(0);
  return (
    <main>
      <section className="home">
        <header className="topbar">
          <a className="logo flex items-center gap-3" href="#">
            <Rabbit size={38} />
            Yuki Mori
          </a>
          <nav>
            <a href="#work">Work</a>
            <a href="#about">About</a>
            <button onClick={() => open(true)}>Shop</button>
            <a href="#contact">Contact</a>
          </nav>
          <a href="#work" aria-label="Browse illustrations">
            <Flower size={40} color="#e03929" fill="#e03929" />
          </a>
        </header>
        <div className="splash">
          <div className="title">
            <h1>
              Yuki
              <br />
              Mori
            </h1>
            <svg aria-hidden="true" viewBox="0 0 240 54">
              <path
                d="M6 44Q92 15 227 6M97 48Q132 33 191 28"
                stroke="#e83a28"
                strokeWidth="9"
                strokeLinecap="round"
                fill="none"
              />
            </svg>
            <p>
              Illustrator
              <br />
              in Tokyo
            </p>
          </div>
          <a href="#work">
            <img
              src="./hero.webp"
              alt="A bunny races along with a giant pencil"
            />
          </a>
        </div>
      </section>
      <section id="work" className="p-[6vw] bg-[#fff8df]">
        <h2>Selected work</h2>
        <div className="grid sm:grid-cols-2 gap-[5vw]">
          {works.map(([name, kind], i) => (
            <button
              className="text-left group"
              key={name}
              onClick={() => see(i)}
            >
              <img
                className="group-hover:-rotate-2 rounded-[6%]"
                src={"./" + i + ".webp"}
                alt={name}
              />
              <div className="flex items-center justify-between mt-3">
                <h3>{name}</h3>
                <small>{kind}</small>
              </div>
            </button>
          ))}
        </div>
      </section>
      <footer className="grid sm:grid-cols-2 p-[7vw] gap-12">
        <div id="about">
          <h2>Hi, I’m Yuki!</h2>
          <p>
            I draw small animals with big plans. From my Tokyo studio I make
            picture books, posters and prints with pencils, ink and a very noisy
            printer.
          </p>
        </div>
        <div id="contact">
          <h2>Say hello</h2>
          <a className="underline" href="mailto:hello@yukimori.example">
            hello@yukimori.example
          </a>
          <br />
          <button className="cta mt-6" onClick={() => open(true)}>
            Shop prints <ArrowRight />
          </button>
        </div>
      </footer>
      {work !== undefined && (
        <Dialog title={works[work][0]} close={() => see(undefined)}>
          <h2>{works[work][0]}</h2>
          <img
            className="max-h-[45vh] mx-auto"
            src={"./" + work + ".webp"}
            alt={works[work][1]}
          />
          <p>{works[work][2]}</p>
          <button
            className="cta mt-5"
            onClick={() => {
              pick(work);
              see(undefined);
              open(true);
            }}
          >
            Order a print
          </button>
        </Dialog>
      )}
      {shop && (
        <Dialog title="Print shop" close={() => open(false)}>
          <h2>Print shop</h2>
          <img
            src={"./" + print + ".webp"}
            alt={works[print][0]}
            className="max-h-[36vh] mx-auto"
          />
          <select
            aria-label="Choose print"
            className="block my-4 w-full border-b p-2"
            value={print}
            onChange={(e) => pick(Number(e.target.value))}
          >
            {works.map(([name], i) => (
              <option key={name} value={i}>
                {name}
              </option>
            ))}
          </select>
          <p>Signed A4 art print · ¥2,800</p>
          <a
            className="cta mt-4"
            href={
              "mailto:hello@yukimori.example?subject=" +
              encodeURIComponent("Print request: " + works[print][0])
            }
          >
            Request by email <ArrowRight />
          </a>
        </Dialog>
      )}
    </main>
  );
}
