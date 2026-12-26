import { useEffect, useRef, useState } from "react";

// Native lazy loading can request this entire short page at once.
// CSS reserves the image's space before the request starts.
export default function DeferredImage({
  src,
  alt,
}: {
  src: string;
  alt: string;
}) {
  const image = useRef<HTMLImageElement>(null);
  const [visible, setVisible] = useState(
    () => !("IntersectionObserver" in window),
  );

  useEffect(() => {
    if (visible || !image.current) return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) setVisible(true);
      },
      { rootMargin: "240px 0px" },
    );
    observer.observe(image.current);
    return () => observer.disconnect();
  }, [visible]);

  return (
    <img
      ref={image}
      src={visible ? src : undefined}
      alt={visible ? alt : ""}
      decoding="async"
    />
  );
}
