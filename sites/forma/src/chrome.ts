import { sections, type Draw } from "./strand";

const sides = 48;
const probeStride = 5;
const capRings = 10;
const rings = sections + 2 * capRings;

const vertex = `#version 300 es
// Each ring needs three vec4s, including std140 padding. The entire
// strand fits in WebGL 2's minimum 16 KiB uniform block.
struct Ring { vec4 center; vec4 tangent; vec4 axis; };
layout(std140) uniform Tube { Ring rings[${sections + 1}]; };
uniform float twist;
uniform float extent;
out vec3 point;
out vec3 surface;
out vec2 shade;

void main() {
  // Expand the transported frame into a circle. The extra rings at
  // each end sweep a hemisphere until the two tips meet.
  int stepIndex = gl_VertexID / ${sides} - (extent < ${sections}. ? ${capRings} : 0);
  int i = clamp(stepIndex, 0, int(ceil(extent)));
  Ring ring = rings[i];
  vec3 center = ring.center.xyz;
  if (float(i) > extent) center = mix(rings[i-1].center.xyz, center, fract(extent));
  float angle = float(gl_VertexID % ${sides}) * ${(2 * Math.PI) / sides} - twist * float(i);
  float cap = float(stepIndex-i) * ${Math.PI / (2 * capRings)};
  vec3 t = ring.tangent.xyz;
  vec3 u = ring.axis.xyz;
  vec3 normal = cos(cap) * (cos(angle)*u + sin(angle)*cross(t,u)) + sin(cap)*t;
  point = center + ring.center.w * normal;
  surface = normal - t * ring.tangent.w;
  gl_Position = vec4(point.xy, -point.z, 1.0);
  // Nearby lengths of the strand block the softboxes and leave a dark
  // reflection in the facing chrome. Evaluate at mesh resolution.
  vec3 ray = reflect(normalize(vec3(point.xy * .16, -1.)), surface);
  float reflected = 0., occlusion = 0.;
  for (int j = 0; j < ${sections}; j += ${probeStride}) {
    if (float(j) > extent) break;
    vec3 delta = rings[j].center.xyz - point;
    float r = rings[j].center.w;
    float facing = dot(delta, surface);
    if (facing <= 0.) continue;
    float dist = dot(delta, delta);
    float along = max(0., dot(delta, ray));
    float separation = dist - along * along;
    reflected = max(reflected, (1. - smoothstep(.5, 1.55, separation / (r*r))) / (1. + dist));
    occlusion += facing * r * r / (dist * dist + .0001);
  }
  shade = vec2(reflected, 1. / (1. + .22 * occlusion));
}`;

const fragment = `#version 300 es
precision highp float;
in vec3 point;
in vec3 surface;
in vec2 shade;
uniform vec3 paper;
uniform float light;
out vec4 color;

float band(float d, float width) {
  float v = d / width;
  return exp(-v * v);
}

void main() {
  vec3 n = normalize(surface);
  vec3 v = normalize(vec3(-point.xy * .16, 1.));
  vec3 r = reflect(-v, n);
  // A curved studio horizon, overhead diffusion, black flags and strip lights.
  float x = r.x, z = r.z;
  float h = r.y + .16*x - .12*z + .14*point.y + light*x;
  float sky = smoothstep(-.04, .015, h);
  float top = .36 + .37 * h + .28 * z + .29 * x;
  float silver = mix(.095 + .35 * abs(h), top, sky);
  silver += .54 * band(h-.55, .28) + .38 * band(h-.27, .055);
  silver *= .16 + .84 * smoothstep(.035, .22, abs(h-.09));
  silver += .84 * band(h+.31, .095) + .58 * band(h+.155, .024);
  silver += .54 * band(h-.91, .07) + .56 * band(h+.92, .045);
  float softbox = x - .25 * r.y + .14 * point.x;
  silver += (.75 * band(softbox+.78,.12) + .7 * band(softbox-.71,.07)) * smoothstep(-.2,.3,z);
  vec3 metal = vec3(.94,.97,1.) * silver;
  float floorLight = .82 * band(h+.64,.19) + .38 * band(h+.03,.027);
  metal = mix(metal, paper * (.95 + .24*x), floorLight);
  float rim = pow(1. - clamp(dot(n,v), 0., 1.), 3.);
  metal = mix(metal, paper * .78, rim * .78);
  metal = mix(metal, vec3(.072,.075,.085) + .32*metal.bgr, shade.x);
  metal *= shade.y * (.93 + .16*point.z);
  metal += .54 * band(h-.415,.025) * smoothstep(-.5,.5,x);
  color = vec4(metal, 1.);
}`;

