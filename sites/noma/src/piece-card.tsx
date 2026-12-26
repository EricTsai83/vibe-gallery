import { useRef } from "react";
import { ArrowUpRight } from "lucide-react";
import { price, type Piece } from "./catalog";
import { useOrbit } from "./use-orbit";
import Photo from "./photo";

export default function PieceCard({
  piece: p,
  showPhotos,
  inspect,
}: {
  piece: Piece;
  showPhotos: boolean;
  inspect: () => void;
}) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const press = useRef({ x: 0, y: 0, dragged: false });
  const { move, leave } = useOrbit(canvas, showPhotos ? p.model : undefined);

  return (
    <button
      className="text-left"
      aria-haspopup="dialog"
      onPointerDown={(event) => {
        if (event.isPrimary && event.button === 0)
          press.current = {
            x: event.clientX,
            y: event.clientY,
            dragged: false,
          };
      }}
      onClick={(event) => {
        // A drag can end with a click on the same button. Keyboard
        // activation has no pointer gesture and must still open the piece.
        if (event.detail === 0 || !press.current.dragged) inspect();
      }}
      onPointerEnter={(event) => {
        if (event.pointerType !== "touch") move();
      }}
      onPointerMove={(event) => {
        if (event.isPrimary && (event.buttons & 1) !== 0) {
          const start = press.current;
          if (Math.hypot(event.clientX - start.x, event.clientY - start.y) > 12)
            start.dragged = true;
        }
        if (event.pointerType === "touch") return;
        const rect = canvas.current!.getBoundingClientRect();
        move(
          ((event.clientX - rect.left) / rect.width) * 2 - 1,
          Math.min(1, ((event.clientY - rect.top) / rect.height) * 2 - 1),
        );
      }}
      onPointerLeave={leave}
      onPointerCancel={leave}
      onFocus={(event) => {
        if (event.currentTarget.matches(":focus-visible")) move();
      }}
      onBlur={leave}
    >
      <div className="product-photo">
        {showPhotos && (
          <Photo
            className="piece-overview"
            draggable={false}
            poster={p.model && `./${p.model}-still.avif`}
            thumbnail
            src={p.image}
            alt=""
            decoding="async"
          />
        )}
        <canvas className="orbit" aria-hidden="true" ref={canvas} />
      </div>
      <h3>
        {p.name}
        <ArrowUpRight aria-hidden="true" />
      </h3>
      <div className="piece-caption">
        {price(p.price)}
        <span className="material-note" data-texture={p.texture}>
          {p.material}
        </span>
      </div>
    </button>
  );
}
