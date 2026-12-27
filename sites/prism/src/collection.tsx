import {
  useEffect,
  useEffectEvent,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { createPortal } from "react-dom";
import { Download, Maximize, Minimize } from "lucide-react";
import { cards, cardTitle, sheet, type Card } from "./print";
import { createReveal, playReveal } from "./reveal";
import { createDeck, download, ETCH, type Finish } from "./renderer";

export const initialLights = cards.map((card, i) => {
  // Keep the initial reflection below the raised hand and energy sphere.
  if (card.id === "frieza-gold") return { x: 0.91, y: 0.84 };
  return i % 2 ? { x: 0.74, y: 0.53 } : { x: 0.23, y: 0.6 };
});
// Preview the engraving under the light until the user positions it.
function cardLight(
  card: Card,
  index: number,
  mode: number,
  lights: typeof initialLights,
) {
  const light = lights[index];
  if (mode !== ETCH || "art" in card) return { ...light, mode };
  if (card.rarity !== "UR") return { ...light, mode: 0 };
  if (light !== initialLights[index]) return { ...light, mode };
  return card.symbol === "heart"
    ? { x: 0.22, y: 0.52, mode }
    : { x: 0.84, y: 0.44, mode };
}

export function otherEdition(i: number, prints: readonly Card[] = cards) {
  return prints.findIndex((card, j) => card.name === prints[i].name && j !== i);
}

type CollectionProps = {
  prints?: readonly Card[];
  scrub?: Scrub;
  current: number;
  playing: boolean;
  single: boolean;
  oneCard: boolean;
  mode: number;
  lightsRef: React.RefObject<typeof initialLights>;
  cycle: () => void;
  saveSlot: HTMLSpanElement | null;
  inspect: (index: number) => void;
};

export function Collection({
  prints = cards,
  scrub,
  current,
  playing,
  single,
  oneCard,
  mode,
  lightsRef,
  cycle,
  saveSlot,
  inspect,
}: CollectionProps) {
  const character = prints[current].name;
  const deck = useMemo(() => createDeck(prints), [prints]);
  useEffect(() => deck.dispose, [deck]);

  return (
    <section
      className="stage flex items-center justify-center"
      aria-label="Holographic cards"
    >
      <div
        className="deck"
        data-single={oneCard}
        style={{ "--foil": prints[current].accent } as React.CSSProperties}
      >
        {prints.map((card, i) => (
          <CardView
            key={card.id}
            card={card}
            index={i}
            playing={playing && card.name === character}
            visible={oneCard ? i === current : card.name === character}
            deck={deck}
            saveSlot={saveSlot}
            lightsRef={lightsRef}
            mode={mode}
            single={single}
            inspect={inspect}
          />
        ))}
        {playing && (
          <Transition
            key={String(scrub?.gold)}
            prints={prints}
            current={current}
            deck={deck}
            mode={mode}
            lightsRef={lightsRef}
            cycle={cycle}
            scrub={scrub}
          />
        )}
        {oneCard &&
          ["Previous", "Next"].map((direction) => (
            <button
              key={direction}
              className={`card-arrow ${direction.toLowerCase()}`}
              aria-label={direction + " card"}
              onClick={cycle}
            >
              <span className="arrow-plate" aria-hidden="true">
                <svg viewBox="0 0 28 32">
                  <path fill="#fff" d="M4 2h8l13 14h-8Z" />
                  <path fill="currentColor" d="M17 16h8L12 30H4Z" />
                  <path fill="currentColor" opacity=".65" d="m4 11 5 5-5 5Z" />
                </svg>
              </span>
            </button>
          ))}
      </div>
    </section>
  );
}

type Deck = ReturnType<typeof createDeck>;
type Scrub = {
  value: number;
  running: boolean;
  gold: boolean;
  seek: (value: number) => void;
};

function Transition({
  prints,
  current,
  deck,
  mode,
  lightsRef,
  cycle,
  scrub,
}: Pick<
  CollectionProps,
  "current" | "mode" | "lightsRef" | "cycle" | "scrub"
> & {
  prints: readonly Card[];
  deck: Deck;
}) {
  const overlay = useRef<HTMLSpanElement>(null);
  const [player, setPlayer] =
    useState<Awaited<ReturnType<typeof createReveal>>>();
  const complete = useEffectEvent(cycle);
  const source = prints[current];
  const reverse =
    "art" in source ? source.label === "Front" : source.rarity === "UR";
  const gold = scrub?.gold ?? prints[current].name === "Frieza";
  const position = useEffectEvent(() => scrub?.value ?? (reverse ? 1 : 0));
  const progress = useEffectEvent((value: number) => scrub?.seek(value));
  const pausedAt = scrub && !scrub.running ? scrub.value : undefined;

  // The editor and Demo reveal the actual finished cards, including the last
  // light position on each. Scrubbing reuses these two textures.
  useLayoutEffect(() => {
    let cancelled = false;
    let active: Awaited<ReturnType<typeof createReveal>> | undefined;

    async function snapshot(index: number) {
      const print = await deck.load(index);
      if (cancelled) return;
      const copy = sheet();
      print.draw(cardLight(prints[index], index, mode, lightsRef.current));
      copy.drawImage(print.canvas, 0, 0);
      return copy.canvas;
    }

    async function start() {
      const other = otherEdition(current, prints);
      const [first, second] = await Promise.all([
        snapshot(reverse ? other : current),
        snapshot(reverse ? current : other),
      ]);
      if (cancelled || !first || !second) return;
      const result = await createReveal([first, second], gold);
      if (cancelled) {
        result.dispose();
        return;
      }
      active = result;
      overlay.current?.replaceChildren(result.canvas);
      setPlayer(result);
    }
    start().catch((error) => {
      if (!cancelled) {
        console.warn("Switching prints without a transition", error);
        complete();
      }
    });
    return () => {
      cancelled = true;
      active?.canvas.remove();
      active?.dispose();
    };
  }, [current, deck, mode, lightsRef, prints, reverse, gold]);

  useLayoutEffect(() => {
    if (!player) return;
    const from = position();
    player.draw(from);
    if (pausedAt !== undefined) return;
    return playReveal(
      from,
      reverse ? 0 : 1,
      (t) => {
        player.draw(t);
        progress(t);
      },
      complete,
    );
  }, [player, reverse, pausedAt]);

  return <span className="edition-reveal" aria-hidden="true" ref={overlay} />;
}

type CardProps = Pick<
  CollectionProps,
  "mode" | "single" | "inspect" | "lightsRef" | "saveSlot" | "playing"
> & {
  card: Card;
  index: number;
  visible: boolean;
  deck: Deck;
};

const clamp = (v: number) => Math.min(1, Math.max(0, v));

function CardView({
  card,
  index,
  visible,
  playing,
  deck,
  saveSlot,
  lightsRef,
  mode,
  single,
  inspect,
}: CardProps) {
  const title = cardTitle(card);
  const holder = useRef<HTMLSpanElement>(null);
  const [loaded, setLoaded] = useState<{ deck: Deck; finish?: Finish }>();
  const finish = loaded?.deck === deck ? loaded.finish : undefined;
  const failed = loaded?.deck === deck && !loaded.finish;
  const frame = useRef(0);

  useEffect(() => {
    // Prepare the destination while the source remains visible.
    if ((!visible && !playing) || finish) return;
    let active = true;
    deck.load(index).then(
      (result) => {
        if (active) setLoaded({ deck, finish: result });
      },
      () => {
        if (active) setLoaded({ deck });
      },
    );
    return () => {
      active = false;
    };
  }, [deck, index, visible, playing, finish]);

  useLayoutEffect(() => {
    if (!visible || !finish) return;
    holder.current?.replaceChildren(finish.canvas);
    return () => finish.canvas.remove();
  }, [visible, finish]);

  useLayoutEffect(() => {
    if (!visible || !finish) return;
    finish.draw(cardLight(card, index, mode, lightsRef.current));
    return () => {
      cancelAnimationFrame(frame.current);
      frame.current = 0;
    };
  }, [visible, finish, lightsRef, index, mode, card]);

  function illuminate(e: React.PointerEvent) {
    if (!finish || mode === 2) return;
    const box = e.currentTarget.getBoundingClientRect();
    lightsRef.current[index] = {
      x: clamp((e.clientX - box.left) / box.width),
      y: clamp((e.clientY - box.top) / box.height),
    };
    if (frame.current) return;
    frame.current = requestAnimationFrame(() => {
      frame.current = 0;
      finish.draw(cardLight(card, index, mode, lightsRef.current));
    });
  }

  const save = (
    <button
      aria-label={"Save " + title + " PNG"}
      title="Save PNG"
      disabled={!finish || playing}
      onClick={() =>
        finish &&
        download(
          finish,
          cardLight(card, index, mode, lightsRef.current),
          "art" in card ? card.id : title.toLowerCase().replace(" ", "-"),
        )
      }
    >
      <Download /> {!saveSlot && "Save"}
    </button>
  );

  return (
    <article className={visible ? card.id : "hidden " + card.id}>
      <span
        className="face"
        onPointerDown={illuminate}
        onPointerMove={illuminate}
        ref={holder}
        role="img"
        aria-label={!("art" in card) ? title + " · " + card.series : title}
        style={
          visible && !("art" in card)
            ? { backgroundImage: `url(./${card.id}.webp)` }
            : undefined
        }
      />
      {saveSlot ? (
        visible && createPortal(save, saveSlot)
      ) : (
        <div className="under flex items-center justify-between">
          <button
            aria-label={
              single
                ? "art" in card
                  ? "Compare cards"
                  : "Back to collection view"
                : "Inspect " + title
            }
            onClick={() => inspect(index)}
          >
            {single ? <Minimize /> : <Maximize />}{" "}
            {single ? ("art" in card ? "Compare" : "Back") : "Inspect"}
          </button>
          {save}
        </div>
      )}
      {failed && <p role="alert">Card finish unavailable. Reload to retry.</p>}
    </article>
  );
}
