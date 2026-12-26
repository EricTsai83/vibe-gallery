"use client";

// Canvas needs the original WebP pixels, including the hidden sprite sheets.
/* eslint-disable @next/next/no-img-element */
import {
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent,
} from "react";
import { sceneLink } from "./scene-link";
import { mountScene, worlds } from "./animation/scene";

const sprites = {
  broadside: "/in-motion/stag.webp",
  canoe: "/in-motion/canoe.webp",
  stag: "/in-motion/stag-rear.webp",
  crew: "/in-motion/crew.webp",
  traveler: "/in-motion/traveler.webp",
};

export default function Journey({ children }: { children: React.ReactNode }) {
  const paper = useRef<HTMLSpanElement>(null);
  const scene = useRef<ReturnType<typeof mountScene> | null>(null);
  const [playback, setPlayback] = useState({
    chosen: 0,
    running: true,
    touring: true,
    presented: 0,
    copyVisible: true,
    hintVisible: true,
  });

  useEffect(() => {
    const controller = mountScene(paper.current!, setPlayback);
    scene.current = controller;
    function selectByNumber(event: globalThis.KeyboardEvent) {
      if (
        event.ctrlKey ||
        event.metaKey ||
        event.altKey ||
        event.shiftKey ||
        event.isComposing
      )
        return;
      if (/^[1-3]$/.test(event.key)) controller.choose(Number(event.key) - 1);
    }
    document.addEventListener("keydown", selectByNumber);
    return () => {
      document.removeEventListener("keydown", selectByNumber);
      controller.dispose();
      scene.current = null;
    };
  }, []);

  function selectByArrow(event: KeyboardEvent<HTMLDivElement>) {
    if (
      event.ctrlKey ||
      event.metaKey ||
      event.altKey ||
      event.shiftKey ||
      event.nativeEvent.isComposing
    )
      return;
    if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
    event.preventDefault();
    const offset = event.key === "ArrowLeft" ? -1 : 1;
    const index = (chosen + offset + worlds.length) % worlds.length;
    event.currentTarget
      .querySelectorAll("button")
      [index].focus({ preventScroll: true });
    scene.current?.choose(index);
  }

  const { chosen, presented, running, touring, copyVisible, hintVisible } = playback;
  const world = worlds[presented];
  const selected = worlds[chosen];
  const [shared, setShared] = useState("");
  const [explored, setExplored] = useState(false);
  const messageTimer = useRef<number | undefined>(undefined);
  useEffect(() => () => clearTimeout(messageTimer.current), []);
  async function share() {
    const url = sceneLink(location.href, selected.id);
    try {
      await navigator.clipboard.writeText(url);
      setShared(selected.title + " link copied");
      clearTimeout(messageTimer.current);
      messageTimer.current = window.setTimeout(() => setShared(""), 2500);
    } catch {
      window.prompt("Copy this scene link", url);
    }
  }
  return (
    <>
      <section
        id="moon"
        className="relative isolate overflow-hidden"
        data-world={selected.id}
        data-tone={world.id}
        data-copy={copyVisible ? "visible" : "hidden"}
        style={{ "--ground": world.ground } as CSSProperties}
        aria-labelledby="story-title"
      >
        {children}
        <div
          className="scene-note pointer-events-none absolute"
          aria-live={touring ? "off" : "polite"}
          aria-atomic="true"
        >
          <div className="eyebrow flex items-center">
            <span>Scene {String(presented + 1).padStart(2, "0")}</span>
            <span className="scene-rule" />
            {world.title}
          </div>
          <p>{world.caption}</p>
        </div>
        <button
          className="painting absolute inset-0 -z-10 size-full select-none overflow-hidden"
          aria-label={
            running
              ? `Switch worlds with Enter. ${world.hint}.`
              : "Switch worlds with Enter"
          }
          onClick={(event) => {
            if (running) setExplored(true);
            scene.current?.tap(event);
          }}
        >
          {Object.entries(sprites).map(([name, src]) => (
            <img key={name} data-sprite={name} hidden src={src} alt="" />
          ))}
          <span
            ref={paper}
            className="paper pointer-events-none absolute top-0 h-full aspect-[1670/941]"
          >
            {worlds.map(({ id, src }, index) => (
              <img
                key={id}
                hidden={index !== 0}
                src={src}
                alt=""
                draggable={false}
              />
            ))}
            <canvas
              id="pigment"
              hidden
              width="1670"
              height="941"
              aria-hidden="true"
            />
            <canvas id="air" width="1560" height="878" aria-hidden="true" />
          </span>
        </button>
        <div className="scene-actions">
          <span
            className="scene-tip"
            data-visible={Boolean(shared || (running && hintVisible && !explored))}
          >
            <span role="status">{shared}</span>
            {!shared && <span aria-hidden="true">{world.hint}</span>}
          </span>
          <button
            type="button"
            aria-label="Copy scene link"
            title="Copy scene link"
            onClick={share}
          >
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d="M10 13a5 5 0 0 0 7 .5l3-3a5 5 0 0 0-7-7l-2 2M14 11a5 5 0 0 0-7-.5l-3 3a5 5 0 0 0 7 7l2-2" />
            </svg>
          </button>
        </div>
      </section>
      <div className="tools mx-auto flex max-w-[900px] items-center">
        <div
          className="worlds flex flex-1 items-center"
          role="group"
          aria-label="Choose a scene"
          onKeyDown={selectByArrow}
        >
          {worlds.map(({ id, title, src }, index) => (
            <button
              key={id}
              className="relative isolate flex flex-1 items-center overflow-hidden whitespace-nowrap text-white"
              aria-pressed={chosen === index}
              onClick={() => scene.current?.choose(index)}
            >
              <img
                className="absolute inset-0 -z-20 size-full object-cover"
                src={src}
                draggable={false}
                alt=""
              />
              {title}
            </button>
          ))}
        </div>
        <button
          id="cycle"
          className="relative flex items-center justify-center"
          aria-label="Automatically switch scenes"
          aria-pressed={touring}
          title="Automatically switch scenes"
          onClick={() => scene.current?.toggleTour()}
        >
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="m15 2 4 4-4 4M19 6H7a4 4 0 0 0-4 4v3m6 9-4-4 4-4M5 18h12a4 4 0 0 0 4-4v-3" />
          </svg>
          <span>Auto</span>
        </button>
        <button
          id="motion"
          className="flex items-center justify-center"
          aria-label={running ? "Pause animation" : "Play animation"}
          onClick={() => scene.current?.toggleMotion()}
        >
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d={running ? "M8 5v14M16 5v14" : "M7 4l12 8-12 8Z"} />
          </svg>
          <span>{running ? "Pause" : "Play"}</span>
        </button>
      </div>
    </>
  );
}
