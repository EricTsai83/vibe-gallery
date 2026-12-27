import { trackFrames } from "./preview-quality";

type Surface<T> = {
  canvas: HTMLCanvasElement;
  draw(value: T): void;
};

// The visible canvas stays mounted across resolution changes, including
// while a finger has pointer capture. Zoom and Save use source directly.
export function cardPreview<T>(
  source: Surface<T> & { reduced?: () => Surface<T> },
) {
  let small: Surface<T> | undefined;
  let last: T | undefined;
  let present: ((value: T) => void) | undefined;

  function draw(value: T) {
    last = value;
    present?.(value);
  }

  function mount(host: HTMLElement) {
    const { canvas: print } = source;
    const canvas = document.createElement("canvas");
    canvas.dataset.engine = print.dataset.engine;
    const out = canvas.getContext("2d")!;
    host.replaceChildren(canvas);

    const half = document.createElement("canvas");
    half.width = print.width / 2;
    half.height = print.height / 2;
    let pixels = 0;

    const adaptive = matchMedia(
      "(pointer: coarse) and (max-width: 720px), (pointer: coarse) and (max-height: 720px)",
    ).matches;
    const quality = adaptive
      ? trackFrames(() => {
          if (last !== undefined) render(last, false);
        })
      : undefined;

    function render(value: T, reduced: boolean) {
      const active =
        reduced && source.reduced ? (small ??= source.reduced()) : source;
      const target = Math.min(pixels, active.canvas.width);
      const scale = target > half.width ? 1 : target > half.width / 2 ? 2 : 4;
      if (canvas.width !== print.width / scale) {
        canvas.width = print.width / scale;
        canvas.height = print.height / scale;
      }
      active.draw(value);
      // Copy before WebGPU presents the current texture.
      const { width, height } = canvas;
      if (reduced || width === half.width || pixels >= print.width) {
        out.drawImage(active.canvas, 0, 0, width, height);
        return;
      }
      half.getContext("2d")!.drawImage(print, 0, 0, half.width, half.height);
      if (width < half.width) {
        out.drawImage(half, 0, 0, width, height);
        return;
      }
      // Between native and half size, blend both levels to retain detail
      // on high-density displays and avoid a sharp change at the boundary.
      out.drawImage(print, 0, 0);
      out.globalAlpha = Math.log2(print.width / pixels);
      out.drawImage(half, 0, 0, width, height);
      out.globalAlpha = 1;
    }
    present = (value) => render(value, quality?.frame() ?? false);

    function resize() {
      // Measure the untransformed card so tilting never changes resolution.
      const next = host.clientWidth * devicePixelRatio;
      if (!next || next === pixels) return;
      pixels = next;
      quality?.reset();
      if (last !== undefined) render(last, false);
    }
    resize();
    const observer = new ResizeObserver(resize);
    observer.observe(host);
    window.addEventListener("resize", resize);
    return () => {
      quality?.reset();
      observer.disconnect();
      window.removeEventListener("resize", resize);
      canvas.remove();
      present = undefined;
    };
  }

  return { draw, mount };
}
