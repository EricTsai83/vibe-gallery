#define LAMP
float radiusAt(float y){
  // Three paper lobes, each with a slightly different diameter.
  float wave=cos((y-.318)*16.76);
  float radius=.194+.033*wave;
  radius-=.010*(1.-smoothstep(.35,.61,y))+.016*smoothstep(.8,1.06,y);
  radius-=.033*(1.-smoothstep(.068,.169,y))+.024*smoothstep(1.19,1.284,y);
  return radius;
}
float model(vec3 p){
  float r=length(p.xz);
  float body=max((r-radiusAt(p.y))*.85,abs(p.y-.671)-.597);
  float opening=max(r-.116,1.09-p.y);
  return min(max(-opening,body),bevel(vec2(r-.137,abs(p.y-.038)-.038),.004));
}
vec3 finishSurface(vec3 p,vec3 n,vec3 v,float light,float sunlit,float ao){
  float arc=atan(p.x,p.z);
  if(p.y<.074){
    float grain=textureAt(vec2(.17*arc,p.y+.068*arc),.11);
    vec3 wood=tone(vec2(.505+.07*sin(arc),.887));
    return wood*(1.06-.22*n.x+.18*n.y)*(1.+.46*grain)*smoothstep(-.01,.012,p.y);
  }
  float rings=smoothstep(.65,1.,cos((p.y-.063)*218.+.20*sin(arc*3.+p.y*3.)));
  float fibers=textureAt(p.xy,.088);
  float ribs=smoothstep(.968,1.,cos(arc*10.+3.14+.089*sin(p.y*13.)));
  float edge=smoothstep(.001,.005,1.268-p.y);
  float front=max(0.,dot(n,v));
  float warm=exp(-255.*pow(abs(p.y-.343),2.))+exp(-230.*pow(abs(p.y-.713),2.));
  float glow=.88+.09*warm+.093*front-.067*n.x-.091*smoothstep(.92,1.26,p.y);
  vec3 shade=vec3(1.,.852,.682)*glow+vec3(.074,.069,.057)*warm;
  vec2 uv=vec2(.18*arc+.092,p.y);
  float pulp=textureAt(uv,.091)+.65*textureAt(uv.yx,.135);
  vec3 silk=textureLod(tones,vec2(.501+.109*sin(arc),clamp(.91-.683*p.y,.072,.844)),2.75).rgb;
  vec3 paper=mix(shade,silk,.47)*(1.+pulp*.188+.144*fibers);
  vec3 bamboo=vec3(.64,.383,.188);
  return mix(bamboo,paper,edge*(1.-.277*rings)*(1.-.269*ribs));
}
