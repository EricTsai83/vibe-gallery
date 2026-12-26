"use client";

import { useEffect, useRef, useState } from "react";
import styles from "./work-frame.module.css";

export default function WorkFrame({
  src,
  title,
}: {
  src: string;
  title: string;
}) {
  const frame = useRef<HTMLIFrameElement>(null);
  const [ready, setReady] = useState(false);
  const [slow, setSlow] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const element = frame.current!;
    let paint = 0;
    const timeout = window.setTimeout(() => setSlow(true), 12000);
    const observer = new MutationObserver(check);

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
      observer.disconnect();
      window.clearTimeout(timeout);
      paint = requestAnimationFrame(() => setReady(true));
    }

    // On a static export the frame may already be loaded at hydration.
    element.addEventListener("load", check);
    check();
    return () => {
      element.removeEventListener("load", check);
      observer.disconnect();
      window.clearTimeout(timeout);
      cancelAnimationFrame(paint);
    };
  }, [src, attempt]);

  return (
    <div className={styles.stage}>
      <iframe
        key={attempt}
        ref={frame}
        src={src}
        title={title}
        inert={!ready}
      />
      {!ready && (
        <div className={styles.loader} role="status">
          <span className={styles.sun} aria-hidden="true" />
          <strong>{title}</strong>
          <span>Loading</span>
          {slow && (
            <button
              onClick={() => {
                setSlow(false);
                setAttempt(attempt + 1);
              }}
            >
              Retry
            </button>
          )}
        </div>
      )}
    </div>
  );
}
