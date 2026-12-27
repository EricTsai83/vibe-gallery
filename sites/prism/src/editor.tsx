import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type PointerEvent,
} from "react";
import {
  Download,
  ImagePlus,
  Layers,
  LockKeyhole,
  Move,
  PanelsTopLeft,
  Plus,
  RotateCcw,
  Sparkles,
  Trash2,
  Type,
  Upload,
  ZoomIn,
} from "lucide-react";
import { createPortal } from "react-dom";
import { height, sheet, width, type ReliefSurface } from "./print";
import { ETCH, hasEtch, liveFinish, MATTE, savePng, type Finish } from "./renderer";
import { FinishControls } from "./effects";
import {
  blank,
  centered,
  clamp,
  example,
  fonts,
  formats,
  layouts,
  compose,
  paintText,
  placement,
  readArtwork,
  type Design,
  type Lettering,
  type Position,
} from "./composition";
import type { StudioProps } from "./studio";
import { defaultRelief, type Relief } from "./relief";
import { ReliefTools, StrokeOverlay, type Tool } from "./relief-tools";
import "./editor.css";

const tabs = {
  Layout: PanelsTopLeft,
  Text: Type,
  Relief: Layers,
  Preview: Sparkles,
};
type Tab = keyof typeof tabs;
const sampleUrl = new URL("./reika.webp", import.meta.url).href;

function PictureInput({
  name,
  file,
  load,
}: {
  name: string;
  file?: string;
  load: (file: File) => void;
}) {
  return (
    <label className="picture-input">
      {file ? <ImagePlus /> : <Upload />}
      <span>
        <strong>{file || name}</strong>
        <small>
          {file ? "Choose a replacement" : "PNG, JPG or WebP · 5:7 ideal"}
        </small>
      </span>
      <input
        type="file"
        aria-label={name}
        accept={formats}
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) load(file);
          e.target.value = "";
        }}
      />
    </label>
  );
}

