// Keep the print intact for zoom, transitions and PNG export. Each exact
// 2:1 reduction averages a 2×2 block instead of skipping fine ink strokes.
export function cardPreview<T>(source: {
  canvas: HTMLCanvasElement;
  draw(value: T): void;
}) {
  let last: T | undefined;
  let present: (() => void) | undefined;

  function draw(value: T) {
    last = value;
    if (!present) return;
    source.draw(value);
    // Copy before WebGPU presents the current texture.
    present();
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

    present = () => {
      const { width, height } = canvas;
      if (width === half.width || pixels >= print.width) {
        out.drawImage(print, 0, 0, width, height);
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
    };

    function resize() {
      // Measure the untransformed card so tilting never changes resolution.
      const next = host.clientWidth * devicePixelRatio;
      if (!next || next === pixels) return;
      pixels = next;
      const scale = pixels > half.width ? 1 : pixels > half.width / 2 ? 2 : 4;
      if (canvas.width !== print.width / scale) {
        canvas.width = print.width / scale;
        canvas.height = print.height / scale;
      }
      if (last !== undefined) draw(last);
    }
    resize();
    const observer = new ResizeObserver(resize);
    observer.observe(host);
    window.addEventListener("resize", resize);
    return () => {
      observer.disconnect();
      window.removeEventListener("resize", resize);
      canvas.remove();
      present = undefined;
    };
  }

  return { draw, mount };
}
