"use client";

import { useLayoutEffect, useRef, useState } from "react";
import styles from "./work-frame.module.css";

const LOADER_DELAY_MS = 500;
const MIN_LOADER_MS = 300;
const RETRY_DELAY_MS = 12_000;

type Work = { src: string; title: string };

export default function WorkFrame(work: Work) {
  const [shown, setShown] = useState<Work | null>(null);
  // Retain only the last ready frame, until its replacement or the loader
  // takes over. Stable keys keep the browser from reloading either document.
  const frames = shown && shown.src !== work.src ? [shown, work] : [work];

  return (
    <div className={styles.stage}>
      {frames.map(({ src, title }) => (
        <Frame
          key={src}
          src={src}
          title={title}
          active={src === work.src}
          onShow={setShown}
        />
      ))}
    </div>
  );
}

function Frame({
  src,
  title,
  active,
  onShow,
}: Work & { active: boolean; onShow: (work: Work | null) => void }) {
  const frame = useRef<HTMLIFrameElement>(null);
  const [phase, setPhase] = useState<"pending" | "loading" | "retry" | "ready">(
    "pending",
  );
  const [attempt, setAttempt] = useState(0);
  const showLoader = phase === "loading" || phase === "retry";
  const visibleUntil = useRef(0);

  // Count from when React mounts the loader, even if the delay timer ran late.
  useLayoutEffect(() => {
    visibleUntil.current = showLoader ? performance.now() + MIN_LOADER_MS : 0;
  }, [showLoader]);

  // Start the delay and listen for readiness in the same commit that mounts
  // the iframe. A passive effect can run a paint later on a busy main thread.
  useLayoutEffect(() => {
    const element = frame.current!;
    let paint = 0;
    let revealTimer: number | undefined;
    const loader = window.setTimeout(() => setPhase("loading"), LOADER_DELAY_MS);
    const retry = window.setTimeout(() => setPhase("retry"), RETRY_DELAY_MS);
    const observer = new MutationObserver(check);

    function stopWaiting() {
      observer.disconnect();
      element.removeEventListener("load", check);
      window.clearTimeout(loader);
      window.clearTimeout(retry);
    }

    function reveal() {
      setPhase("ready");
      onShow({ src, title });
    }

    function check() {
      const doc = element.contentDocument;
      if (!doc || doc.URL === "about:blank" || doc.readyState !== "complete")
        return;

      // React can commit after load. A work can also keep its root inert
      // while it decodes the first image, as Noma does.
      const root = doc.getElementById("root");
      if (root && (!root.hasChildNodes() || root.inert)) {
        observer.observe(root, { childList: true, attributeFilter: ["inert"] });
        return;
      }
      stopWaiting();
      paint = requestAnimationFrame(() => {
        const remaining = visibleUntil.current - performance.now();
        if (remaining > 0) {
          revealTimer = window.setTimeout(reveal, Math.ceil(remaining));
        } else {
          reveal();
        }
      });
    }

    // On a static export the frame may already be loaded at hydration.
    element.addEventListener("load", check);
    check();
    return () => {
      stopWaiting();
      cancelAnimationFrame(paint);
      window.clearTimeout(revealTimer);
    };
  }, [src, title, attempt, onShow]);

  return (
    <>
      <iframe
        key={attempt}
        ref={frame}
        src={src}
        title={title}
        inert={!active || phase !== "ready"}
        className={phase !== "ready" ? styles.pending : undefined}
      />
      {showLoader && (
        <div
          className={styles.loader}
          role="status"
          // Release the previous work once the loader covers it.
          onAnimationEnd={() => onShow(null)}
        >
          <span className={styles.sun} aria-hidden="true" />
          <strong>{title}</strong>
          <span>Loading</span>
          {phase === "retry" && (
            <button
              onClick={() => {
                setPhase("pending");
                setAttempt(attempt + 1);
              }}
            >
              Retry
            </button>
          )}
        </div>
      )}
    </>
  );
}