export function Editor({
  setup,
  update,
  preview,
  saveSlot,
  lightsRef,
}: StudioProps) {
  const [backSide, setBackSide] = useState(false);
  const front = setup.draft ?? { design: example, relief: defaultRelief };
  const { design, relief } = backSide && setup.cover ? setup.cover : front;
  const side = backSide ? "cover" : "draft";
  const index = backSide ? 0 : 1;
  const { artwork, layers, layout, zoom, fit } = design;
  const { finish } = setup;
  const foil = finish !== MATTE;
  const [tab, setTab] = useState<Tab>(hasEtch(finish) ? "Relief" : "Layout");
  const [tool, setTool] = useState<Tool>("Light");
  const [size, setSize] = useState(100);
  const { auto, strokes } = relief;
  const [active, setActive] = useState(0);
  const [sample, setSample] = useState<HTMLImageElement>();
  const [error, setError] = useState("");
  const [over, setOver] = useState(false);
  const [pending, setPending] = useState(false);
  const [fontsReady, setFontsReady] = useState(false);
  const canvas = useRef<HTMLCanvasElement>(null);
  const selection = useRef<HTMLSpanElement>(null);
  const bounds = useRef<ReturnType<typeof paintText>[]>([]);
  const drag = useRef<{
    start: Position;
    origin: Position;
    index: number;
  } | null>(null);
  const ticket = useRef(0);
  const textInput = useRef<HTMLInputElement>(null);
  const image = artwork?.image ?? sample;
  const layer = layers[active];
  const ready = !!image && fontsReady && !pending;
  const [ctx] = useState(sheet);
  const [live] = useState(liveFinish);
  const [compiled, setCompiled] = useState(false);
  const frame = useRef(0);
  const prepared = useRef<{
    effect: Finish | null;
    surface: ReliefSurface;
  } | null>(null);

  useEffect(() => {
    let disposed = false;
    void live.prepare({ image: ctx.canvas, silver: null }, 1).then(() => {
      if (!disposed) setCompiled(true);
    });
    return () => {
      disposed = true;
      live.dispose();
    };
  }, [ctx, live]);

  useEffect(() => {
    let stopped = false;
    Promise.allSettled([
      document.fonts.load("160px Anton"),
      document.fonts.load('700 36px "DM Sans Variable"'),
    ]).then(() => {
      if (!stopped) setFontsReady(true);
    });
    return () => {
      stopped = true;
      ticket.current = 0;
    };
  }, []);
  useEffect(() => {
    if (front.design.artwork) return;
    let stopped = false;
    const img = new Image();
    img.src = sampleUrl;
    img
      .decode()
      .then(() => {
        if (!stopped) setSample(img);
      })
      .catch(() => {
        if (!stopped) setError("Sample unavailable. Upload an image to start.");
      });
    return () => {
      stopped = true;
    };
  }, [front.design.artwork]);

  useLayoutEffect(() => {
    if (!image || !fontsReady) return;
    const result = compose(
      design,
      image,
      { ...defaultRelief, auto, strokes },
      ctx,
    );
    bounds.current = result.bounds;
    prepared.current = {
      effect: foil ? live.refresh(result.print, index) : null,
      surface: result.print.relief,
    };
  }, [
    image,
    fontsReady,
    design,
    auto,
    strokes,
    ctx,
    foil,
    live,
    index,
    compiled,
  ]);

  // Only the light changes while dragging either slider. Keep the composed
  // print, contour pixels and GPU textures alive between those frames.
  useLayoutEffect(() => {
    if (!image || !fontsReady || !prepared.current) return;
    const { effect, surface } = prepared.current;
    surface.depth = relief.depth / 100;
    surface.shine = relief.shine / 100;
    const box = bounds.current[active];
    if (selection.current && box) {
      Object.assign(selection.current.style, {
        left: ((box.x - box.w / 2) / width) * 100 + "%",
        top: ((box.y - box.h / 2) / height) * 100 + "%",
        width: (box.w / width) * 100 + "%",
        height: (box.h / height) * 100 + "%",
      });
    }
    const out = canvas.current!.getContext("2d")!;
    const draw = () => {
      frame.current = 0;
      const light = lightsRef.current[index];
      effect?.draw({ ...light, mode: finish });
      out.canvas.dataset.engine = effect?.canvas.dataset.engine ?? "canvas";
      out.clearRect(0, 0, width, height);
      out.save();
      out.beginPath();
      out.roundRect(0, 0, width, height, 58);
      out.clip();
      out.drawImage(effect?.canvas ?? ctx.canvas, 0, 0);
      out.restore();
    };
    draw();
    const el = out.canvas;
    function illuminate(e: globalThis.PointerEvent) {
      if (!effect || !e.isPrimary || drag.current) return;
      const box = el.getBoundingClientRect();
      lightsRef.current[index] = {
        x: clamp((e.clientX - box.left) / box.width, 0, 1),
        y: clamp((e.clientY - box.top) / box.height, 0, 1),
      };
      if (!frame.current) frame.current = requestAnimationFrame(draw);
    }
    el.addEventListener("pointermove", illuminate);
    el.addEventListener("pointerdown", illuminate);
    return () => {
      cancelAnimationFrame(frame.current);
      frame.current = 0;
      el.removeEventListener("pointermove", illuminate);
      el.removeEventListener("pointerdown", illuminate);
    };
  }, [
    image,
    design,
    relief,
    active,
    tab,
    finish,
    foil,
    ctx,
    fontsReady,
    live,
    compiled,
    index,
    lightsRef,
  ]);

  function editRelief(patch: Partial<Relief>) {
    update({
      [side]: { design, relief: { ...relief, ...patch } },
      result: undefined,
    });
  }
  function chooseFinish(mode: number) {
    update({ finish: mode });
    if (hasEtch(mode)) setTab("Relief");
    else if (tab === "Relief") setTab("Layout");
    setTool("Light");
  }
  function showSide(back: boolean) {
    setBackSide(back);
    setTool("Light");
    setActive(0);
    setTab("Layout");
  }
  const alternate =
    !setup.cover && front.design.layout === "Framed" && front.design.artwork;
  function openPreview() {
    const source = front.design.artwork?.image ?? sample;
    if (!source) return;
    const back: Design | undefined = alternate
      ? {
          ...front.design,
          metal: front.design.metal === "Gold" ? "Silver" : "Gold",
        }
      : setup.cover?.design;
    update({
      result: {
        front: compose(front.design, source, front.relief).print,
        back: back?.artwork
          ? compose(
              back,
              back.artwork.image,
              setup.cover?.relief ?? front.relief,
            ).print
          : null,
      },
    });
    preview();
  }
  function change(patch: Partial<Design>, nextRelief = relief) {
    update({
      [side]: { design: { ...design, ...patch }, relief: nextRelief },
      result: undefined,
    });
  }
  function editLayer(patch: Partial<Lettering>, index = active) {
    change({
      layers: layers.map((item, i) =>
        i === index ? { ...item, ...patch } : item,
      ),
    });
  }
  function reset() {
    ticket.current++;
    setPending(false);
    lightsRef.current[index] = backSide
      ? { x: 0.25, y: 0.52 }
      : { x: 0.72, y: 0.65 };
    setError("");
    showSide(backSide);
    update({
      [side]: {
        design: artwork ? { ...blank, artwork } : example,
        relief: defaultRelief,
      },
      finish: MATTE,
      result: undefined,
      gold: true,
      animate: true,
    });
  }
  async function load(file: File, back = false) {
    const id = ++ticket.current;
    setError("");
    setPending(true);
    try {
      const source = await readArtwork(file);
      if (ticket.current !== id) return;
      if (back)
        update({
          cover: {
            design: {
              ...(setup.cover?.design ?? blank),
              ...centered,
              artwork: source,
            },
            relief: defaultRelief,
          },
          result: undefined,
        });
      else {
        // Never stamp the example title onto a user's print.
        change(
          {
            ...centered,
            artwork: source,
            layers: layers.filter((item) => !item.placeholder),
            layout: design === example ? blank.layout : layout,
          },
          defaultRelief,
        );
        setActive(0);
        setTab("Layout");
      }
    } catch {
      if (ticket.current === id)
        setError("Choose a readable PNG, JPG or WebP image.");
    } finally {
      if (ticket.current === id) setPending(false);
    }
  }
  function point(e: PointerEvent<HTMLCanvasElement>) {
    const rect = e.currentTarget.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) * width) / rect.width,
      y: ((e.clientY - rect.top) * height) / rect.height,
    };
  }
  function startDrag(e: PointerEvent<HTMLCanvasElement>) {
    if (tab === "Relief" || !ready || !image || !e.isPrimary || e.button !== 0)
      return;
    const start = point(e);
    const index = bounds.current.findLastIndex(
      (b) =>
        Math.abs(start.x - b.x) <= b.w / 2 + 16 &&
        Math.abs(start.y - b.y) <= b.h / 2 + 18,
    );
    if (foil && index < 0) {
      const { dx, dy } = placement(design, image);
      if (tab !== "Layout" || (dx < 1 && dy < 1)) return;
    }
    if (index >= 0) {
      setActive(index);
      setTab("Text");
    } else setTab("Layout");
    drag.current = {
      start,
      index,
      origin: bounds.current[index] ?? placement(design, image),
    };
    e.currentTarget.setPointerCapture(e.pointerId);
  }
  function move(index: number, x: number, y: number) {
    if (!image) return;
    if (index >= 0) {
      const { w, h } = bounds.current[index];
      editLayer(
        {
          x: clamp(x, 48 + w / 2, width - 48 - w / 2),
          y: clamp(y, 48 + h / 2, height - 48 - h / 2),
        },
        index,
      );
    } else {
      const { dx, dy } = placement(design, image);
      const offset = { x: clamp(x, -dx, dx), y: clamp(y, -dy, dy) };
      if (offset.x !== design.offset.x || offset.y !== design.offset.y)
        change({ offset });
    }
  }

  const exportButton = (
    <button
      className="save-card"
      aria-label="Export PNG"
      title={width + " × " + height + " PNG"}
      disabled={!ready}
      onClick={() => savePng(canvas.current!, "card")}
    >
      <Download />
      {saveSlot ? (
        "PNG"
      ) : (
        <>
          Export PNG{" "}
          <span>
            {width} × {height}
          </span>
        </>
      )}
    </button>
  );
  return (
    <section
      className="workspace"
      aria-label="Card editor"
      data-over={over}
      onDragOver={(e) => {
        e.preventDefault();
        setOver(true);
      }}
      onDragLeave={(e) => {
        if (
          !(
            e.relatedTarget instanceof Node &&
            e.currentTarget.contains(e.relatedTarget)
          )
        )
          setOver(false);
      }}
      onDrop={(e) => {
        e.preventDefault();
        setOver(false);
        const file = e.dataTransfer.files[0];
        if (file)
          void load(file, !!(e.target as Element).closest(".cover-input"));
      }}
    >
      <div className="workbench">
        <div className="print-area">
          <div className="proof">
            <canvas
              ref={canvas}
              width={width}
              height={height}
              tabIndex={0}
              aria-label="Card preview"
              aria-describedby="drag-help"
              onPointerDown={startDrag}
              onLostPointerCapture={() => {
                drag.current = null;
              }}
              onPointerMove={(e) => {
                if (
                  !drag.current ||
                  !e.currentTarget.hasPointerCapture(e.pointerId)
                )
                  return;
                const { index, start, origin } = drag.current;
                const p = point(e);
                move(index, origin.x + p.x - start.x, origin.y + p.y - start.y);
              }}
              onKeyDown={(e) => {
                if (
                  tab === "Relief" ||
                  !ready ||
                  !image ||
                  !e.key.startsWith("Arrow")
                )
                  return;
                e.preventDefault();
                const index = tab === "Text" && layer ? active : -1;
                const { x, y } =
                  bounds.current[index] ?? placement(design, image);
                const step = e.shiftKey ? 20 : 4;
                move(
                  index,
                  x +
                    (e.key === "ArrowRight"
                      ? step
                      : e.key === "ArrowLeft"
                        ? -step
                        : 0),
                  y +
                    (e.key === "ArrowDown"
                      ? step
                      : e.key === "ArrowUp"
                        ? -step
                        : 0),
                );
              }}
            />
            {ready && tab === "Relief" && tool !== "Light" && (
              <StrokeOverlay
                key={tool}
                erase={tool === "Erase"}
                size={size}
                commit={(stroke) =>
                  editRelief({ strokes: [...relief.strokes, stroke] })
                }
              />
            )}
            {tab === "Text" && layer && (
              <span ref={selection} className="selection" />
            )}
          </div>
        </div>
        <FinishControls
          finish={finish}
          locked={pending}
          change={chooseFinish}
        />
      </div>
      <div className="inspector">
        <div className="inspector-heading">
          <h2>{artwork ? "Your card" : "Try the sample"}</h2>
          <button
            onClick={reset}
            title="Reset layout, text and relief on this side"
          >
            <RotateCcw /> Reset
          </button>
        </div>
        <PictureInput
          name={backSide ? "Replace back" : "Upload image"}
          file={artwork?.name}
          load={load}
        />
        {setup.cover && (
          <div className="segmented sides" role="group" aria-label="Edit side">
            <button aria-pressed={!backSide} onClick={() => showSide(false)}>
              Front
            </button>
            <button aria-pressed={backSide} onClick={() => showSide(true)}>
              Back
            </button>
          </div>
        )}
        {error && <p role="alert">{error}</p>}
        <div className="edit-tabs" role="group" aria-label="Editing tools">
          {Object.entries(tabs).map(([name, Icon]) => (
            <button
              key={name}
              aria-pressed={tab === name}
              onClick={() => {
                if (name === "Relief") chooseFinish(finish | ETCH);
                else setTab(name as Tab);
              }}
            >
              <Icon />
              {name}
            </button>
          ))}
        </div>
        <div className="properties" inert={pending}>
          {tab === "Layout" && (
            <>
              <div className="layout-options" role="group" aria-label="Layout">
                {layouts.map((name, i) => (
                  <button
                    key={name}
                    aria-pressed={layout === name}
                    onClick={() => change({ layout: name, ...centered })}
                  >
                    <span className={"miniature variant-" + i} />
                    {name}
                  </button>
                ))}
              </div>
              <div className="property-row">
                {layout === "Framed" ? (
                  <div
                    className="segmented metals"
                    role="group"
                    aria-label="Frame metal"
                  >
                    {(["Silver", "Gold"] as const).map((metal) => (
                      <button
                        key={metal}
                        aria-pressed={design.metal === metal}
                        onClick={() => change({ metal })}
                      >
                        {metal}
                      </button>
                    ))}
                  </div>
                ) : (
                  <span>Image fit</span>
                )}
                <div className="segmented">
                  {["Fill", "Fit"].map((name, i) => (
                    <button
                      key={name}
                      aria-pressed={fit === !!i}
                      onClick={() => change({ fit: !!i, ...centered })}
                    >
                      {name}
                    </button>
                  ))}
                </div>
                <label className="color" title="Background color">
                  <input
                    type="color"
                    aria-label="Background color"
                    value={design.background}
                    onChange={(e) => change({ background: e.target.value })}
                  />
                </label>
              </div>
              <label className="property-row">
                <ZoomIn /> Zoom
                <input
                  type="range"
                  min={100}
                  max={300}
                  aria-label="Zoom"
                  value={zoom}
                  onChange={(e) => change({ zoom: +e.target.value })}
                />
                <output>{zoom}%</output>
              </label>
            </>
          )}
          {tab === "Text" && (
            <>
              <div className="property-row">
                <select
                  aria-label="Text layer"
                  disabled={!layers.length}
                  value={active}
                  onChange={(e) => setActive(+e.target.value)}
                >
                  {!layers.length && <option>No text yet</option>}
                  {layers.map((l, i) => (
                    <option key={i} value={i}>
                      {i + 1} · {l.text || "Empty"}
                    </option>
                  ))}
                </select>
                <button
                  className="add"
                  onClick={() => {
                    change({
                      layers: [
                        ...layers,
                        {
                          text: "New text",
                          color: "#ffffff",
                          font: "Display",
                          size: 110,
                          x: width / 2,
                          y:
                            layout === "Caption" && !layers.length
                              ? 1310
                              : height / 2 - (layers.length % 5) * 128,
                        },
                      ],
                    });
                    setActive(layers.length);
                    requestAnimationFrame(() => textInput.current?.select());
                  }}
                >
                  <Plus /> Add text
                </button>
              </div>
              {layer && (
                <>
                  <div className="property-row">
                    <input
                      ref={textInput}
                      aria-label="Text content"
                      type="text"
                      value={layer.text}
                      placeholder="Type here"
                      onChange={(e) =>
                        editLayer({ text: e.target.value, placeholder: false })
                      }
                    />
                    <button
                      aria-label="Delete text"
                      onClick={() => {
                        change({
                          layers: layers.filter((_, i) => i !== active),
                        });
                        setActive(Math.max(0, active - 1));
                      }}
                    >
                      <Trash2 />
                    </button>
                  </div>
                  <div className="property-row">
                    <select
                      aria-label="Typeface"
                      value={layer.font}
                      onChange={(e) =>
                        editLayer({ font: e.target.value as Lettering["font"] })
                      }
                    >
                      {Object.keys(fonts).map((name) => (
                        <option key={name}>{name}</option>
                      ))}
                    </select>
                    <label className="color" title="Text color">
                      <input
                        type="color"
                        aria-label="Text color"
                        value={layer.color}
                        onChange={(e) => editLayer({ color: e.target.value })}
                      />
                    </label>
                  </div>
                  <label className="property-row">
                    Size
                    <input
                      type="range"
                      min={24}
                      max={300}
                      aria-label="Text size"
                      value={layer.size}
                      onChange={(e) => editLayer({ size: +e.target.value })}
                    />
                    <output>{layer.size}px</output>
                  </label>
                </>
              )}
            </>
          )}
          {tab === "Relief" && (
            <ReliefTools
              relief={relief}
              change={editRelief}
              tool={tool}
              select={setTool}
              size={size}
              resize={setSize}
            />
          )}
          {tab === "Preview" && (
            <>
              <p>
                {setup.cover
                  ? "Edit each side separately, then preview the transition."
                  : alternate
                    ? "Compare gold and silver on the same image, or add a different back."
                    : "Reveal your card from a foil back, or add your own image."}
              </p>
              <div className="cover-input property-row">
                <PictureInput
                  name="Upload card back"
                  file={setup.cover?.design.artwork?.name}
                  load={(file) => load(file, true)}
                />
                {setup.cover && (
                  <button
                    aria-label="Remove card back"
                    onClick={() => {
                      setActive(0);
                      setBackSide(false);
                      update({ cover: undefined, result: undefined });
                    }}
                  >
                    <Trash2 />
                  </button>
                )}
              </div>
              <div className="tones" role="group" aria-label="Reveal colors">
                {["Solar", "Neon"].map((name, i) => (
                  <button
                    key={name}
                    aria-pressed={setup.gold === (i === 0)}
                    onClick={() => update({ gold: i === 0, animate: true })}
                  >
                    {name}
                  </button>
                ))}
              </div>
              <button
                className="preview"
                disabled={!ready}
                onClick={openPreview}
              >
                Reveal
              </button>
            </>
          )}
          <p id="drag-help" hidden={tab === "Preview"}>
            <Move />
            {tab === "Relief"
              ? tool === "Brush"
                ? "Paint to raise details. Turn off Auto to start flat."
                : tool === "Erase"
                  ? "Drag to flatten raised areas."
                  : relief.auto
                    ? "Auto follows image contours. Drag to move the light."
                    : "Only brush strokes are raised. Drag to move the light."
              : tab === "Text"
                ? "Drag text on the card to position it."
                : foil
                  ? "Move the light over the card. Drag to crop."
                  : "Zoom in or drag to reframe your image."}
          </p>
        </div>
        <div className="export">
          {saveSlot ? createPortal(exportButton, saveSlot) : exportButton}
          <p>
            <LockKeyhole />
            {saveSlot ? `${width} × ${height} · ` : "Images stay on device · "}
            Reload clears drafts
          </p>
        </div>
      </div>
    </section>
  );
}
