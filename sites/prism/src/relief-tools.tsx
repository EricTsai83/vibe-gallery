import { Brush, Eraser, Sun, Undo2 } from "lucide-react";
import { useRef, type PointerEvent } from "react";
import { EffectSwitch } from "./effects";
import { width, height } from "./print";
import type { Relief, Stroke } from "./relief";

const tools = { Light: Sun, Brush, Erase: Eraser };
export type Tool = keyof typeof tools;

function Slider({
  name,
  value,
  change,
  size = false,
}: {
  name: string;
  value: number;
  change: (value: number) => void;
  size?: boolean;
}) {
  return (
    <label className="property-row">
      <span>{name}</span>
      <input
        aria-label={name}
        type="range"
        min={size ? 12 : 0}
        max={size ? 300 : 100}
        value={value}
        onChange={(e) => change(+e.target.value)}
      />
      <output>
        {value}
        {size ? "px" : "%"}
      </output>
    </label>
  );
}

export function ReliefTools({
  relief,
  change,
  tool,
  select,
  size,
  resize,
}: {
  relief: Relief;
  change: (patch: Partial<Relief>) => void;
  tool: Tool;
  select: (tool: Tool) => void;
  size: number;
  resize: (size: number) => void;
}) {
  const { auto, strokes, depth, shine } = relief;
  return (
    <div className="relief-tools">
      <div className="property-row relief-actions">
        <EffectSwitch
          name="Auto"
          enabled={auto}
          toggle={() => change({ auto: !auto })}
        />
        <button
          disabled={!strokes.length}
          onClick={() => change({ strokes: strokes.slice(0, -1) })}
        >
          <Undo2 /> Undo
        </button>
        <button
          disabled={!strokes.length}
          onClick={() => change({ strokes: [] })}
        >
          Clear strokes
        </button>
      </div>
      <div className="segmented" role="group" aria-label="Relief tools">
        {Object.entries(tools).map(([name, Icon]) => (
          <button
            key={name}
            aria-pressed={tool === name}
            onClick={() => select(name as Tool)}
          >
            <Icon /> {name}
          </button>
        ))}
      </div>
      {tool !== "Light" && (
        <Slider name="Brush size" value={size} change={resize} size />
      )}
      <Slider
        name="Depth"
        value={depth}
        change={(depth) => change({ depth })}
      />
      <Slider
        name="Reflection"
        value={shine}
        change={(shine) => change({ shine })}
      />
    </div>
  );
}

// Keep the guide off the print and update only the path during a gesture.
// Commit once on release so touch drawing never waits for a new normal map.
export function StrokeOverlay({
  erase,
  size,
  commit,
}: {
  erase: boolean;
  size: number;
  commit: (stroke: Stroke) => void;
}) {
  const line = useRef<SVGPathElement>(null);
  const ring = useRef<SVGCircleElement>(null);
  function point(e: PointerEvent<SVGSVGElement>) {
    const box = e.currentTarget.getBoundingClientRect();
    const x = Math.round(((e.clientX - box.left) * width) / box.width);
    const y = Math.round(((e.clientY - box.top) * height) / box.height);
    ring.current!.setAttribute("cx", String(x));
    ring.current!.setAttribute("cy", String(y));
    return x + " " + y;
  }
  return (
    <svg
      className="stroke-overlay"
      viewBox={`0 0 ${width} ${height}`}
      aria-hidden="true"
      onPointerDown={(e) => {
        if (!e.isPrimary || e.button !== 0) return;
        e.currentTarget.setPointerCapture(e.pointerId);
        const p = point(e);
        // WebKit skips zero-length strokes, including single taps.
        line.current!.setAttribute("d", `M${p} l0.1 0`);
      }}
      onPointerMove={(e) => {
        if (!e.isPrimary) return;
        const p = point(e);
        if (e.currentTarget.hasPointerCapture(e.pointerId)) {
          const el = line.current!;
          el.setAttribute("d", el.getAttribute("d") + " L" + p);
        }
      }}
      onPointerUp={(e) => {
        if (!e.currentTarget.hasPointerCapture(e.pointerId)) return;
        const path = line.current!.getAttribute("d") + " L" + point(e);
        commit({ path, erase, size });
      }}
      onLostPointerCapture={() => line.current?.removeAttribute("d")}
      onPointerLeave={() => ring.current!.setAttribute("cx", "-500")}
    >
      <path
        ref={line}
        stroke={erase ? "#ff8192" : "#92f6df"}
        strokeOpacity=".5"
        strokeWidth={size}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle
        ref={ring}
        cx="-500"
        r={size / 2}
        vectorEffect="non-scaling-stroke"
      />
    </svg>
  );
}
