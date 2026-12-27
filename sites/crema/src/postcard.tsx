import { useState } from "react";
import { ArrowUpRight, Clock3, MapPin } from "lucide-react";
import { hours, location, menu, scenes, type Scene } from "./content";
import Dialog from "./dialog";
import { Pasta } from "./seal";

type Props = {
  scene: Scene;
  select: (scene: Scene) => void;
  openMenu: () => void;
};

export default function Postcard({ scene, select, openMenu }: Props) {
  // Keep the current illustration and menu together until its replacement loads.
  const [ready, setReady] = useState<Scene[]>([scene]);
  const [pending, setPending] = useState<Scene | null>(null);

  function choose(next: Scene) {
    if (ready.includes(next)) {
      setPending(null);
      select(next);
    } else {
      setPending(next);
    }
  }

  return (
    <>
      <div className="postcard" data-time={scene.name}>
        {scenes.map(
          (item) =>
            (ready.includes(item) || item === pending) && (
              <img
                key={item.name}
                className="street"
                src={item.image}
                srcSet={`${item.image.replace(".webp", "-1280.webp")} 1280w, ${item.image} 1672w`}
                // Portrait screens crop the scene to a band about 1.7 times as wide.
                sizes="(max-aspect-ratio: 1/1) 171vw, 100vw"
                alt={item.alt}
                fetchPriority={item === scenes[0] ? "high" : "auto"}
                aria-hidden={item !== scene}
                onLoad={() => {
                  if (pending !== item) return;
                  setReady((previous) => [...previous, item]);
                  setPending(null);
                  select(item);
                }}
                onError={() => {
                  if (pending === item) setPending(null);
                }}
              />
            ),
        )}
        <div className="welcome">
          <div className="imprint">
            <span>Cucina</span>
            <Pasta />
            <span>Romana</span>
          </div>
          <h1 aria-live="polite">
            <span>{scene.name}s</span>{" "}
            <em>
              in Rome
              <svg viewBox="0 0 300 26" aria-hidden="true" fill="currentColor">
                <path d="M1 20Q110-8 260 6Q283 8 299 14Q176 0 30 20Q-4 25 1 20M132 15Q203 6 276 17Q217 13 149 20Z" />
              </svg>
            </em>
          </h1>
          <button className="cta" onClick={openMenu} aria-haspopup="dialog">
            View menu <ArrowUpRight size={19} />
          </button>
        </div>
      </div>
      <div className="visit">
        <span>
          <MapPin /> {location}
        </span>
        <div
          className="times"
          role="group"
          aria-label="Time of day"
          aria-busy={pending !== null}
        >
          {scenes.map((item) => (
            <button
              key={item.name}
              aria-pressed={scene === item}
              onClick={() => choose(item)}
            >
              <item.icon />
              {item.name}
            </button>
          ))}
        </div>
        <span>
          <Clock3 /> {hours}
        </span>
      </div>
    </>
  );
}

export function MenuDialog({
  scene,
  close,
}: {
  scene: Scene;
  close: () => void;
}) {
  return (
    <Dialog title="Trattoria menu" close={close}>
      <p className="label">Trattoria Tavola</p>
      <h2>
        Our <em>menu</em>
      </h2>
      <div className="pairing">
        <img src={scene.image} alt="" />
        <div>
          <small>{scene.name} pairing</small>
          {scene.pairing}
        </div>
      </div>
      {menu.map(({ name, items }) => (
        <section className="menu" key={name}>
          <h3>{name}</h3>
          <dl>
            {items.map(([item, price]) => (
              <div key={item}>
                <dt>{item}</dt>
                <dd>€{price}</dd>
              </div>
            ))}
          </dl>
        </section>
      ))}
    </Dialog>
  );
}
