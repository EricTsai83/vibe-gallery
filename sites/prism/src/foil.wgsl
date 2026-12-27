@group(0) @binding(0) var printLayer: texture_2d<f32>;
@group(0) @binding(1) var<uniform> light: vec4f;
@group(0) @binding(2) var ornament: texture_2d<f32>;
@group(0) @binding(3) var silverInk: texture_2d<f32>;
@group(0) @binding(4) var<uniform> iridescent: f32;

fn hash(p: vec2f) -> f32 {
  var q = fract(p.xyx * vec3f(.1031,.1030,.0973));
  q += dot(q,q.yzx+33.33);
  return fract((q.x+q.y)*q.z);
}

fn spectrum(t:f32) -> vec3f {
  return 0.54 + 0.46*cos(6.28318*(vec3f(t)+vec3f(0,.667,.333)));
}

@fragment fn fs_main(@location(0) uv:vec2f,@builtin(position) coord:vec4f) -> @location(0) vec4f {
  let base = textureLoad(printLayer,vec2i(coord.xy),0).rgb;
  if (light.z == 2.0) {return vec4f(base,1.0);}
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
    let ink=textureLoad(silverInk,vec2i(coord.xy),0).a;
    if (ink>0.) {
      let rainbow=spectrum(1.58*sweep+.58);
      let strength=(.35+.44*beam)*ink;
      finish=mix(finish,polished*(.36+.79*rainbow),strength);
    }
  }
  if (light.z==3.0 && abs(sweep)<.32) {
    let inlay=textureLoad(ornament,vec2i(coord.xy),0);
    let intensity=1.0-smoothstep(.0,.32,abs(sweep));
    finish=mix(finish,inlay.rgb,inlay.a*intensity*.69);
  }
  return vec4f(finish,1);
}
