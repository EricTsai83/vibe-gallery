import { useEffect, useRef, useState } from "react";

// Defer the section's images until it approaches the viewport. A navigation
// link can also start the request immediately, before the scroll begins.
export function useSection(rootMargin: string) {
  const section = useRef<HTMLElement>(null);
  const [near, setNear] = useState(() => !window.IntersectionObserver);
  useEffect(() => {
    const node = section.current!;
    if (location.hash === "#" + node.id)
      node.scrollIntoView({ behavior: "instant" });
  }, []);
  useEffect(() => {
    if (near) return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) setNear(true);
      },
      // Measure from the showroom viewport even when the gallery reserves
      // space below its frame for navigation.
      { root: document, rootMargin },
    );
    observer.observe(section.current!);
    return () => observer.disconnect();
  }, [near, rootMargin]);
  return { section, near, prepare: () => setNear(true) };
}
