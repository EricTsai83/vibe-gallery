// Shared by the static generator and next/image's browser-side loader.
export function previewPath({ src, width }: { src: string; width: number }) {
  return `/previews/${width}${src.replace(/\.[^.]+$/, ".webp")}`;
}
