import { effect, frame, sampler } from "vgpu";
import { cardSurface, openGpu, upload } from "./gpu";
import { halfPrint, height, sheet, width } from "./print";
import shader from "./reveal.wgsl";

export type Pair = [HTMLCanvasElement, HTMLCanvasElement];

// Both players traverse the same phase range, including partial Studio scrubs.
export function playReveal(
  from: number,
  to: 0 | 1,
  draw: (phase: number) => void,
  done: () => void,
) {
  const duration = 1450 * Math.abs(to - from);
  let start: number | undefined;
  let frameId = requestAnimationFrame(tick);
  function tick(now: number) {
    start ??= now;
    const t = duration ? Math.min(1, (now - start) / duration) : 1;
    draw(t === 1 ? to : from + (to - from) * t);
    if (t < 1) frameId = requestAnimationFrame(tick);
    else done();
  }
  return () => cancelAnimationFrame(frameId);
}

export function sample(gold: boolean, second: boolean) {
  const ctx = sheet();
  const ink = gold
    ? second
      ? "#331b04"
      : "#0a1822"
    : second
      ? "#300423"
      : "#0e1130";
  const accent = gold
    ? second
      ? "#ffae14"
      : "#90e4d9"
    : second
      ? "#ff4089"
      : "#6e9ffc";
  const metal = ctx.createLinearGradient(140, 0, width, height);
  [
    accent,
    "#fffce1",
    accent,
    second ? "#fff3a2" : "#908bba",
    "#fff",
    accent,
  ].forEach((v, i) => metal.addColorStop(i / 5, v));
  const field = ctx.createRadialGradient(
    width / 2,
    height / 2,
    0,
    width / 2,
    height / 2,
    height * 0.61,
  );
  field.addColorStop(0, ink);
  field.addColorStop(1, "#03030c");
  ctx.fillStyle = field;
  ctx.fillRect(0, 0, width, height);
  ctx.strokeStyle = metal;
  ctx.fillStyle = metal;
  for (const inset of [12, 32, 46]) {
    ctx.lineWidth = inset === 12 ? 24 : 3;
    ctx.beginPath();
    ctx.roundRect(
      inset,
      inset,
      width - inset * 2,
      height - inset * 2,
      Math.max(58 - inset, 8),
    );
    ctx.stroke();
  }
  ctx.translate(width / 2, height / 2);
  const tau = Math.PI * 2;
  ctx.save();
  for (let i = 0; i < 100; i++) {
    ctx.rotate(tau / 100);
    ctx.globalAlpha = 0.25 + 0.3 * Math.sin(i * 0.22) ** 2;
    ctx.lineWidth = 1.7;
    ctx.beginPath();
    ctx.ellipse(0, 0, 445, second ? 137 : 235, 0, 0, tau);
    ctx.stroke();
    ctx.lineWidth = 4;
    ctx.fillRect(-2, 460, 4, i % 5 ? 10 : 26);
  }
  ctx.restore();
  ctx.fillStyle = ink;
  ctx.beginPath();
  ctx.arc(0, 0, 255, 0, tau);
  ctx.fill();
  ctx.lineWidth = 6;
  ctx.stroke();
  ctx.fillStyle = metal;
  const points = second ? 8 : 4;
  ctx.beginPath();
  for (let i = 0; i < points * 2; i++) {
    const r = i % 2 ? 66 : i % 4 ? 156 : 218;
    ctx.lineTo(
      Math.cos((i * Math.PI) / points) * r,
      Math.sin((i * Math.PI) / points) * r,
    );
  }
  ctx.fill();
  ctx.fillStyle = ink;
  ctx.beginPath();
  ctx.arc(0, 0, 38, 0, tau);
  ctx.fill();
  ctx.fillStyle = metal;
  ctx.textAlign = "center";
  ctx.font = "bold 44px monospace";
  ctx.letterSpacing = "9px";
  ctx.fillText("Badass", 0, -547);
  ctx.font = "bold 30px monospace";
  ctx.fillText(second ? "02" : "01", 0, 582);
  return ctx.canvas;
}

function fallback(pair: Pair, gold: boolean) {
  const scale = pair[0].width / width;
  const ctx = sheet(scale);
  const canvas = ctx.canvas;
  canvas.dataset.engine = "canvas";
  return {
    canvas,
    dispose() {},
    draw(t: number) {
      ctx.drawImage(pair[t === 1 ? 1 : 0], 0, 0, width, height);
      if (t === 0 || t === 1) return;
      ctx.save();
      const y = height + 490 - t * (height + 770);
      const radius = t * 1050;
      ctx.beginPath();
      if (gold) ctx.arc(width / 2, height / 2, radius, 0, Math.PI * 2);
      else {
        ctx.moveTo(0, y - 420);
        ctx.lineTo(width, y);
        ctx.lineTo(width, height + 500);
        ctx.lineTo(0, height + 500);
        ctx.closePath();
      }
      ctx.save();
      ctx.clip();
      ctx.drawImage(pair[1], 0, 0, width, height);
      ctx.restore();
      ctx.globalAlpha = Math.min(1, t * 10, (1 - t) * 10);
      ctx.shadowColor = gold ? "#ffac19" : "#ff0088";
      ctx.shadowBlur = 60 * scale;
      ctx.lineWidth = 22;
      ctx.strokeStyle = ctx.shadowColor;
      ctx.stroke();
      ctx.lineWidth = 6;
      ctx.strokeStyle = "#fff";
      ctx.stroke();
      ctx.restore();
    },
  };
}

export async function createReveal(pair: Pair, gold: boolean) {
  const gpu = await openGpu();
  function canvasPlayer() {
    return {
      ...fallback(pair, gold),
      reduced: () => fallback([halfPrint(pair[0]), halfPrint(pair[1])], gold),
    };
  }
  if (!gpu) return canvasPlayer();
  try {
    const { canvas, output } = cardSurface(gpu);
    const [first, second] = pair.map((source) => upload(gpu, source));
    const linear = sampler(gpu, { minFilter: "linear", magFilter: "linear" });
    const reveal = effect(gpu, shader, { set: { first, second, linear } });
    await reveal.compile(output);
    const draw = (t: number, target = output) => {
      reveal.set({ phase: [t, gold ? 1 : 0] });
      frame(gpu, (f) => f.pass(target, reveal));
    };
    return {
      canvas,
      draw,
      dispose: () => gpu.dispose(),
      reduced() {
        const small = cardSurface(gpu, 0.5);
        return { canvas: small.canvas, draw: (t: number) => draw(t, small.output) };
      },
    };
  } catch (error) {
    gpu.dispose();
    console.info("Using canvas reveal", error);
    return canvasPlayer();
  }
}
