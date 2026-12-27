@group(0) @binding(0) var printLayer: texture_2d<f32>;
@group(0) @binding(1) var<uniform> light: vec4f;
@group(0) @binding(2) var ornament: texture_2d<f32>;
@group(0) @binding(3) var metalInk: texture_2d<f32>;
@group(0) @binding(4) var<uniform> iridescent: f32;
@group(0) @binding(5) var<uniform> tilted: f32;
@group(0) @binding(6) var<uniform> strips: vec4f;
@group(0) @binding(7) var<uniform> foilStrength: f32;
// Positive Z controls relief opacity. Studio ink uses -1 and matte uses 0.
@group(0) @binding(8) var<uniform> contourLight: vec4f;
@group(0) @binding(9) var linear: sampler;
@group(0) @binding(10) var<uniform> studio: vec3f;

fn contourRelief(xy: vec2i, color: vec3f) -> vec3f {
  // In Contour, the ornament texture stores signed slopes instead of ink.
  let map = textureLoad(ornament, xy, 0);
  if (map.a == 0.) { return color; }
  let slope = (map.rg * 255. - 128.) / 127.;
  let facing = dot(slope, contourLight.xy);
  var value: f32;
  var tint: vec3f;
  var shade: vec3f;
  if (studio.x > .5) {
    let depth = facing * studio.y;
    let glint = max(0., depth);
    value = depth * 1.35 + glint * glint * studio.z * 2.;
    shade = vec3f(12., 10., 32.);
    tint = vec3f(232., 251., 255.);
  } else if (contourLight.w == 3.) {
    let lit = select(select(0., 1., facing > 0.), saturate(.5 + facing * 2.), tilted > .5);
    value = facing * mix(1.05 - map.b * .8, 1.55, lit);
    shade = vec3f(0., 80., 76.);
    tint = vec3f(174., 255., 233.);
  } else if (contourLight.w == 2.) {
    let rim = max(0., map.b * 2. - 1.);
    let offset = (facing - .15) / .23;
    let sheen = max(0., 1. - select(abs(facing - .15) * 5., offset * offset, tilted > .5));
    value = select(facing * (.6 + rim) + .24 * sheen * sheen, -.42 + .36 * facing, map.b < .25);
    let foil = vec3f(255., 196. + 44. * rim, 222. + 26. * rim);
    shade = vec3f(33., 3., 37.);
    tint = foil;
  } else if (contourLight.w > .5 && map.b > .5) {
    value = .86 * facing - .24 * dot(slope, slope);
    shade = vec3f(15., 0., 47.);
    tint = vec3f(194., 72., 252.);
  } else if (contourLight.w > .5) {
    value = facing * 1.16;
    shade = vec3f(47., 5., 106.);
    tint = vec3f(221., 243., 255.);
  } else {
    let glint = pow(max(0., facing), 4.);
    value = facing * 1.02 + glint * 1.3;
    let hair = mix(vec3f(255.,128.,180.),vec3f(139.,216.,255.),map.b) + vec3f(0.,290.,120.) * glint;
    shade = vec3f(16.,1.,30.);
    tint = min(hair, vec3f(255.));
  }
  // Average a broad light over the slope as it passes between light and shade.
  let spread = select(0., .42 * length(slope), tilted > .5);
  var amount = abs(value);
  var lit = select(0., 1., value > 0.);
  if (amount < spread) {
    amount = (value * value + spread * spread) / (2. * spread);
    lit = .5 + .5 * value / amount;
  }
  return mix(color, mix(shade, tint, lit) / 255., map.a * min(.94, amount));
}

fn hash(p: vec2f) -> f32 {
  var q = fract(p.xyx * vec3f(.1031,.1030,.0973));
  q += dot(q,q.yzx+33.33);
  return fract((q.x+q.y)*q.z);
}

fn spectrum(t:f32) -> vec3f {
  return 0.54 + 0.46*cos(6.28318*(vec3f(t)+vec3f(0,.667,.333)));
}

// Coordinates stay attached to the print. Only the reflected environment
// moves. Keep the fine facets and the metal mask in material space.
fn tiltedFoil(uv: vec2f, xy: vec2i, base: vec3f) -> vec3f {
  let p = (uv - .5) * vec2f(1., 1.4);
  let key = dot(p, vec2f(.94, .342)) - strips.x;
  let fill = dot(p, vec2f(-.342, .94)) - strips.y;
  let ink = textureLoad(metalInk, xy, 0).a;
  var facet = 0.;
  if (light.z == 2.) {
    let cell = p * 14.;
    let side = step(fract(cell.x), fract(cell.y));
    facet = hash(floor(cell) + side * 77.) - .5;
  }
  let d = abs(key + facet * .36);
  let beam = 1. - smoothstep(.01, .31, d);
  let line = 1. - smoothstep(.0, .045, d);
  let satin = 1. - smoothstep(.02, .38, abs(fill));
  let rainbow = spectrum(strips.z + key * 1.55 + p.y * .16 + facet);
  let metal = mix(vec3f(1.,.74,.32), rainbow, iridescent);
  let color = mix(rainbow, metal, ink);
  let brightness = mix(.23, .67, ink);
  var result = mix(base, base * (.42 + color * .8), ink * beam * .8);
  result += (1. - result) * (
    (color * beam + line * .38) * brightness +
    vec3f(1., .91, .78) * satin * (.14 + .5 * ink));
  return result;
}

