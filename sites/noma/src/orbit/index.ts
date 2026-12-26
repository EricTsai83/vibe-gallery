/// <reference types="vite/client" />
import studio from "./studio.glsl?raw";
import chair from "./chair.glsl?raw";
import table from "./table.glsl?raw";
import lamp from "./lamp.glsl?raw";
import sofa from "./sofa.glsl?raw";

const models = {
  chair: {
    geometry: chair,
    from: [1.06, 0.112, 1.165, 0.294],
    to: [-0.12, 0.36, 1.14, 0.338],
  },
  table: {
    geometry: table,
    from: [0, 0.223, 1.286, 0.24],
    to: [0.76, 0.505, 1.25, 0.21],
  },
  lamp: {
    geometry: lamp,
    from: [0, 0.082, 1.48, 0.597],
    to: [0.68, 0.59, 1.345, 0.675],
  },
  sofa: {
    geometry: sofa,
    from: [0, 0.129, 2.038, 0.39],
    to: [0.635, 0.325, 2.06, 0.394],
  },
};
export type Model = keyof typeof models;

const vertex = `#version 300 es
out vec2 screen;
void main() {
  vec2 p = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2);
  screen = p-.5;
  gl_Position=vec4(2.*p-1.,0.,1.);
}`;

function programFor(gl: WebGL2RenderingContext, geometry: string) {
  const program = gl.createProgram()!;
  for (const [type, source] of [
    [gl.VERTEX_SHADER, vertex],
    [gl.FRAGMENT_SHADER, studio.replace("// MODEL", geometry)],
  ] as const) {
    const shader = gl.createShader(type)!;
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
    gl.deleteShader(shader);
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    const log = gl
      .getAttachedShaders(program)
      ?.map((shader) => gl.getShaderInfoLog(shader))
      .join(" ");
    gl.deleteProgram(program);
    throw Error(log || "Failed to link product viewer");
  }
  return program;
}

