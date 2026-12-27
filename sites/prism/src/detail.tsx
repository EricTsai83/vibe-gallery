import { useRef } from "react";
import { Move, X, ZoomIn } from "lucide-react";
import { createPortal } from "react-dom";
import { height, width } from "./print";

type Props = {
  title: string;
  disabled: boolean;
  capture: (canvas: HTMLCanvasElement) => void;
};

// A static proof of the same pixels as Save, independent of the live tilt.
export function Detail({ title, disabled, capture }: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  const viewport = useRef<HTMLDivElement>(null);
  const drag = useRef<{ x: number; y: number } | null>(null);
  function panTo(x: number, y: number) {
    const area = viewport.current!;
    area.scrollLeft = (area.scrollWidth - area.clientWidth) * x;
    area.scrollTop = (area.scrollHeight - area.clientHeight) * y;
    area.focus();
  }
  function open() {
    const area = viewport.current!;
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    capture(canvas);
    area.replaceChildren(canvas);
    dialog.current!.showModal();
    panTo(0.5, 0.25);
  }

  return (
    <>
      <button
        className="magnify"
        onClick={open}
        disabled={disabled}
        aria-label={"Zoom " + title}
        title="View at 2×"
      >
        <ZoomIn /> 2×
      </button>
      {createPortal(
        <dialog
          className="detail"
          ref={dialog}
          aria-label={title + " detail"}
          onClose={() => viewport.current?.replaceChildren()}
        >
          <div className="detail-bar">
            <strong>{title} · 2×</strong>
            <span>
              <Move /> Drag to pan
            </span>
            <button
              aria-label="Close detail"
              onClick={() => dialog.current?.close()}
            >
              <X />
            </button>
          </div>
          <div
            className="detail-area"
            ref={viewport}
            tabIndex={0}
            role="region"
            aria-label={title + " enlarged. Drag or use arrow keys to pan."}
            onKeyDown={(e) => {
              if (e.metaKey || e.altKey || e.ctrlKey) return;
              const step = e.shiftKey ? 180 : 48;
              const dx =
                e.key === "ArrowRight"
                  ? step
                  : e.key === "ArrowLeft"
                    ? -step
                    : 0;
              const dy =
                e.key === "ArrowDown" ? step : e.key === "ArrowUp" ? -step : 0;
              if (!dx && !dy) return;
              e.preventDefault();
              e.currentTarget.scrollBy(dx, dy);
            }}
            onPointerDown={(e) => {
              if (e.pointerType !== "mouse" || e.button !== 0) return;
              const area = e.currentTarget;
              area.setPointerCapture(e.pointerId);
              drag.current = {
                x: e.clientX + area.scrollLeft,
                y: e.clientY + area.scrollTop,
              };
            }}
            onPointerMove={(e) => {
              if (!drag.current) return;
              e.currentTarget.scrollTo(
                drag.current.x - e.clientX,
                drag.current.y - e.clientY,
              );
            }}
            onLostPointerCapture={() => {
              drag.current = null;
            }}
          />
          <div
            className="detail-jumps"
            role="group"
            aria-label="Jump to print detail"
          >
            <button onClick={() => panTo(0.5, 0.25)}>Portrait</button>
            <button onClick={() => panTo(0, 0)}>Frame</button>
            <button onClick={() => panTo(0, 1)}>Title</button>
            <button onClick={() => panTo(1, 1)}>Seal</button>
          </div>
        </dialog>,
        document.body,
      )}
    </>
  );
}
