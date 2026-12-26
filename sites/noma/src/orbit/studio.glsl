#version 300 es
precision highp float;
uniform sampler2D grain, plate, tones;
uniform vec4 view; // azimuth, elevation, framing width, target height
uniform float pixel;
uniform vec2 startAngle;
in vec2 screen;
out vec4 frag;

// Signed distances in metres, y up. Inject one model per shader so a
// ray only pays for the geometry of the product on this card.
float rounded(vec3 p,vec3 halfSize,float r) {
  vec3 q=abs(p)-halfSize+r;
  return length(max(q,0.))+min(max(max(q.x,q.y),q.z),0.)-r;
}
float fillet(float a,float b,float k){
  float h=max(0.,k-abs(a-b));
  return min(a,b)-h*h*.25/k;
}
float bevel(vec2 d,float r){
  d+=r;
  return min(max(d.x,d.y),0.)+length(max(d,0.))-r;
}
float textureAt(vec2 uv,float span){
  return textureLod(grain,uv/span,max(0.,log2(pixel*220./span))).r-.5;
}
float cloth(vec3 p,vec3 normal,float span) {
  vec3 w=normal*normal;
  w*=w;
  vec3 samplePoint=p+vec3(.036,.081,.124);
  return dot(w,vec3(textureAt(samplePoint.zy,span),textureAt(samplePoint.xz,span),textureAt(samplePoint.xy,span)))/(w.x+w.y+w.z);
}
// The product shaders address only the interior of each material panel.
// UVs belong to the model and remain fixed as the camera orbits.
vec3 tone(vec2 uv){
  return textureLod(tones,uv,0.).rgb;
}
// MODEL