export function createOrbit(canvas: HTMLCanvasElement, name: Model) {
  const gl = canvas.getContext("webgl2", {
    alpha: false,
    depth: false,
    antialias: false,
    preserveDrawingBuffer: true,
  });
  if (!gl) return null;
  const { geometry, from, to } = models[name];
  let program: WebGLProgram;
  try {
    program = programFor(gl, geometry);
  } catch (error) {
    console.warn("Noma 3D preview unavailable", error);
    return null;
  }
  gl.useProgram(program);
  const view = gl.getUniformLocation(program, "view");
  const pixel = gl.getUniformLocation(program, "pixel");
  gl.uniform2f(gl.getUniformLocation(program, "startAngle"), from[0], from[1]);
  const swatch = gl.createTexture();
  const textile = new Image();
  const texture = gl.createTexture();
  const backdrop = gl.createTexture();
  const grain = new Image();
  const plate = new Image();
  let ready = false,
    frame = 0,
    t = 0,
    velocity = 0,
    active = false;
  let yaw = 0,
    pitch = 0,
    targetYaw = 0,
    targetPitch = 0,
    last = 0;

  // A single reversible camera path. Steering eases in with the orbit so
  // the points of entry and exit always correspond to the catalog view.
  function tick(now: number) {
    frame = 0;
    // Start on the precise pose cached by render-cards.mjs, even after
    // a slow texture upload. The camera is the only thing that moves.
    const dt = last ? Math.max(0, Math.min(50, now - last)) : 0;
    last = now;
    // Ease the camera through a reversal when the pointer leaves mid-turn.
    const speed = active ? 1 / 870 : -1 / 640;
    velocity += (speed - velocity) * (1 - Math.exp(-dt / 46));
    t = Math.max(0, Math.min(1, t + dt * velocity));
    if (t === 0 || t === 1) velocity = 0;
    const k = 1 - Math.exp(-dt / 145);
    yaw += k * (targetYaw - yaw);
    pitch += k * (targetPitch - pitch);
    const s = t * t * (3 - 2 * t);
    const [a, b, w, y] = from.map((value, i) => value + s * (to[i] - value));
    gl!.uniform4f(view, a + yaw * s, b + pitch * s, w, y);
    gl!.uniform1f(pixel, w / canvas.width);
    gl!.drawArrays(gl!.TRIANGLES, 0, 3);
    const visible = active || t > 0 ? "1" : "0";
    if (canvas.style.opacity !== visible) canvas.style.opacity = visible;
    const steering =
      active &&
      Math.abs(targetYaw - yaw) + Math.abs(targetPitch - pitch) > 0.001;
    if (t !== (active ? 1 : 0) || steering) frame = requestAnimationFrame(tick);
  }
  function schedule() {
    if (!frame && ready) {
      last = 0;
      frame = requestAnimationFrame(tick);
    }
  }
  function resize() {
    const size = Math.min(
      720,
      Math.round(canvas.clientWidth * Math.max(2, devicePixelRatio)),
    );
    if (size > 0 && canvas.width !== size) {
      canvas.width = canvas.height = size;
      gl!.viewport(0, 0, size, size);
      if (active) schedule();
    }
  }
  function stop() {
    ready = false;
    cancelAnimationFrame(frame);
    canvas.style.opacity = "0";
  }
  const observer = new ResizeObserver(resize);
  observer.observe(canvas);
  canvas.addEventListener("webglcontextlost", stop);
  textile.src = `./optimized/${name}-tones.webp`;
  grain.src = `./optimized/${name}-grain.webp`;
  plate.src = "./optimized/studio-plate.webp";
  let disposed = false;
  Promise.all([grain.decode(), plate.decode(), textile.decode()])
    .then(() => {
      if (disposed || gl.isContextLost()) return;
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, texture);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.MIRRORED_REPEAT);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.MIRRORED_REPEAT);
      gl.texParameteri(
        gl.TEXTURE_2D,
        gl.TEXTURE_MIN_FILTER,
        gl.LINEAR_MIPMAP_LINEAR,
      );
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, gl.RED, gl.UNSIGNED_BYTE, grain);
      gl.generateMipmap(gl.TEXTURE_2D);
      gl.activeTexture(gl.TEXTURE1);
      gl.bindTexture(gl.TEXTURE_2D, backdrop);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texImage2D(
        gl.TEXTURE_2D,
        0,
        gl.RGBA,
        gl.RGBA,
        gl.UNSIGNED_BYTE,
        plate,
      );
      gl.uniform1i(gl.getUniformLocation(program, "plate"), 1);
      gl.activeTexture(gl.TEXTURE2);
      gl.bindTexture(gl.TEXTURE_2D, swatch);
      gl.texParameteri(
        gl.TEXTURE_2D,
        gl.TEXTURE_MIN_FILTER,
        gl.LINEAR_MIPMAP_LINEAR,
      );
      gl.texImage2D(
        gl.TEXTURE_2D,
        0,
        gl.RGBA,
        gl.RGBA,
        gl.UNSIGNED_BYTE,
        textile,
      );
      gl.generateMipmap(gl.TEXTURE_2D);
      gl.uniform1i(gl.getUniformLocation(program, "tones"), 2);
      resize();
      gl.viewport(0, 0, canvas.width, canvas.height);
      ready = true;
      if (active) schedule();
    })
    .catch(stop);
  return {
    move(x: number, y: number) {
      active = true;
      targetYaw = x * 0.18;
      targetPitch = -y * 0.08;
      schedule();
    },
    leave() {
      active = false;
      if (t > 0) schedule();
    },
    dispose() {
      stop();
      observer.disconnect();
      canvas.removeEventListener("webglcontextlost", stop);
      disposed = true;
      gl.deleteTexture(texture);
      gl.deleteTexture(swatch);
      gl.deleteTexture(backdrop);
      gl.deleteProgram(program);
    },
  };
}
