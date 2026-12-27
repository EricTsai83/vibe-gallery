import { useEffect, useRef, useState } from "react";
import { mountScene } from "./animation/scene";

export function useJourney() {
  const paper = useRef<HTMLSpanElement>(null);
  const scene = useRef<ReturnType<typeof mountScene> | null>(null);
  const [playback, setPlayback] = useState({
    loading: true,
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

  return { paper, scene, playback };
}
