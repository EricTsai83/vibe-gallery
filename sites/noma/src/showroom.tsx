import { useEffect, useRef, useState, type ReactNode } from "react";
import { ArrowUpRight, Hand, Menu, MousePointer2, X } from "lucide-react";
import Photo from "./photo";
import { roomPieces as pieces, price, type Piece } from "./catalog";
import Room from "./room";

const orientation = matchMedia("(max-aspect-ratio: 4/5)");

type Props = {
  inspect: (piece: Piece) => void;
  browse: () => void;
  prepareShop: () => void;
  journal: () => void;
  bag: ReactNode;
};

export default function Showroom({
  inspect,
  browse,
  prepareShop,
  journal,
  bag,
}: Props) {
  const [portrait, setPortrait] = useState(orientation.matches);
  const [failed, setFailed] = useState(false);
  const [ready, setReady] = useState(false);
  const bar = useRef<HTMLElement>(null);
  const menuButton = useRef<HTMLButtonElement>(null);
  const [menu, openMenu] = useState(false);
  const [selected, highlight] = useState<number | null>(null);
  const piece = selected === null ? null : pieces[selected];

  useEffect(() => {
    function rotate() {
      highlight(null);
      setFailed(false);
      setReady(false);
      setPortrait(orientation.matches);
    }
    orientation.addEventListener("change", rotate);
    return () => orientation.removeEventListener("change", rotate);
  }, []);

  useEffect(() => {
    if (!menu) return;
    bar.current
      ?.querySelector<HTMLAnchorElement>("nav a")
      ?.focus({ preventScroll: true });
    function dismiss(event: Event) {
      if (!bar.current?.contains(event.target as Node)) openMenu(false);
    }
    function escape(event: KeyboardEvent) {
      if (event.key === "Escape") {
        openMenu(false);
        menuButton.current?.focus();
      }
    }
    document.addEventListener("keydown", escape);
    document.addEventListener("pointerdown", dismiss);
    document.addEventListener("focusin", dismiss);
    return () => {
      document.removeEventListener("keydown", escape);
      document.removeEventListener("pointerdown", dismiss);
      document.removeEventListener("focusin", dismiss);
    };
  }, [menu]);

  useEffect(() => {
    if (!document.getElementById("opening")) return;
    let cancelled = false;
    function reveal() {
      if (cancelled) return;
      document.getElementById("root")!.inert = false;
      document.getElementById("opening")?.remove();
    }
    if (ready) void document.fonts.ready.then(reveal);
    const timeout = window.setTimeout(reveal, 8000);
    return () => {
      cancelled = true;
      window.clearTimeout(timeout);
    };
  }, [ready]);

  function choose(index: number) {
    highlight(null);
    inspect(pieces[index]);
  }

  return (
    <section
      id="top"
      className="hero"
      aria-labelledby="showroom-title"
      data-portrait={portrait}
    >
      <div className="photograph" data-fallback={failed}>
        <Photo
          key={portrait ? "portrait" : "wide"}
          src={
            failed
              ? pieces[0].image
              : portrait
                ? "./portrait.webp"
                : "./room.webp"
          }
          alt={
            failed
              ? pieces[0].name
              : "Moss chair, Dune sofa, Cloud paper lamp and oak table overlooking the sea"
          }
          fetchPriority="high"
          draggable={false}
          onLoad={async (e) => {
            const image = e.currentTarget;
            await image.decode().catch(() => {});
            if (image.isConnected) setReady(true);
          }}
          onError={() => {
            if (failed) setReady(true);
            else setFailed(true);
          }}
        />
        {!failed && ready && (
          <Room
            portrait={portrait}
            names={pieces.map((p) => p.name)}
            selected={selected}
            highlight={highlight}
            inspect={choose}
          />
        )}
      </div>
      <div className="shade" />
      <header ref={bar} className="topbar" onClick={() => openMenu(false)}>
        <a className="logo" href="#top">
          noma
        </a>
        <nav id="navigation" aria-label="Main" data-open={menu}>
          <a
            href="#shop"
            onFocus={prepareShop}
            onPointerEnter={prepareShop}
            onClick={browse}
          >
            Shop
          </a>
          <a href="#about" onClick={prepareShop}>
            Studio
          </a>
          <button onClick={journal}>Journal</button>
        </nav>
        <div className="tools">
          {bag}
          <button
            ref={menuButton}
            aria-controls="navigation"
            className="menu"
            aria-expanded={menu}
            aria-label="Menu"
            onClick={(event) => {
              event.stopPropagation();
              openMenu(!menu);
            }}
          >
            {menu ? <X /> : <Menu />}
          </button>
        </div>
      </header>
      <div className="intro">
        <h1 className="scene-title" id="showroom-title">
          Quiet <em>Living</em>
        </h1>
        {failed ? (
          <button className="cta" onClick={() => choose(0)}>
            View {pieces[0].name} <ArrowUpRight size={18} />
          </button>
        ) : (
          <a
            className="cta"
            href="#shop"
            onPointerEnter={prepareShop}
            onFocus={prepareShop}
            onClick={browse}
          >
            Shop collection <ArrowUpRight size={18} />
          </a>
        )}
      </div>
      {!failed && (
        <div className="guide" aria-hidden="true">
          {piece ? (
            <span key={piece.name}>
              {piece.name} <i>·</i> {price(piece.price)}
            </span>
          ) : (
            <>
              <span className="mouse">
                <MousePointer2 size={16} />
                Hover over a piece
              </span>
              <span className="touch">
                <Hand size={16} />
                Press and hold a piece
              </span>
            </>
          )}
        </div>
      )}
    </section>
  );
}