// Propagate the cross-section frame along the strand without flipping at
// inflections. Distribute the accumulated twist to close the seam.
function writeFrames(path: Float32Array, frames: Float32Array) {
  let nx = 0,
    ny = 0,
    nz = 0,
    firstX = 0,
    firstY = 0,
    firstZ = 0;

  for (let i = 0; i <= sections; i++) {
    const prev = ((i + sections - 1) % sections) * 4;
    const next = ((i + 1) % sections) * 4;
    let x = path[next] - path[prev];
    let y = path[next + 1] - path[prev + 1];
    let z = path[next + 2] - path[prev + 2];
    const length = Math.hypot(x, y, z) || 1;
    x /= length;
    y /= length;
    z /= length;
    if (!i) [nx, ny, nz] = Math.abs(x) < 0.9 ? [1, 0, 0] : [0, 1, 0];
    const dx = y * nz - z * ny,
      dy = z * nx - x * nz,
      dz = x * ny - y * nx;
    const scale = 1 / (Math.hypot(dx, dy, dz) || 1);
    const bx = dx * scale,
      by = dy * scale,
      bz = dz * scale;
    nx = by * z - bz * y;
    ny = bz * x - bx * z;
    nz = bx * y - by * x;
    const k = (i % sections) * 4;
    const offset = i * 12;
    frames[offset] = path[k];
    frames[offset + 1] = path[k + 1];
    frames[offset + 2] = path[k + 2];
    frames[offset + 3] = path[k + 3];
    frames[offset + 4] = x;
    frames[offset + 5] = y;
    frames[offset + 6] = z;
    frames[offset + 7] = (path[next + 3] - path[prev + 3]) / length;
    frames[offset + 8] = nx;
    frames[offset + 9] = ny;
    frames[offset + 10] = nz;
    if (!i) {
      firstX = bx;
      firstY = by;
      firstZ = bz;
    }
  }
  return (
    Math.atan2(
      nx * firstX + ny * firstY + nz * firstZ,
      nx * frames[8] + ny * frames[9] + nz * frames[10],
    ) / sections
  );
}

export function chrome(gl: WebGL2RenderingContext) {
  const program = gl.createProgram();
  // Queue both compilations and the link before asking the driver for
  // results. Query individual shader diagnostics only on a failed link.
  for (const [type, code] of [
    [gl.VERTEX_SHADER, vertex],
    [gl.FRAGMENT_SHADER, fragment],
  ] as const) {
    const shader = gl.createShader(type)!;
    gl.shaderSource(shader, code);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
    gl.deleteShader(shader);
  }
  gl.linkProgram(program);
  // A strip per ring, separated by WebGL 2's primitive restart index.
  const stride = 2 * (sides + 1) + 1;
  const indices = new Uint16Array(rings * stride);
  let offset = 0;
  for (let i = 0; i < rings; i++) {
    for (let j = 0; j <= sides; j++) {
      const a = i * sides + (j % sides);
      indices[offset++] = a + sides;
      indices[offset++] = a;
    }
    indices[offset++] = 0xffff;
  }
  const elements = gl.createBuffer();
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, elements);
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, indices, gl.STATIC_DRAW);
  const frames = new Float32Array((sections + 1) * 12);
  const uniforms = gl.createBuffer();
  gl.bindBufferBase(gl.UNIFORM_BUFFER, 0, uniforms);
  gl.bufferData(gl.UNIFORM_BUFFER, frames.byteLength, gl.DYNAMIC_DRAW);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    const logs = gl.getAttachedShaders(program)?.map(shader => gl.getShaderInfoLog(shader));
    const message = [gl.getProgramInfoLog(program), ...(logs ?? [])].filter(Boolean).join("\n");
    gl.deleteBuffer(elements);
    gl.deleteBuffer(uniforms);
    gl.deleteProgram(program);
    throw Error(message || "WebGL linking failed");
  }
  gl.useProgram(program);
  const paper = gl.getUniformLocation(program, "paper");
  const twist = gl.getUniformLocation(program, "twist");
  const extent = gl.getUniformLocation(program, "extent");
  const light = gl.getUniformLocation(program, "light");
  gl.enable(gl.DEPTH_TEST);
  gl.enable(gl.CULL_FACE);
  const draw: Draw = (path, color, lighting, progress) => {
    const length = progress * sections;
    const count = progress < 1 ? Math.ceil(length) + 2 * capRings : sections;
    gl.uniform1f(twist, writeFrames(path, frames));
    gl.uniform1f(extent, length);
    gl.bufferSubData(gl.UNIFORM_BUFFER, 0, frames);
    gl.viewport(0, 0, gl.drawingBufferWidth, gl.drawingBufferHeight);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.uniform3fv(paper, color);
    gl.uniform1f(light, lighting);
    gl.drawElements(gl.TRIANGLE_STRIP, count * stride, gl.UNSIGNED_SHORT, 0);
  };
  return {
    draw,
    dispose() {
      gl.deleteBuffer(elements);
      gl.deleteBuffer(uniforms);
      gl.useProgram(null);
      gl.deleteProgram(program);
    },
  };
}
