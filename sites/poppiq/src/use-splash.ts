import { useEffect, useRef, useState, useSyncExternalStore } from "react";

const motion = window.matchMedia("(prefers-reduced-motion: reduce)");

function subscribe(onChange: () => void) {
  motion.addEventListener("change", onChange);
  return () => motion.removeEventListener("change", onChange);
}

// Leading edges of the first four frames, in percent of stage width from
// the bottom of the atlas. Only frames fully below the hero may run early.
const frameHeights = [24, 41, 56, 70];

function observeCrop(button: HTMLButtonElement) {
  const hero = button.parentElement!;
  const measure = () => {
    const stage = button.getBoundingClientRect();
    if (!stage.width) return;
    const depth = hero.getBoundingClientRect().bottom - stage.top;
    const crop = 173.6 - (100 * depth) / stage.width;
    const frames = frameHeights.filter((height) => height < crop).length;
    button.style.setProperty("--water-lead", (frames * 1000) / 60 + "ms");
    button.style.setProperty("--hero-depth", depth + "px");
  };

  // The headline and pitch also affect the flexible margins on tall phones.
  const observer = new ResizeObserver(measure);
  observer.observe(hero);
  for (const child of hero.children) observer.observe(child);
  measure();
  return () => observer.disconnect();
}

type Phase = "loading" | "playing" | "droplets-only" | "still";

function atlas(button: HTMLButtonElement) {
  return button.querySelector<HTMLImageElement>(".impact img");
}

export function useSplash() {
  const stage = useRef<HTMLButtonElement>(null);
  const reduced = useSyncExternalStore(subscribe, () => motion.matches);
  const [phase, setPhase] = useState<Phase>("loading");
  const [burst, setBurst] = useState(0);

  useEffect(() => observeCrop(stage.current!), []);

  useEffect(() => {
    const button = stage.current!;
    const images = Array.from(
      button.querySelectorAll<HTMLImageElement>(".cutout img"),
    );
    // Start both cans together. If the atlas misses the opening, keep the
    // lighter CSS droplets and only bring the full spray back on replay.
    const artwork = Promise.all(images.map((image) => image.decode()));
    const spray = reduced ? undefined : atlas(button);
    const water = spray?.decode().then(
      () => true,
      () => false,
    );
    let timeout: number;
    let cancelled = false;
    const deadline = new Promise<false>((resolve) => {
      timeout = window.setTimeout(() => resolve(false), 2000);
    });

    Promise.all([artwork, Promise.race([water, deadline])])
      .then(([, available]) => {
        if (!cancelled)
          setPhase(reduced ? "still" : available ? "playing" : "droplets-only");
      })
      .catch(() => {
        if (!cancelled) setPhase("still");
      })
      .finally(() => window.clearTimeout(timeout));

    return () => {
      cancelled = true;
      window.clearTimeout(timeout);
    };
  }, [reduced]);

  function splash() {
    if (phase !== "still") return;
    setBurst((n) => n + 1);
    if (!reduced) {
      const spray = atlas(stage.current!);
      setPhase(
        spray?.complete && spray.naturalWidth ? "playing" : "droplets-only",
      );
    }
  }

  return {
    stage,
    ready: phase !== "loading",
    clinking: phase === "playing" || phase === "droplets-only",
    playAtlas: phase === "playing",
    loadSpray: !reduced || burst > 0,
    burst,
    splash,
    finish: () => setPhase("still"),
  };
}
