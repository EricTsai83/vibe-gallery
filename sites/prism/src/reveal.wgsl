@group(0) @binding(0) var first: texture_2d<f32>;
@group(0) @binding(1) var second: texture_2d<f32>;
@group(0) @binding(2) var<uniform> phase: vec2f;
@group(0) @binding(3) var linear: sampler;

fn hash(p: vec2f) -> f32 {
  var q = fract(p.xyx * vec3f(.1031,.1030,.0973));
  q += dot(q, q.yzx+33.33);
  return fract((q.x+q.y)*q.z);
}

@fragment fn fs_main(@location(0) uv:vec2f, @builtin(position) pos:vec4f) -> @location(0) vec4f {
  let a = textureSampleLevel(first,linear,uv,0.).rgb;
  let b = textureSampleLevel(second,linear,uv,0.).rgb;
  let t = phase.x;
  if (t <= 0.) { return vec4f(a,1.); }
  if (t >= 1.) { return vec4f(b,1.); }

  // Cut the wavefront into triangular facets, then light the exposed edges.
  let p = uv*vec2f(1.,1.4);
  let cell = p*vec2f(29.,17.);
  let facet = hash(floor(cell)+step(fract(cell.x),fract(cell.y))*39.);
  let gold = phase.y > .5;
  let axis = select(.34*uv.x+.66*(1.-uv.y), length((p-vec2f(.5,.7)))*1.12, gold);
  let path = axis+.014*sin(p.y*22.+p.x*17.+t*6.)+.054*(facet-.5);
  let d = path - (t*1.55-.23);
  let mask = 1.-smoothstep(-.009,.009,d);
  let color = mix(a,b,mask);
  let glint = .55+.45*cos(6.28318*(vec3f(.0,.66,.33)+facet*.3+p.x*.6+p.y*.4-t));
  let tint = select(mix(vec3f(1.,.06,.44),vec3f(.1,.81,1.),glint.g),
                    mix(vec3f(1.,.25,.01),vec3f(1.,.92,.35),glint.b),gold);
  let sparks = step(.965,hash(floor(pos.xy/2.)))*facet*facet;
  let halo = exp(-abs(d)*14.)*(.6+facet*.65);
  let white = exp(-abs(d)*170.);
  let sheen = exp(-abs(d+.15)*9.)*mask;
  let intensity = smoothstep(0.,.12,t)*(1.-smoothstep(.85,1.,t));
  return vec4f(color+intensity*(white + tint*(halo+sparks*sheen*3.)+glint*sheen*.24),1.);
}
