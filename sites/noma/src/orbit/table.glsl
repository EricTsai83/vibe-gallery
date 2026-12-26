#define TABLE
float model(vec3 p){
  float edge=length(p.xz*vec2(.29/.59,1.))-.29;
  float top=bevel(vec2(edge,abs(p.y-.283)-.021),.004);
  vec3 leg=vec3(abs(p.x)-.321,p.y-.133,p.z);
  leg.xz=mat2(.857,.515,-.515,.857)*leg.xz;
  float base=rounded(leg,vec3(.081,.133,.10),.025);
  return min(top,base);
}
vec3 finishSurface(vec3 p,vec3 n,vec3 v,float light,float sunlit,float ao){
  if(p.y>.261){
    vec2 uv=vec2(.5+p.x*.81,.5+p.z*1.55+(p.y-.304)*2.);
    float grainTop=textureAt(uv,1.)+.34*textureAt(uv+vec2(.34,.67),.375);
    float pore=textureAt(vec2(p.x*.21,p.z+p.y*1.35),.072);
    float face=smoothstep(.1,.97,n.y);
    float sun=clamp(.38-.41*p.x+.23*p.z,0.,1.);
    vec3 top=tone(vec2(.5+p.x*.715,.456+p.z*.153))*(.94+.125*sun);
    vec3 edge=tone(vec2(.5+p.x*.61,.526-.07*p.x*p.x))*(.88+.267*n.z-.187*n.x);
    edge*=1.+.164*textureAt(vec2(p.x*.17,p.y*1.31),.103);
    vec3 oak=mix(edge,top,face)*(1.+.138*grainTop+.091*pore);
    return oak+vec3(.19,.154,.113)*max(0.,n.y)*(1.-face)*sunlit;
  }
  vec2 uv=vec2(p.y+.13,abs(p.x)-.321+p.z*.43);
  float growth=textureAt(uv,.123)+.47*textureAt(uv,.057);
  float grainLight=1.+.375*growth+.175*textureAt(uv,.039);
  float lit=smoothstep(-.68,.71,-n.x+.07*n.z);
  float bounce=(.84+.16*ao)*(.65+.35*smoothstep(.0,.039,p.y));
  vec3 oak=mix(vec3(.331,.184,.09),vec3(.749,.505,.289),lit);
  float u=clamp(.501*abs(p.x),.085,.216);
  vec3 wood=tone(vec2((p.x<0.?.254:.76)+sign(p.x)*(u-.16),clamp(.69-.534*p.y,.547,.66)));
  float falloff=p.x>0.?.794:1.025;
  return mix(oak,wood,.88*smoothstep(-.25,.53,n.z))*grainLight*bounce*falloff*(1.06-.105*smoothstep(.128,.27,p.y));
}