fn bevel(xy: vec2i, color: vec3f) -> vec3f {
  let ink = textureLoad(metalInk, xy, 0).a;
  // Sample between pixels as the bevel turns, even on a half-size preview.
  let size = vec2f(textureDimensions(metalInk));
  let centre = (vec2f(xy) + .5) / size;
  let offset = light.xy * 4. / size;
  let shade = ink * (1. - textureSampleLevel(metalInk, linear, centre - offset, 0.).a);
  let glint = ink * (1. - textureSampleLevel(metalInk, linear, centre + offset, 0.).a);
  let shaded = mix(color, vec3f(.086,.043,.17), shade * .67);
  return mix(shaded, vec3f(1.,.99,.93), glint * .87);
}

fn flatFoil(uv: vec2f, xy: vec2i, base: vec3f, sweep: f32) -> vec3f {
  let p=uv*vec2f(1,1.4);
  let delta=(uv-light.xy)*vec2f(1,1.4);
  let dist=length(delta);
  var phase=0.0;
  var flake=0.0;
  if (light.z==2.0) {
    let cell=p*vec2f(16,10);
    let cut=step(fract(cell.x),fract(cell.y));
    let shard=hash(floor(cell)+cut*77.0);
    phase=.48*(shard-.5);
    flake=shard*shard;
  }
  let spectral=spectrum(1.7*sweep+phase+light.w*.55+.14*sin(uv.y*8.0+light.x*4.0));
  let beam=exp(-pow(abs(sweep+phase*.34)*4.2,2.0));
  // Reflect more light off the frame, type and coloured inks. Keep eyes and skin readable.
  let edge=min(min(uv.x,1.0-uv.x),min(p.y,1.4-p.y));
  let metal=max(1.0-smoothstep(.021,.04,edge),smoothstep(.735,.825,uv.y));
  let chroma=max(base.r,max(base.g,base.b))-min(base.r,min(base.g,base.b));
  let density=max(metal, .15+.66*chroma+.24*smoothstep(.27,.5,abs(uv.x-.5)));
  let shine=(.10+beam*.74+flake*.42)*density;
  let tint=mix(base,base*(.46+spectral*.77),min(shine,1.0));
  let gloss=vec3f(1,.97,1)*(.22*exp(-dist*dist*17.0)+.07*beam);
  let reflected=shine*spectral*(.32+flake*.45)+gloss*(.28+density);
  // Preserve the printed silver or gold under strong spectral highlights.
  let color=tint+(1.0-tint)*reflected;
  let polished=base+(1.0-base)*(.13*beam+.09*flake);
  var finish=mix(color,polished,metal*.72);
  if (iridescent > .5) {
    let ink=textureLoad(metalInk,xy,0).a;
    if (ink>0.) {
      let rainbow=spectrum(1.58*sweep+.58);
      let strength=(.35+.44*beam)*ink;
      finish=mix(finish,polished*(.36+.79*rainbow),strength);
    }
  }
  return finish;
}

@fragment fn fs_main(@location(0) uv: vec2f) -> @location(0) vec4f {
  let xy = vec2i(uv * vec2f(textureDimensions(printLayer)));
  let base = textureSampleLevel(printLayer, linear, uv, 0.).rgb;
  let sweep = dot((uv - light.xy) * vec2f(1., 1.4), vec2f(.82, .57));
  var finish = base;
  if (light.z > 0.) {
    if (tilted > .5) {
      finish = tiltedFoil(uv, xy, base);
    } else {
      finish = flatFoil(uv, xy, base, sweep);
    }
  }
  if (contourLight.z > 0.) {
    if (studio.x > .5) { finish = mix(base, finish, studio.z); }
    var raised = finish;
    if (tilted > .5) { raised = bevel(xy, finish); }
    finish = mix(finish, contourRelief(xy, raised), contourLight.z);
  } else if (contourLight.z < 0. && abs(sweep) < .42) {
    let inlay = textureLoad(ornament, xy, 0);
    let intensity = 1. - smoothstep(.0, .42, abs(sweep));
    finish = mix(finish, inlay.rgb, inlay.a * intensity * .93);
  }
  return vec4f(mix(base, finish, foilStrength), 1.);
}
