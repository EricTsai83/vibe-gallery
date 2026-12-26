#define CHAIR
float rearWeight(float z) {
  return 1.-smoothstep(-.255,-.005,z);
}
// The seat rolls over the front edge, then lifts away from the floor
// behind the toe. Its rear edge tucks into the narrower, raked back.
vec2 cushions(vec3 p) {
  float rear=rearWeight(p.z);
  float heel=.029*rear*(1.-smoothstep(.02,.205,p.y));
  p.y+=heel;
  vec3 seat=p-vec3(0,.17,.005);
  seat.y+=.091*p.x*p.x-.092*p.z*p.z-.069*p.z;
  seat.z+=.061*seat.x*seat.x;
  seat.z*=1.+.14*rear;
  seat.x*=1.+.078*rear;
  seat.x*=1.+.16*seat.y*seat.y+.084*seat.z*seat.z;
  float base=rounded(seat,vec3(.442,.207,.391),.181);
  vec3 back=p-vec3(0,.372,-.269);
  back.z+=back.y*(.04+.27*smoothstep(-.26,.0,back.y))-.166*back.x*back.x;
  back.z-=.057*smoothstep(.32,.68,p.y)*(1.-smoothstep(-.11,.095,back.z));
  back.y+=.155*back.x*back.x;
  float rest=rounded(back,vec3(.391,.299,.155),.148);
  // Inset the rear edge without expanding the outside of the foot.
  base+=.017*rear;
  rest-=.035*(1.-smoothstep(.0,.21,p.y));
  return vec2(base,rest);
}
float model(vec3 p) {
  vec2 parts=cushions(p);
  // Keep the outside continuous, with a tighter crease inside the seat.
  float crease=smoothstep(.19,.32,p.y)*smoothstep(-.31,-.18,p.z);
  float shell=fillet(parts.x,parts.y,mix(.066,.007,crease));
  float arch=.045*(1.-smoothstep(.132,.204,p.z))*(1.-1.15*rearWeight(p.z));

  return -fillet(-shell,p.y-arch,.027);
}
vec3 finishSurface(vec3 p,vec3 n,vec3 v,float light,float sunlit,float ao){
  // Offset the loops along all three axes to break up mirrored repeats.
  vec3 yarn=p+.008*sin(p.yzx*vec3(22.,18.,25.))+.004*sin(p.zxy*57.);
  yarn+=.0017*sin(157.*p.zxy+79.*p.yzx);
  float pile=cloth(yarn+vec3(.072,.088,.036),n,.254);
  mat3 bias=mat3(.8,.6,0.,-.6,.8,0.,0.,0.,1.);
  float nap=cloth(bias*yarn+vec3(.09,.04,.03),bias*n,.222);
  float grazing=1.-clamp(dot(v,n),0.,1.);
  float rim=grazing*grazing;
  float top=smoothstep(.38,.95,n.y);
  float key=max(0.,dot(n,normalize(vec3(.79,1.,-.57))))*sunlit;
  float side=smoothstep(.66,.984,n.x);
  float lift=.6+.4*smoothstep(.012,.24,p.y);
  float exposure=(.423+.038*n.y+.242*side+.074*top)*ao+key*.54;
  vec3 dye=vec3(.38,.322,.14)*exposure*lift;
  vec3 sheen=vec3(.35,.313,.205)*(.25*rim+.49*top);
  // Wrap the seat and back independently to keep the join in shadow.
  float u=clamp(.5+.398*p.x-.745*p.z,.175,.827);
  float topEdge=.45+.048*smoothstep(.42,.74,u)+.093*smoothstep(.717,.853,u);
  float bottomEdge=.701+.044*exp(-5.*abs(u-.47));
  float y=clamp(.756+.092*(u-.21)-p.y*.85,topEdge,bottomEdge);
  vec3 seat=textureLod(tones,vec2(u,y),1.7).rgb;
  float by=clamp(.437-(p.y-.36)*.79,.207,.404);
  float bx=clamp(.666+.446*p.x-.35*(p.z+.276),.658-.49*(by-.207),.922);
  vec3 rest=textureLod(tones,vec2(bx,by),1.4).rgb;
  float back=smoothstep(.315,.39,p.y)*(1.-smoothstep(-.136,-.06,p.z));
  float facing=smoothstep(.04,.57,dot(n,vec3(.84,.32,.45)));
  vec3 tint=mix(seat,rest,back);
  tint*=.92+.08*top;
  tint*=1.-.18*smoothstep(.196,.313,p.z)*(1.-top);
  float roll=smoothstep(.03,.41,p.x)*smoothstep(.284,.383,p.y)*(1.-smoothstep(.40,.5,p.y));
  vec3 base=mix(dye+sheen*ao,tint*(.36+.64*ao),.64*facing*(1.-smoothstep(.15,.34,tint.b)));
  base+=vec3(.045,.045,.028)*roll*top;
  base*=.8+.2*smoothstep(.023,.124,p.y);
  base+=vec3(.036,.034,.029)*side*lift;
  base*=1.-.16*smoothstep(.06,.25,p.x)*(1.-top)*smoothstep(.42,.58,p.y);
  base+=vec3(.05,.047,.038)*smoothstep(.55,.66,p.y)*max(0.,n.y);
  // Shade the actual fold where the two padded surfaces meet.
  vec2 parts=cushions(p);
  float fold=exp(-abs(parts.x-parts.y)*80.)*smoothstep(.19,.32,p.y);
  base*=1.-.54*fold;
  base+=vec3(.084,.074,.052)*rim*(.22+.78*top)*ao;
  base*=1.-.14*smoothstep(.315,.39,p.y)*(1.-smoothstep(.43,.57,p.y))*(1.-top);
  // Small tufts pick up light even on the shadow side of the roll.
  float loops=1.56*pile+1.17*nap;
  float glint=smoothstep(.035,.39,loops)*(.043+.078*max(n.x,0.)*(1.-side));
  loops*=1.-.39*top;
  vec3 wool=base*max(.22,1.+loops)+.11*sheen*ao;
  wool+=vec3(1.,.894,.632)*glint*lift*ao;
  wool=mix(wool,vec3(dot(wool,vec3(.299,.587,.114))),.087);
  // Preserve olive highlights when individual fibres catch the sun.
  float peak=max(wool.r,max(wool.g,wool.b));
  float excess=max(0.,peak-.72);
  return wool*(1.-excess*excess/((.28+excess)*max(peak,.001)));
}
