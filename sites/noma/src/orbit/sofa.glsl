#define SOFA
float model(vec3 p){
  vec3 s=vec3(abs(p.x)-.368,p.y-.216,p.z-.11);
  s.y+=.085*s.x*s.x+.026*s.z*s.z;
  s.x*=1.+.25*s.y*s.y;
  s.z+=.054*s.x*s.x+.23*s.y*s.y;
  float seat=rounded(s,vec3(.374,.18,.314),mix(.042,.092,smoothstep(-.12,.08,s.y)));
  vec3 back=vec3(abs(p.x)-.357,p.y-.381,p.z+.269);
  back.z+=back.y*.123+.088*back.x*back.x+.125*back.y*back.y;
  back.y+=.021*back.x*back.x;
  back.x*=1.+.17*back.y*back.y;
  float cushion=rounded(back,vec3(.365,.353,.157),.036);
  vec3 arm=vec3(abs(p.x)-.807,p.y-.31,p.z);
  arm.x*=1.+.95*arm.y*arm.y+.22*arm.z*arm.z;
  arm.y+=.092*arm.z*arm.z;
  arm.z+=.16*arm.y*arm.y;
  float side=rounded(arm,vec3(.109,.286,.439),mix(.051,.105,smoothstep(-.176,.045,arm.y)));
  float foot=rounded(vec3(abs(p.x)-.81,p.y-.024,abs(p.z)-.314),vec3(.074,.024,.064),.008);
  return min(foot,min(side,min(cushion,seat)));
}
vec3 finishSurface(vec3 p,vec3 n,vec3 v,float light,float sunlit,float ao){
  if(p.y<.027)return vec3(.175,.098,.042)*light;
  float weave=cloth(p*vec3(1.,2.5,1.)+vec3(.24,.03,.19),n,.54);
  float flecks=cloth(p*vec3(1.2,2.9,1.15),n,.49);
  float rim=pow(1.-clamp(dot(n,v),0.,1.),4.);
  float high=smoothstep(.29,.745,p.y);
  float sun=max(0.,dot(n,normalize(vec3(-.76,1.,.21))))*sunlit;
  float seatTop=smoothstep(.23,.40,p.y)*(1.-smoothstep(.403,.48,p.y));
  float shade=.585+.074*n.z+.065*n.y+.06*p.y+.12*high+.067*seatTop;
  shade+=.068*smoothstep(.07,.33,p.y)-.073*p.x;
  shade*=.20+.80*ao;
  shade*=.914+.086*smoothstep(.31,.435,p.z)+.066*high;
  shade-=.075*high*(1.-smoothstep(.42,.69,p.y));
  shade+=.08*smoothstep(.91,.99,n.y);
  float crease=1.-.21*exp(-abs(p.x)*110.);
  shade*=1.-.12*(1.-smoothstep(.0,.088,.733-abs(p.x)))*(1.-smoothstep(.17,.5,p.z));
  vec3 flax=vec3(.763,.633,.527)*shade*crease;
  vec3 highlight=vec3(.316,.306,.29)*(sun+.18*rim)*ao;
  // Each cushion has its own UV rectangle, inset from the piping.
  float halfWidth=abs(p.x);
  float x=.507+sign(p.x)*(.012+.45*halfWidth);
  vec3 back=tone(vec2(x,clamp(.484-.45*(p.y-.39),.333,.466)));
  float seatY=.552+.488*(.305-p.y)+.051*(.32-p.z);
  vec3 seat=tone(vec2(.507+sign(p.x)*(.013+.451*halfWidth),clamp(seatY,.499,.677)));
  float armY=clamp(.718-.541*p.y,.449,.675);
  vec3 arm=textureLod(tones,vec2((p.x<0.?.078:.925)+.24*(p.x-sign(p.x)*.81),armY),1.2).rgb;
  float onBack=(1.-smoothstep(-.132,-.075,p.z))*smoothstep(.37,.409,p.y);
  vec3 fabric=mix(seat,back,onBack);
  fabric=mix(fabric,arm,smoothstep(.677,.749,halfWidth));
  // Ease back to the weave along the roll of the arm and seat.
  float face=smoothstep(.01,.78,n.z+.67*n.y);
  vec3 clothTone=mix(flax+highlight,fabric*(.52+.48*ao),.81*face);
  vec3 color=clothTone*(1.+weave*.322+flecks*.194);
  float join=exp(-max(.0,p.z+.105)*23.)*exp(-abs(p.y-.392)*43.);
  join*=1.-smoothstep(.61,.7,abs(p.x));
  color*=(1.-.32*join)*(.53+.47*crease);
  float seam=abs(abs(p.x)-.823);
  float stitch=(1.-smoothstep(.0005,.002+pixel,seam))*smoothstep(.36,.423,p.z);
  stitch+=smoothstep(.35,.399,p.z)*(1.-smoothstep(.64,.69,abs(p.x)))*
    (1.-smoothstep(.0,.001+pixel,abs(p.y-.316+.091*pow(abs(abs(p.x)-.368),2.))));
  float flank=smoothstep(.67,.858,abs(p.x));
  float seatFace=(1.-smoothstep(.29,.39,p.y))*(1.-smoothstep(.63,.72,abs(p.x)));
  color*=1.-(.034+.036*p.x)*seatFace;
  color*=1.-.096*flank*max(0.,n.z);
  color+=vec3(.123,.108,.095)*flank*ao*max(0.,dot(n,normalize(vec3(-.69,.3,.57))));
  color+=vec3(.075,.06,.046)*smoothstep(.67,.77,abs(p.x))*max(.0,n.y);
  color*=1.-.054*seatTop*smoothstep(.23,.92,n.y);
  return color*(1.-.155*stitch);
}
