import spec from "./images.json";
import { orbitMedia } from "./use-orbit";
import { useCallback, useState, type ComponentPropsWithoutRef } from "react";

// Custom product photos work directly, without speculative AVIF requests.
const variants: Record<string, typeof spec.product> = {
  "./room.webp": spec.room,
  "./portrait.webp": spec.portrait,
  "./morning.webp": spec.morning,
  ...Object.fromEntries(
    ["linen", "wool", "oak"].map((name) => [
      "./" + name + ".webp",
      spec.material,
    ]),
  ),
  ...Object.fromEntries(
    [0, 1, 2, 3].map((id) => ["./" + id + ".webp", spec.product]),
  ),
};

type Props = ComponentPropsWithoutRef<"img"> & {
  src: string;
  alt: string;
  thumbnail?: boolean;
  poster?: string;
};

export default function Photo({
  src,
  alt,
  thumbnail,
  poster,
  onError,
  ...props
}: Props) {
  const [failedSource, setFailedSource] = useState<string>();
  const failed = failedSource === src;
  // React sets attributes before attaching the img to its picture. WebKit
  // would fetch the fallback as well as the selected source at that point.
  const attach = useCallback(
    (node: HTMLImageElement | null) => {
      if (node) node.src = src;
    },
    [src],
  );
  const base = src.replace("./", "./optimized/").replace(".webp", "");
  const variant = variants[src];
  const { width, height, widths, sizes } = variant ?? spec.product;
  const candidates = variant === spec.product && !thumbnail ? [width] : widths;
  return (
    <picture>
      {poster && !failed && (
        <source media={orbitMedia} type="image/avif" srcSet={poster} />
      )}
      {variant && !failed && (
        <source
          type="image/avif"
          srcSet={candidates
            .map((w) =>
              candidates.length === 1
                ? `${base}-${w}.avif`
                : `${base}-${w}.avif ${w}w`,
            )
            .join(", ")}
          sizes={candidates.length > 1 ? sizes : undefined}
        />
      )}
      <img
        draggable={false}
        {...props}
        width={width}
        height={height}
        alt={alt}
        ref={attach}
        onError={(event) => {
          if (
            !failed &&
            (poster || variant) &&
            event.currentTarget.currentSrc.endsWith(".avif")
          )
            setFailedSource(src);
          else onError?.(event);
        }}
      />
    </picture>
  );
}
