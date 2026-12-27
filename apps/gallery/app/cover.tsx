import Image, { type ImageProps } from "next/image";
import { previewPath } from "./preview";

export default function Cover({ src, alt, unoptimized, ...rest }: ImageProps) {
  const local = typeof src === "string" && src.startsWith("/gallery/");
  return (
    <Image
      {...rest}
      src={src}
      alt={alt}
      loader={previewPath}
      unoptimized={unoptimized || !local}
    />
  );
}