#ifdef CHAIR
const vec3 sun=vec3(.47,1.,-.31);
#elif defined(TABLE)
const vec3 sun=vec3(-.035,1.,.281);
#else
const vec3 sun=vec3(-.76,1.,.21);
#endif
float shadow(vec3 p){
  vec3 l=normalize(sun);
  float shade=1.,t=.008;
  #ifdef TABLE
  // Include the top even when a ray grazes the foot for many steps.
  if(p.y<.274) {
    vec2 xz=p.xz+sun.xz*(.288-p.y);
    shade=smoothstep(.99,1.01,length(xz/vec2(.59,.29)));
  }
  #endif
  for(int i=0;i<22;i++){
    float h=model(p+l*t);
    #if defined(TABLE) || defined(CHAIR)
    shade=min(shade,40.*h/t);
    #else
    shade=min(shade,12.*h/t);
    #endif
    if(shade<.01 || t>1.9)break;
    t+=max(h*.76,.002);
  }
  return smoothstep(0.,1.,shade);
}
float occlusion(vec3 p,vec3 n){
  float a=model(p+n*.038)/.038;
  float b=model(p+n*.145)/.145;
  float c=model(p+n*.35)/.35;
  return clamp(.24+.3*a+.27*b+.19*c,.23,1.);
}
vec3 normalAt(vec3 p){
  vec2 e=vec2(.001,-.001);
  return normalize(e.xyy*model(p+e.xyy)+e.yyx*model(p+e.yyx)+
    e.yxy*model(p+e.yxy)+e.xxx*model(p+e.xxx));
}
float bar(float x,float center,float w,float blur){
  return 1.-smoothstep(w-blur,w+blur,abs(x-center));
}
// A clean studio plate keeps the original furniture out of the background.
vec3 room(vec3 p){
  #ifdef LAMP
    float horizon=.795;
  #elif defined(CHAIR)
    float horizon=.57;
  #elif defined(TABLE)
    float horizon=.519;
  #else
    float horizon=.63;
  #endif
  float turn=view.x-startAngle.x;
  horizon-=1.02*(view.y-startAngle.y)-screen.x*.22*sin(turn);
  float y=.5-screen.y-horizon;
  // Keep the patch of dappled light in frame as the camera pans.
  float u=.31+.53*screen.x+.083*turn;
  float v=.566+y*(y<0.?min(.9,.56/max(.1,horizon)):min(.82,.428/max(.1,1.-horizon)));
  #ifdef CHAIR
    u-=.106*turn;
    if(y>0.)v=.566+y*min(.59,.423/max(.1,1.-horizon));
  #elif defined(TABLE)
    u+=.11;
  #endif
  vec2 uv=vec2(u,v);
  vec3 c=textureLod(plate,uv,0.).rgb;

  #ifdef TABLE
    // The oak table is beside a mullioned window.
    float frame=bar(u+.038*v,.326,.012,.009);
    frame=max(frame,bar(u+.038*v,.607,.041,.016));
    frame=max(frame,bar(v-.69*u,-.066,.032,.019));
    c*=vec3(1.,.955,.90)*(1.-.21*frame*(1.-smoothstep(-.048,.03,y)));
  #elif defined(LAMP)
    c*=vec3(.805,.774,.773);
    c+=vec3(.16,.11,.054)*exp(-7.*abs(screen.x));
  #endif
  if(y>0.){
    float ao=occlusion(p,vec3(0,1,0));
    float contact=smoothstep(0.,.028,model(p));
    c*=mix(vec3(.58,.54,.505)*(.54+.46*ao),vec3(1.),shadow(p+vec3(0,.002,0)))*(.43+.57*contact);
    #ifdef CHAIR
      float gap=model(p);
      c*=.18+.82*smoothstep(.008,.055,gap);
      c*=1.-.38*exp(-10.*max(gap,0.))*(1.-smoothstep(-.24,.14,p.z));
    #endif
    #ifdef SOFA
      c*=.285+.715*smoothstep(.026,.06,model(p));
    #endif
    #ifdef LAMP
    float pool=exp(-6.4*length(p.xz));
    c=mix(c,textureLod(plate,uv,0.).rgb*vec3(.73,.68,.61),.62);
    c+=vec3(.57,.399,.221)*pool+vec3(.35,.233,.123)*exp(-9.*abs(p.x)-1.8*abs(p.z));
    c*=.65+.35*smoothstep(.136,.161,length(p.xz));
    // The cable lies on the floor, so its apparent thickness depends on tilt.
    float cable=abs(p.z-.032*sin(p.x*11.)-.13*p.x+.173);
    float footprint=.72*pixel/max(.1,sin(view.y)+.14);
    c*=1.-.89*(1.-smoothstep(.005,.009+1.41*footprint,cable))*step(p.x,0.);
    #endif
  }
  return c;
}
void main(){
  float a=view.x,b=view.y;
  vec3 eye=vec3(sin(a)*cos(b),sin(b),cos(a)*cos(b));
  vec3 right=vec3(cos(a),0.,-sin(a));
  vec3 up=cross(eye,right);
  float radius=3.7*view.z;
  vec3 ro=vec3(0,view.w,0)+eye*radius;
  vec3 rd=normalize((right*screen.x+up*screen.y)*view.z-eye*radius);
  float ground=rd.y<0.?-ro.y/rd.y:1e3;

  float t=radius-1.32;
  bool hit=false;
  // Rays grazing a seat need time to reach the backrest. Most exit early.
  for(int i=0;i<512;i++){
    if(t>=ground || t>radius+1.25)break;
    float d=model(ro+rd*t);
    if(d<pixel*.44){hit=true;break;}
    // The cushion and arm curves stretch distances outside the sofa.
    // A conservative step keeps the first hit on the outer fabric.
    #ifdef SOFA
      t+=d*.61;
    #else
      t+=d*.81;
    #endif
  }
  vec3 color;
  if(hit){
    vec3 p=ro+rd*t;
    vec3 n=normalAt(p);
    vec3 l=normalize(sun);
    float nl=max(0.,dot(n,l));
    float direct=nl>0.?shadow(p+n*.003):0.;
    float ao=occlusion(p,n)*(.43+.57*smoothstep(.0,.074,p.y));
    float light=(.59+.095*n.y+.087*n.z)*ao+direct*(.58*nl);
    color=finishSurface(p,n,-rd,light,direct,ao);
  }else{
    color=room(ro+rd*ground);
  }
  frag=vec4(color,1.);
}
