import {
  createRef,
  useCallback,
  useEffect,
  useEffectEvent,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { cardPreview } from "./card-preview";
import { Detail } from "./detail";
import { TiltCard } from "./tilt-card";
import { level, type Pose } from "./reflection";
import { createPortal } from "react-dom";
import {
  Download,
  Maximize,
  Minimize,
  Spade,
  Heart,
  Star,
  Orbit,
} from "lucide-react";
import { cards, cardTitle, sheet, type Card } from "./print";
import { createReveal, playReveal } from "./reveal";
import {
  createDeck,
  usesContour,
  download,
  ETCH,
  MATTE,
  type Finish,
  type FlatLight,
} from "./renderer";

export const initialLights = cards.map((card, i) => {
  // Keep the initial reflection below the raised hand and ki blast.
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
  tilt?: boolean;
  reveal?: () => void;
  onBlocked?: (blocked: boolean) => void;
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
  tilt = false,
  reveal = cycle,
  onBlocked,
  saveSlot,
  inspect,
}: CollectionProps) {
  const character = prints[current].name;
  const deck = useMemo(() => createDeck(prints), [prints]);
  useEffect(() => deck.dispose, [deck]);

  // The pose belongs to the position on the table, even when prints swap.
  const [slots] = useState(() =>
    [0, 1].map(() => ({
      pose: { current: level },
      overlay: createRef<HTMLSpanElement>(),
    })),
  );

  const [attempt, retry] = useState(0);
  const [loaded, setLoaded] = useState<
    Record<number, { deck: Deck; finish: Finish | null }>
  >({});
  useEffect(() => {
    let active = true;
    function load(index: number) {
      function store(result: Finish | null) {
        if (active)
          setLoaded((old) => ({ ...old, [index]: { deck, finish: result } }));
      }
      deck.load(index).then(store, () => store(null));
    }
    load(current);
    if (!oneCard || playing) load(otherEdition(current, prints));
    return () => {
      active = false;
    };
  }, [current, deck, oneCard, playing, prints, attempt]);

  const unavailable = (i: number) =>
    loaded[i]?.deck === deck && loaded[i].finish === null;
  const blocked =
    unavailable(current) ||
    (!oneCard && unavailable(otherEdition(current, prints)));
  useEffect(() => {
    onBlocked?.(blocked);
  }, [blocked, onBlocked]);
  const order = prints.map((_, i) => i);
  if (!scrub) {
    // Preserve swapped positions when returning to Flat.
    order.sort((a, b) => Number(b === current) - Number(a === current));
  }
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
        {order.map((i) => {
          const card = prints[i];
          const visible = oneCard ? i === current : card.name === character;
          if (tilt && !visible) return null;
          const position = i === current ? 0 : 1;
          const slot = slots[position];
          const print = loaded[i];
          return (
            <CardView
              key={tilt ? "tilt-" + position : card.id}
              card={card}
              index={i}
              playing={playing && visible}
              visible={visible}
              finish={print?.deck === deck ? print.finish : undefined}
              saveSlot={saveSlot}
              lightsRef={lightsRef}
              mode={mode}
              single={single}
              retry={() => {
                setLoaded((old) => {
                  const next = { ...old };
                  delete next[i];
                  return next;
                });
                retry((value) => value + 1);
              }}
              inspect={inspect}
              tilt={tilt}
              reveal={blocked ? () => {} : reveal}
              pose={slot.pose}
              overlay={slot.overlay}
            />
          );
        })}
        {playing && (
          <Transition
            key={`${scrub?.gold}-${oneCard}-${current}`}
            prints={prints}
            current={current}
            deck={deck}
            mode={mode}
            lightsRef={lightsRef}
            cycle={cycle}
            scrub={scrub}
            slots={slots}
            tilt={tilt}
            oneCard={oneCard}
          />
        )}
        {oneCard &&
          ["Previous", "Next"].map((direction) => (
            <button
              key={direction}
              className={`card-arrow ${direction.toLowerCase()}`}
              aria-label={direction + " card"}
              title={`Show ${cardTitle(prints[otherEdition(current, prints)])} instantly`}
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
  slots,
  tilt,
  oneCard,
  prints,
  current,
  deck,
  mode,
  lightsRef,
  cycle,
  scrub,
}: Pick<
  CollectionProps,
  "current" | "mode" | "lightsRef" | "cycle" | "scrub" | "tilt" | "oneCard"
> & {
  prints: readonly Card[];
  deck: Deck;
  slots: {
    pose: React.RefObject<Pose>;
    overlay: React.RefObject<HTMLSpanElement | null>;
  }[];
}) {
  const overlay = useRef<HTMLSpanElement>(null);
  const [player, setPlayer] = useState<{ draw: (t: number) => void }>();
  const complete = useEffectEvent(cycle);
  const source = prints[current];
  const reverse =
    "art" in source ? source.label === "Front" : source.rarity === "UR";
  const gold = scrub?.gold ?? prints[current].name === "Frieza";
  const position = useEffectEvent(() => scrub?.value ?? (reverse ? 1 : 0));
  const progress = useEffectEvent((value: number) => scrub?.seek(value));
  const pausedAt = scrub && !scrub.running ? scrub.value : undefined;

  // Studio keeps its preview lighting when scrubbing. In 3D each slot
  // needs both editions rendered at the angle held when playback started.
  const preview = !!scrub;
  useLayoutEffect(() => {
    let cancelled = false;
    const other = otherEdition(current, prints);
    const first = reverse ? other : current;
    const second = reverse ? current : other;
    const active = oneCard ? slots.slice(0, 1) : slots;
    const players: Awaited<ReturnType<typeof createReveal>>[] = [];
    const unmount: (() => void)[] = [];

    function snapshot(print: Finish, index: number, pose: Pose) {
      // Copy immediately after drawing, before WebGPU presents the surface.
      const copy = sheet();
      const finish = cardLight(prints[index], index, mode, lightsRef.current);
      print.draw(
        tilt
          ? { mode: finish.mode, pose }
          : preview || usesContour(prints[index], mode)
            ? finish
            : { ...finish, mode: MATTE },
      );
      copy.drawImage(print.canvas, 0, 0);
      return copy.canvas;
    }

    async function start() {
      const [a, b] = await Promise.all([deck.load(first), deck.load(second)]);
      if (cancelled) return;
      // Render the destination first. Each canvas then shows its own angle
      // while the transition shaders compile.
      function views(print: Finish, index: number) {
        const left = active[0].pose.current;
        if (oneCard) return [snapshot(print, index, left)];
        const right = active[1].pose.current;
        if (index === current) {
          const destination = snapshot(print, index, right);
          return [snapshot(print, index, left), destination];
        }
        return [snapshot(print, index, left), snapshot(print, index, right)];
      }
      const firstViews = views(a, first);
      const secondViews = views(b, second);
      await Promise.all(
        active.map(async (_, slot) => {
          const player = await createReveal(
            [firstViews[slot], secondViews[slot]],
            gold,
          );
          if (cancelled) player.dispose();
          else players[slot] = player;
        }),
      );
      if (cancelled) return;
      const previews = players.map((player, i) => {
        const preview = cardPreview(player);
        const host = (tilt ? active[i].overlay : overlay).current!;
        unmount.push(preview.mount(host));
        return preview;
      });
      // One clock keeps the two editions moving in opposite directions.
      function draw(t: number) {
        previews[0].draw(t);
        previews[1]?.draw(1 - t);
      }
      setPlayer({ draw });
    }
    start().catch((error) => {
      if (!cancelled) {
        console.warn("Switching prints without a transition", error);
        complete();
      }
    });
    return () => {
      cancelled = true;
      unmount.forEach((remove) => remove());
      players.forEach((player) => player.dispose());
    };
  }, [
    current,
    deck,
    mode,
    lightsRef,
    prints,
    reverse,
    gold,
    preview,
    tilt,
    oneCard,
    slots,
  ]);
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

  return tilt ? null : (
    <span className="edition-reveal" aria-hidden="true" ref={overlay} />
  );
}

type CardProps = Pick<
  CollectionProps,
  "tilt" | "mode" | "single" | "inspect" | "lightsRef" | "saveSlot" | "playing"
> & {
  card: Card;
  retry: () => void;
  reveal: () => void;
  index: number;
  visible: boolean;
  finish?: Finish | null;
  pose: React.RefObject<Pose>;
  overlay: React.RefObject<HTMLSpanElement | null>;
};

function Edition({ card }: { card: (typeof cards)[number] }) {
  const [Icon, name] = (
    {
      spade: [Spade, "Gold Spade"],
      heart: [Heart, "Silver Heart"],
      star: [Star, "Gold Star"],
      vortex: [Orbit, "Silver Vortex"],
    } as const
  )[card.symbol];
  return (
    <span className="edition" data-rarity={card.rarity}>
      <Icon />
      {name}
    </span>
  );
}

const clamp = (v: number) => Math.min(1, Math.max(0, v));

const matteLight = { x: 0, y: 0, mode: MATTE };
const sweepDuration = 1250;

function ease(value: number) {
  const t = clamp(value);
  return t * t * (3 - 2 * t);
}

function CardView({
  card,
  index,
  visible,
  playing,
  finish: print,
  tilt,
  pose,
  reveal,
  overlay,
  saveSlot,
  lightsRef,
  mode,
  single,
  inspect,
  retry,
}: CardProps) {
  const title = cardTitle(card);
  const inspectLabel = single
    ? "art" in card
      ? "Compare cards"
      : "Back to collection"
    : "Inspect " + title;
  const holder = useRef<HTMLSpanElement>(null);
  const frame = useRef(0);
  const hovering = useRef(false);
  const lastMode = useRef(mode);

  const finish = useMemo(() => print && cardPreview(print), [print]);
  useLayoutEffect(() => {
    if (visible && finish) return finish.mount(holder.current!);
  }, [visible, finish, tilt]);

  // The pass never changes the reflection saved for zoom and export.
  const displayed = useRef<FlatLight>(matteLight);
  const contour = usesContour(card, mode);
  const draw = useCallback((light: FlatLight) => {
    displayed.current = light;
    finish?.draw(light);
  }, [finish]);

  const settle = useCallback((next = MATTE, rest = matteLight) => {
    cancelAnimationFrame(frame.current);
    frame.current = 0;
    const prior = displayed.current;
    const preview = next !== MATTE;
    // A second selection can interrupt a pass anywhere along the card.
    // Let that light die down in place before starting at the left edge.
    const fade = prior.mode === MATTE ? 0 : preview ? 140 : 240;
    if ((!fade && !preview) || matchMedia("(prefers-reduced-motion: reduce)").matches) {
      draw(rest);
      return;
    }

    const start = performance.now();
    function tick(now: number) {
      const elapsed = Math.max(0, now - start);
      if (elapsed < fade) {
        draw({ ...prior, strength: (prior.strength ?? 1) * ease(1 - elapsed / fade) });
      } else if (preview && elapsed < fade + sweepDuration) {
        const t = (elapsed - fade) / sweepDuration;
        if (rest.mode === ETCH) {
          // Sweep across the relief, then hold the saved light.
          const travel = 1 - ease(t);
          draw({
            x: rest.x + ((rest.x < 0.5 ? 1.05 : -0.05) - rest.x) * travel,
            y: rest.y + (0.15 - rest.y) * travel,
            mode: next,
            strength: ease(t / 0.2),
          });
        } else {
          const x = -0.12 + 1.24 * ease(t);
          const strength = ease(t / 0.2) * ease((1 - t) / 0.42);
          draw({ x, y: 0.35 + x * 0.3, mode: next, strength });
        }
      } else {
        draw(rest);
        frame.current = 0;
        return;
      }
      frame.current = requestAnimationFrame(tick);
    }
    tick(start);
  }, [draw]);

  useLayoutEffect(() => {
    if (!visible || tilt) {
      hovering.current = false;
      displayed.current = matteLight;
    }
    if (!visible || !finish || tilt) return;
    const changed = lastMode.current !== mode;
    lastMode.current = mode;
    if (contour && changed && !playing && !hovering.current) {
      settle(mode, cardLight(card, index, mode, lightsRef.current));
    } else if ("art" in card || (hovering.current && !playing) || contour) {
      draw(cardLight(card, index, mode, lightsRef.current));
    } else if (changed && !playing) {
      settle(card.rarity === "SSR" && mode === ETCH ? MATTE : mode);
    } else {
      draw(matteLight);
    }
    return () => {
      cancelAnimationFrame(frame.current);
      frame.current = 0;
    };
  }, [
    visible, finish, lightsRef, index, mode, tilt, playing, card,
    contour, draw, settle,
  ]);

  function illuminate(e: React.PointerEvent) {
    if (playing || ("art" in card && mode === MATTE)) return;
    if (!hovering.current) {
      if (mode !== MATTE) {
        cancelAnimationFrame(frame.current);
        frame.current = 0;
      }
      hovering.current = true;
    }
    const box = e.currentTarget.getBoundingClientRect();
    lightsRef.current[index] = {
      x: clamp((e.clientX - box.left) / box.width),
      y: clamp((e.clientY - box.top) / box.height),
    };
    if (!finish || mode === MATTE || frame.current) return;
    frame.current = requestAnimationFrame(() => {
      frame.current = 0;
      draw(cardLight(card, index, mode, lightsRef.current));
    });
  }

  function dim() {
    if ("art" in card) return;
    hovering.current = false;
    if (!contour) settle();
  }

  function printLight() {
    const light = cardLight(card, index, mode, lightsRef.current);
    return tilt ? { pose: pose.current, mode: light.mode } : light;
  }

  const zoom = visible && !("art" in card) && (single || saveSlot) && (
    <Detail
      title={title}
      disabled={!finish || playing}
      capture={(canvas) => {
        if (!print) return;
        print.draw(printLight());
        canvas.getContext("2d")!.drawImage(print.canvas, 0, 0);
        if (!tilt) dim();
      }}
    />
  );

  const save = (
    <button
      aria-label={"Save " + title + " PNG"}
      title="Save PNG · 1060 × 1484"
      disabled={!finish || playing}
      onClick={() => {
        if (!print) return;
        download(
          print,
          printLight(),
          "art" in card ? card.id : title.toLowerCase().replace(" ", "-"),
        );
        if (!tilt) dim();
      }}
    >
      <Download />{" "}
      {saveSlot ? <span className="download-type">PNG</span> : "Save"}
    </button>
  );

  const face = (
    <span
      className="face"
      onPointerEnter={tilt || "art" in card ? undefined : illuminate}
      onPointerDown={tilt ? undefined : illuminate}
      onPointerMove={tilt ? undefined : illuminate}
      onPointerLeave={tilt ? undefined : dim}
      onPointerCancel={tilt ? undefined : dim}
      ref={holder}
      role="img"
      aria-busy={visible && finish === undefined}
      aria-label={!("art" in card) ? title + " · " + card.series : title}
      style={
        visible && !finish && !("art" in card)
          ? {
              backgroundImage: `url(./thumbs/${card.id}.webp)`,
            }
          : undefined
      }
    />
  );
  const transition = playing && (
    <span className="edition-reveal" aria-hidden="true" ref={overlay} />
  );

  return (
    <article className={visible ? card.id : "hidden " + card.id}>
      {tilt && !("art" in card) ? (
        <TiltCard
          label={`Switch to ${cardTitle(cards[otherEdition(index)])}`}
          playing={playing}
          reveal={reveal}
          finish={finish ?? undefined}
          mode={card.rarity === "SSR" && mode === ETCH ? 0 : mode}
          pose={pose}
        >
          {face}
          {transition}
        </TiltCard>
      ) : (
        face
      )}
      {saveSlot ? (
        visible && (
          <>
            {createPortal(save, saveSlot)}
            {!("art" in card) && (
              <div className="mobile-edition" role="status">
                <Edition card={card} />
                <span className="edition-count">
                  {card.rarity} · {card.rarity === "SSR" ? "1" : "2"} of 2
                </span>
                {zoom}
              </div>
            )}
          </>
        )
      ) : (
        <div className="under flex items-center justify-between">
          {!("art" in card) && <Edition card={card} />}
          <button
            aria-label={inspectLabel}
            title={inspectLabel}
            disabled={(!finish && !single) || playing}
            onClick={() => inspect(index)}
          >
            {single ? <Minimize /> : <Maximize />}{" "}
            {single ? ("art" in card ? "Compare" : "Back") : "Inspect"}
          </button>
          {zoom}
          {save}
        </div>
      )}
      {visible && finish === undefined && !("art" in card) && (
        <span className="preparing" role="status">
          Loading {card.rarity}…
        </span>
      )}
      {visible && finish === null && (
        <div className="print-error" role="alert">
          <span>{title} print unavailable</span>
          <button onClick={retry}>Retry</button>
        </div>
      )}
    </article>
  );
}
