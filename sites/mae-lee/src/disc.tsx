import { useEffect, useRef, useState, type PointerEvent } from "react";
import { Rotate3D } from "lucide-react";
import { AirKiss, Monogram } from "./wordmark";

function DiscLabel() {
  return (
    <span className="disc-label">
      <Monogram />
      <AirKiss />
      <svg className="disc-type" viewBox="0 0 400 400" fill="currentColor">
        <defs>
          <path
            id="label-ring"
            d="M200 23a177 177 0 1 1 0 354a177 177 0 1 1 0-354"
          />
        </defs>
        <circle
          cx="200"
          cy="200"
          r="189"
          fill="none"
          stroke="currentColor"
          strokeWidth=".8"
        />
        <text fontSize="8.6" fontWeight="750" letterSpacing="1.7">
          {[0, 25, 50, 75].map((offset) => (
            <textPath
              key={offset}
              href="#label-ring"
              startOffset={offset + "%"}
            >
              ✦　 MAE LEE　 /　 AIR KISS　 •　 1ST MINI ALBUM
            </textPath>
          ))}
        </text>
        <g fill="none" stroke="currentColor" strokeWidth="1">
          <ellipse
            cx="319"
            cy="200"
            rx="34"
            ry="9"
            transform="rotate(-29 319 200)"
          />
          <circle cx="200" cy="200" r="75" strokeDasharray="1 3" />
        </g>
        <path d="M319 167Q321 197 345 200Q321 203 319 233Q317 203 293 200Q317 197 319 167M343 166Q344 177 353 178Q344 179 343 190Q342 179 333 178Q342 177 343 166" />
        <g textAnchor="middle" fontWeight="800" letterSpacing="1">
          <text x="81" y="199" fontSize="13">
            CD 01
          </text>
          <text x="81" y="211" fontSize="7">
            ML–AK–001
          </text>
        </g>
      </svg>
    </span>
  );
}

// The print moves with the disc. The reflected light responds to the angle of the case.
function tilt(event: PointerEvent<HTMLButtonElement>) {
  if (
    event.pointerType !== "mouse" ||
    window.matchMedia("(prefers-reduced-motion: reduce)").matches
  )
    return;
  const button = event.currentTarget;
  const rect = button.getBoundingClientRect();
  const x = (event.clientX - rect.left) / rect.width - 0.5;
  const y = (event.clientY - rect.top) / rect.height - 0.5;
  button.style.setProperty("--tilt-x", -y * 11 + "deg");
  button.style.setProperty("--tilt-y", x * 14 + "deg");
  button.style.setProperty("--light", (x - y) * 42 + "deg");
}

export function AlbumPackage({ ko, turns }: { ko: boolean; turns: number }) {
  const artwork = useRef<HTMLButtonElement>(null);
  const [inPosition, setInPosition] = useState(false);
  const [view, setView] = useState<"cover" | "disc">();
  const revealed = inPosition || view !== undefined || turns > 0;

  useEffect(() => {
    if (revealed) return;
    const box = artwork.current!;
    function checkPosition() {
      // Measure the stationary button, independent of the animated sleeve and track list.
      const { top, height } = box.getBoundingClientRect();
      const center = top + height / 2;
      if (
        center <= innerHeight * 0.6 &&
        center >= Math.min(height, innerHeight) * 0.4
      ) {
        setInPosition(true);
      }
    }
    checkPosition();
    window.addEventListener("scroll", checkPosition, { passive: true });
    window.addEventListener("resize", checkPosition);
    return () => {
      window.removeEventListener("scroll", checkPosition);
      window.removeEventListener("resize", checkPosition);
    };
  }, [revealed]);

  const discInFront = view === "disc";
  const action = discInFront
    ? ko
      ? "커버 보기"
      : "View cover"
    : ko
      ? "CD 보기"
      : "View disc";

  return (
    <button
      ref={artwork}
      type="button"
      aria-describedby="disc-description"
      className="package"
      data-revealed={revealed}
      data-view={view}
      onPointerMove={tilt}
      onPointerLeave={({ currentTarget }) => {
        for (const name of ["--tilt-x", "--tilt-y", "--light"])
          currentTarget.style.removeProperty(name);
      }}
      onClick={() => setView(discInFront ? "cover" : "disc")}
    >
      <span hidden id="disc-description">
        {ko
          ? "은빛 날개 달린 하트가 그려진 앨범 커버와 홀로그램 CD"
          : "Air Kiss album cover with a silver winged heart and a holographic CD"}
      </span>
      <span className="album-stage" aria-hidden="true">
        <span className="disc">
          <span className="flash" key={turns} />
          <span className="disc-face">
            <span
              className="reflection"
              style={{ rotate: turns * 37 + "deg" }}
            />
            <span
              className="rotor"
              style={{ transform: `rotate(${turns * 360}deg)` }}
            >
              <DiscLabel />
            </span>
            <span className="hub" />
          </span>
        </span>
        <span className="sleeve">
          <img
            loading="lazy"
            src="./air-kiss.webp"
            srcSet="./air-kiss-400.webp 400w, ./air-kiss-800.webp 800w, ./air-kiss.webp 1254w"
            sizes="(max-width: 700px) 50vw, 27vw"
            alt=""
          />
          <Monogram />
          <AirKiss />
          <span className="jewel-case" />
          <span className="flash" />
        </span>
      </span>
      <span className="swap label">
        <Rotate3D size={18} />
        {action}
      </span>
    </button>
  );
}
