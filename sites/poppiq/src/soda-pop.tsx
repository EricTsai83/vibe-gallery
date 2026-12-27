import { memo, type CSSProperties } from "react";
import { useSplash } from "./use-splash";

// Back to front. Pose is center x/y, width (% of stage) and angle (degrees).
// Each cutout also comes at half its full pixel width for phones.
// prettier-ignore
const layers = [
  { image: "wedge", full: 484, kind: "fruit", pose: [45, 9, 20, 44], roll: 5, delay: 89 },
  { image: "half", full: 486, kind: "fruit", pose: [86, 42, 18, 14], roll: 5, delay: 151 },
  { image: "orange-can", full: 464, kind: "can", pose: [66.5, 41, 30, 12] },
  { image: "strawberry-can", full: 456, kind: "can", pose: [32.5, 48, 32, -13] },
  { image: "strawberry", full: 362, kind: "fruit", pose: [17, 72, 20, -31], roll: -4, delay: 74 },
  { image: "slice", full: 532, kind: "fruit", pose: [79, 75, 28, 9], roll: 3, delay: 115 },
];

// Repeatable variation keeps the droplets in place across renders.
function sample(i: number) {
  const n = Math.sin(i * 13.17 + 4.1) * 4137.2;
  return n - Math.floor(n);
}

// Pick once so rotating a phone mid-burst never swaps a playing sheet.
// Both atlases have 48 frames, at 180 × 243 or 560 × 756 per frame.
const spray = window.matchMedia("(max-width: 760px)").matches
  ? "./splash/spray-small.webp"
  : "./splash/spray.webp";
const dropCount = 54;
const Fizz = memo(function Fizz({
  burst,
  atlas,
}: {
  burst: number;
  atlas: boolean;
}) {
  return (
    <span className="fizz" aria-hidden="true">
      <span className="impact">
        <img src={atlas ? spray : undefined} alt="" draggable="false" />
      </span>
      {Array.from({ length: dropCount }, (_, i) => {
        const seed = burst * dropCount + i;
        const side = i % 2 === 1 ? 1 : -1;
        const size = sample(seed + 89) ** 2;
        const life = 730 + size * 210;
        const angle = sample(seed + 43) * 0.78;
        const velocity =
          ((5.65 - size * 0.96 + sample(seed + 123) * 0.84) * life) / 10;
        return (
          <span
            key={i}
            className="droplet"
            style={
              {
                width: 0.49 + 2.23 * size + "%",
                "--dx": side * Math.sin(angle) * velocity * 0.42 + "cqw",
                "--dy": -Math.cos(angle) * velocity + "cqw",
                "--lag": sample(seed + 163) * 134 + "ms",
                "--life": life + "ms",
                "--fall": 6.2 * (life / 100) ** 2 + "cqw",
              } as CSSProperties
            }
          />
        );
      })}
    </span>
  );
});

// Irregular clusters around the fruit, with clear space around the wordmark.
// prettier-ignore
const beads = [
  [6, 49, 2.8], [10, 52, 1], [4, 56, 1.2], [8, 43, 1.5],
  [6, 74, 1.4], [14, 78, 2.3], [19, 81, 1.1], [23, 79, .7],
  [36, 86, 1.3], [41, 89, .7], [47, 85, 2.6], [53, 81, 1.1],
  [57, 69, 1.6], [60, 75, 2.4], [65, 79, .8], [72, 84, 1.5],
  [77, 88, 1], [94, 58, 2.1], [98, 51, 1.2], [92, 29, 1.1],
  [88, 22, 2.2], [93, 19, .8], [91, 14, 1.4], [84, 7, .9],
  [53, 16, 1.3], [50, 22, 2.7], [51, 27, .9], [53, 33, 1.1],
  [17, 13, 1.7], [20, 8, .9], [30, 5, 1.4], [12, 20, .9],
];

const bubbles = beads.map(([x, y, width], i) => (
  <span
    key={i}
    style={{
      left: x + "%",
      top: y + "%",
      width: width + "%",
      animationDelay: `calc(var(--hit) + ${160 + (90 - y) * 2.3 + sample(i) * 115}ms)`,
      animationDuration: 440 + width * 63 + "ms",
    }}
  />
));

const pieces = layers.map(
  ({ image, full, kind, pose: [x, y, width, angle], roll = 0, delay = 0 }) => (
    <span
      key={image}
      className={`piece ${kind} ${image}`}
      style={
        {
          left: x + "%",
          top: y + "%",
          width: width + "%",
          "--angle": angle + "deg",
          "--roll": roll + "deg",
          "--side": x < 50 ? -1 : 1,
          "--delay": delay + "ms",
        } as CSSProperties
      }
    >
      <span className="cutout">
        <img
          src={`./splash/${image}.webp`}
          srcSet={`./splash/${image}-${Math.round(full / 2)}.webp ${Math.round(full / 2)}w, ./splash/${image}.webp ${full}w`}
          // The stage spans 97vw on portrait screens and at most 66vw otherwise.
          sizes={`(max-aspect-ratio: 4/5) ${width * 0.97}vw, ${width * 0.66}vw`}
          alt=""
          draggable="false"
        />
      </span>
    </span>
  ),
);

export default memo(function SodaPop() {
  const {
    stage,
    ready,
    clinking,
    playAtlas,
    loadSpray,
    fetchAtlas,
    burst,
    splash,
    finish,
  } = useSplash();
  return (
    <>
      <h1 aria-label="Poppiq">
        {Array.from("Poppiq", (letter, index) => (
          <span
            key={index}
            style={
              {
                "--i": index,
                "--distance": Math.abs(index - 3),
              } as CSSProperties
            }
            aria-hidden="true"
          >
            {letter}
          </span>
        ))}
      </h1>
      <span id="splash-description" className="sr-only">
        Clink the strawberry and blood orange Poppiq cans to send sparkling
        water flying.
      </span>
      <button
        ref={stage}
        className="splash"
        data-ready={ready}
        aria-label="Pop the bubbles"
        aria-describedby="splash-description"
        data-popped={burst % 2 === 1}
        data-opening={burst === 0}
        data-clinking={clinking}
        data-spray={playAtlas}
        onClick={splash}
        onAnimationEnd={(event) => {
          if (event.animationName === "cheers") finish();
        }}
      >
        {loadSpray && (
          <>
            <span className="bubbles" aria-hidden="true">
              {bubbles}
            </span>
            <Fizz burst={burst} atlas={fetchAtlas} />
          </>
        )}
        {pieces}
        <span className="glint" aria-hidden="true" />
      </button>
    </>
  );
});
