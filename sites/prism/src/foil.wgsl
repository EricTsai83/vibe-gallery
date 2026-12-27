@group(0) @binding(0) var printLayer: texture_2d<f32>;
@group(0) @binding(1) var<uniform> light: vec4f;
@group(0) @binding(2) var ornament: texture_2d<f32>;
@group(0) @binding(3) var metalInk: texture_2d<f32>;
@group(0) @binding(4) var<uniform> iridescent: f32;
@group(0) @binding(5) var<uniform> tilted: f32;
@group(0) @binding(6) var<uniform> strips: vec4f;
@group(0) @binding(7) var<uniform> foilStrength: f32;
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
  if (studio.x > .5) {
    let depth = facing * studio.y;
    let glint = max(0., depth);
    value = depth * 1.35 + glint * glint * studio.z * 2.;
    tint = select(vec3f(12.,10.,32.), vec3f(232.,251.,255.), value > 0.);
  } else if (contourLight.w > .5 && map.b > .5) {
    value = .86 * facing - .24 * dot(slope, slope);
    tint = select(vec3f(15., 0., 47.), vec3f(194., 72., 252.), value > 0.);
  } else if (contourLight.w > .5) {
    value = facing * 1.16;
    tint = select(vec3f(47., 5., 106.), vec3f(221., 243., 255.), value > 0.);
  } else {
    let glint = pow(max(0., facing), 4.);
    value = facing * 1.02 + glint * 1.3;
    let hair = mix(vec3f(255.,128.,180.),vec3f(139.,216.,255.),map.b) + vec3f(0.,290.,120.) * glint;
    tint = select(vec3f(16.,1.,30.), min(hair, vec3f(255.)), value > 0.);
  }
  return mix(color, tint / 255., map.a * min(.94, abs(value)));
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
  let offset = vec2i(round(light.xy * 4.));
  let shade = ink * (1. - textureLoad(metalInk, xy - offset, 0).a);
  let glint = ink * (1. - textureLoad(metalInk, xy + offset, 0).a);
  let etch = light.z == 3.;
  var facet = 0.;
  if (light.z == 1.) {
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
  let body = select(.23, .12, etch);
  let brightness = mix(body, .67, ink);
  var result = mix(base, base * (.42 + color * .8), ink * beam * .8);
  result += (1. - result) * (
    (color * beam + line * .38) * brightness +
    vec3f(1., .91, .78) * satin * (.14 + .5 * ink));
  result = mix(result, vec3f(.086,.043,.17), shade * .67);
  result = mix(result, vec3f(1.,.99,.93), glint * .87);
  if (light.z == 3. && contourLight.z > 0.) { return contourRelief(xy, result); }
  // The second plate radiates out of the seal on the bottom right.
  if (strips.w > 0.) {
    let delta = vec2f(xy) - vec2f(878.,1298.);
    let radius = length(delta);
    let angle = atan2(delta.y, delta.x) * (72. / 6.283185);
    // Keep the rays hairline thin as they spread, then fade into the paper.
    let distanceToRay = abs(fract(angle) - .5) * radius * (6.283185 / 72.);
    let ray = 1. - smoothstep(.5, 1.9, distanceToRay);
    let fade = 1. - smoothstep(128., 350., radius);
    let mask = smoothstep(106., 128., radius) * fade * fade;
    result += (1. - result) * (1. - ink) * mask * strips.w * ray * (.17 + .44 * rainbow);
  }
  let inlay = textureLoad(ornament, xy, 0);
  let etching = max(0., -strips.w);
  let exposure = select(etching * .83, min(1., etching + .83 * satin + .45 * beam), etch);
  return mix(result, inlay.rgb, inlay.a * exposure);
}

@fragment fn fs_main(@location(0) uv:vec2f) -> @location(0) vec4f {
  // Sample the centre of each 2×2 block on phones. The engraving and
  // bevel still use the original print coordinates.
  let xy = vec2i(uv * vec2f(textureDimensions(printLayer)));
  let base = textureSampleLevel(printLayer, linear, uv, 0.).rgb;
  if (light.z == 2.0) {return vec4f(base,1.0);}
  if (tilted > .5) {
    return vec4f(tiltedFoil(uv,xy,base),1.);
  }
  let p=uv*vec2f(1,1.4);
  let delta=(uv-light.xy)*vec2f(1,1.4);
  let sweep=dot(delta,vec2f(.82,.57));
  let dist=length(delta);
  var phase=0.0;
  var flake=0.0;
  if (light.z==1.0) {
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
  if (light.z == 3. && contourLight.z > 0.) {
    if (studio.x > .5) { finish = mix(base, finish, studio.z); }
    finish = contourRelief(xy, finish);
  } else if (light.z==3.0 && abs(sweep)<.42) {
    let inlay=textureLoad(ornament,xy,0);
    let intensity=1.0-smoothstep(.0,.42,abs(sweep));
    finish=mix(finish,inlay.rgb,inlay.a*intensity*.93);
  }
  return vec4f(mix(base, finish, foilStrength), 1);
}
