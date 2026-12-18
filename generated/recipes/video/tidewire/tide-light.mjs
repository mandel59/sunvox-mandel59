import {interiorTag,railTag,whaleAspect,whaleEye} from "./tide-model.mjs";

// The sky has no parallax. Everything below it, including the sea, is geometry.
// Queue all links before the first status check. In particular, asking for
// COMPILE_STATUS eagerly can stall the active view even with KHR enabled.
export async function linkPrograms(gl,sources,signal){
  const parallel=gl.getExtension("KHR_parallel_shader_compile");
  const shaders=new Map(),programs={};
  try{
    for(const [name,[vs,fs]] of Object.entries(sources)){
      const id=programs[name]=gl.createProgram();
      for(const [kind,src] of [[gl.VERTEX_SHADER,vs],[gl.FRAGMENT_SHADER,fs]]){
        const key=kind+":"+src;
        if(!shaders.has(key)){
          const shader=gl.createShader(kind);
          shaders.set(key,shader);
          gl.shaderSource(shader,"#version 300 es\nprecision highp float;\n"+src);
          gl.compileShader(shader);
        }
        gl.attachShader(id,shaders.get(key));
      }
      gl.linkProgram(id);
    }
    const ids=Object.values(programs);
    gl.flush();
    // Window RAF may stop during XR or background playback.
    for(;;){
      signal.throwIfAborted();
      if(gl.isContextLost())throw Error("WebGL context lost");
      if(!parallel||ids.every(id=>gl.getProgramParameter(id,parallel.COMPLETION_STATUS_KHR)))break;
      await new Promise(resolve=>setTimeout(resolve,12));
    }
    for(const id of ids){
      if(!gl.getProgramParameter(id,gl.LINK_STATUS)){
        for(const shader of shaders.values()){
          if(!gl.getShaderParameter(shader,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(shader));
        }
        throw Error(gl.getProgramInfoLog(id));
      }
    }
    return programs;
  }catch(error){
    for(const id of Object.values(programs))gl.deleteProgram(id);
    throw error;
  }finally{
    for(const shader of shaders.values())gl.deleteShader(shader);
  }
}

const common=`
uniform vec4 clock;

#define t clock.x
#define bass clock.y
#define pluck clock.z
#define hiss clock.w
const float pi=3.14159265,tau=6.28318531;
const vec3 ink=vec3(26,12,50)/255.,dark=vec3(48,16,68)/255.,plum=vec3(80,20,95)/255.,
  violet=vec3(122,39,135)/255.,rose=vec3(238,101,158)/255.,pink=vec3(255,153,201)/255.,
  peach=vec3(255,188,174)/255.,gold=vec3(255,231,147)/255.,cream=vec3(255,243,204)/255.;
float sat(float v){return clamp(v,0.,1.);}
float s(float a,float b,float z){float f=sat((z-a)/(b-a));return f*f*(3.-2.*f);}
float hash(vec2 p){
  vec3 q=fract(p.xyx*vec3(.1031,.103,.0973));
  q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);
}
float n(vec2 p){
  vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
  return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);
}
float fb(vec2 p){return n(p)*.54+n(p*2.15+17.)*.29+n(p*4.65+32.)*.17;}
float line(float x,float r){return s(r+.0015,r-.0015,abs(x));}
mat2 rot(float a){return mat2(cos(a),sin(a),-sin(a),cos(a));}
float spark(vec2 p,float r){
  vec2 q=abs(p)/r;
  return s(1.,.68,q.x+q.y+5.*q.x*q.y);
}
uniform float day,sunRadius;
uniform vec3 sunshine;
vec3 firmament(vec3 d){
  if(t>=108.){
    float a=atan(d.y,d.x)+(t-108.)*.23;
    float wedge=fract(7.*a/tau);
    vec3 c=mix(violet,plum,s(.3,-1.,d.z));
    c=mix(c,pink,s(.078,.084,wedge)*s(.802,.796,wedge));
    c=mix(c,gold,s(.212,.216,wedge)*s(.69,.687,wedge));
    return mix(ink,c,s(.16,.44,length(d.xy)));
  }
  float e=d.y;
  vec3 dusk=mix(ink,violet,s(.48,.02,e));
  dusk=mix(dusk,rose,s(.19,-.17,e));
  vec3 dawn=mix(mix(violet,pink,s(.82,.18,e)),gold,s(.24,-.095,e));
  vec3 c=mix(dusk,dawn,day);
  float dist=length(d-sunshine),r=dist/sunRadius;
  vec3 right=normalize(cross(sunshine,vec3(0,1,0)));
  vec2 q=vec2(dot(d,right),dot(d,cross(right,sunshine)));
  bool leap=t>=68.&&t<80.;
  if(leap){
    // Register the disc with the original drawing on the world -Z axis.
    // Use the view ray, never viewport pixels or either eye's origin.
    vec2 plate=d.xy/max(.35,-d.z)-sunshine.xy/(-sunshine.z);
    float front=s(.35,.61,-d.z);
    r=mix(r,length(plate)/sunRadius,front);
    q=mix(q,plate,front);
  }
  float a=leap?atan(-q.y,q.x)-t*pi/56.-(t-64.)*.055:atan(q.y,q.x)+t*.044;
  float sector=a*7./pi;
  float wedge=s(.01,.02,fract(sector))*s(.824,.812,fract(sector));
  vec3 pigment=mix(violet,gold,step(1.,mod(sector,2.)));
  float fan=(1.-.84*s(62.,64.,t)*s(74.,70.,t))*s(0.,.43,dot(d,sunshine));
  c=mix(c,pigment,(.065+.21*day)*fan*wedge*exp(-r*.15));
  c+=vec3(.21,.086,.031)*exp(-r*.9);
  c=mix(c,gold,fan*.65*(line(r-1.125,.0034)+line(r-1.16,.003)));
  c=mix(c,cream,fan*.42*s(.87,1.,cos(a*112.))*s(1.45,1.18,r)*s(1.16,1.18,r));
  vec3 sun=mix(mix(cream,gold,s(.0,.88,r)*.7),mix(pink,pigment,wedge),s(.58,1.,r)*(.24+.47*day));
  c=mix(c,sun,s(1.005,.995,r));c=mix(c,cream,line(r-1.,.005));
  // Two ink densities in the same ragged cloud band, wrapped along the coast.
  vec2 dir=rot(.013*t)*d.xz;
  vec2 v=vec2(dir.x*3.8+dir.y*2.18+e,23.*e+dir.y*.95);
  v.y+=.24*sin(v.x*2.2+t*.12)+.15*n(v);
  float clouds=fb(v+vec2(t*.039,2.7));
  float m=s(-.1,.12,e)*s(.71,.36,e);
  c=mix(c,mix(violet,rose,day),m*(.23*s(.47,.78,clouds)+.31*s(.605,.622,clouds)));
  c=mix(c,mix(pink,cream,day),m*.58*s(.717,.732,clouds));
  c+=vec3(.09,.05,.026)*m*s(.61,.62,clouds)*s(.66,.63,clouds);
  float streak=n(vec2(v.x*1.05,v.y*9.));
  c+=mix(rose,peach,day)*.183*m*s(.819,.88,streak);
  vec2 grid=d.xz/(1.+abs(e))*87.;
  vec2 id=floor(grid);
  float k=hash(id);
  vec2 cell=fract(grid)-.22-.56*vec2(hash(id+5.),hash(id+21.));
  float star=s(.11,.017,length(cell))*s(.77,.97,k);
  if(k>.989)star+=spark(cell,.35+.11*pluck);
  c+=cream*star*s(-.02,.22,e)*s(1.,1.2,r)*(.77+.19*sin(t*2.+k*390.))*(1.-day*.77);
  return c;
}
`;

const vertex=`
layout(location=0)in vec3 point;
layout(location=1)in vec3 normal;
layout(location=2)in mat4 model;
layout(location=6)in vec4 surface;
layout(location=7)in vec4 region;
uniform mat4 clip;
uniform vec3 eye;
uniform vec4 clock;
uniform float whalePhase;
uniform vec2 bank; // angle, sea level
out vec3 world,N,local;
flat out vec4 paint;
out vec2 uv;
void main(){
  vec3 p=point,n=normal;
  // Roll the flukes around the undeformed peduncle first. Rolling after
  // the wave would rotate the vertical offset away from the spine.
  paint=surface;
  if(surface.a==39.){
    float side=sign(determinant(mat3(model)));
    float beat=sin(whalePhase-3.14159265-4.2);
    float spread=(side>0.?.144+.05*beat:.207-.018*beat)/.16;
    p.z*=spread;
    n.z/=spread;
    float rollAngle=clock.x<80.?67.+6.*cos(whalePhase-5.):53.+14.*cos(whalePhase-5.);
    float a=radians(rollAngle)*side;
    mat2 roll=mat2(cos(a),sin(a),-sin(a),cos(a));
    vec2 pivot=vec2(.039,0.);
    p.yz=pivot+roll*(p.yz-pivot);
    n.yz=roll*n.yz;
    paint.a=7.;
  }
  // The tail, flippers and skin all follow the same travelling wave.
  if(paint.a==3. || paint.a==7.){
    float u=clamp(p.x,0.,1.),a=whalePhase-5.*u,b=whalePhase-3.*u;
    float tail=clock.x<80.?.092:.067,body=clock.x<80.?.041:0.;
    p.y+=tail*u*u*sin(a)+body*u*sin(b);
    if(p.x<1.)n.x-=n.y*(tail*u*(2.*sin(a)-5.*u*cos(a))+body*(sin(b)-3.*u*cos(b)));
  }
  world=(model*vec4(p,1.)).xyz;
  // The drawing rolls the railway about the vanishing point. Bank only
  // this layer, leaving the horizon, birds and both eye poses level.
  // Return to level at the shore and anchor the footings in the water.
  if(surface.a>=${railTag}.){
    paint.a-=${railTag}.;
    float a=bank.x*(1.-smoothstep(84.,126.,abs(world.z)))*smoothstep(.55,1.9,world.y-bank.y);
    world.xy=mat2(cos(a),sin(a),-sin(a),cos(a))*world.xy;
  }
  // Deform the complete bore, lining and rail bed together. Keep the local
  // tangent straight at the headset instead of yawing the viewer.
  if(clock.x>47. && clock.x<61. && world.z<0. && surface.a!=2. && surface.a!=46. && surface.a<${interiorTag}.){
    float u=clock.x-47.;
    float turn=smoothstep(0.,4.,u)*(1.-smoothstep(9.,14.,u));
    float depth=-world.z;
    world.x+=turn*(219./1060.)*sin(.67*u+.58)*depth*depth/(depth+16.);
  }
  // The water's wave field moves with the shore as the carriage passes.
  local=surface.a==2.?mat3(model)*point:point;
  mat3 m=mat3(model);
  N=normalize(m*(n/vec3(dot(m[0],m[0]),dot(m[1],m[1]),dot(m[2],m[2]))));
  uv=region.xy+region.zw*(vec2(1.,-1.)*point.xy*.5+.5);
  // Recover the angle around the undeformed section from its inward
  // normal. The skin and the eye keep their registration as the jaw tapers.
  if(surface.a==3.)uv=-normalize(normal.yz*vec2(1.,${whaleAspect}));
  if(paint.a==11.||paint.a==12.||paint.a==33.){
    uv=vec2(dot(world-eye,normalize(m[0])),dot(world-eye,normalize(m[1])));
  }
  gl_Position=clip*vec4(world,1.);
}`;

const fragment=`
in vec3 world,N,local;
in vec2 uv;
flat in vec4 paint;
uniform vec3 eye;
uniform sampler2D signs;
out vec4 pixel;

uniform sampler2D mirror,catchlight;
uniform bool capture;
uniform vec2 resolution;
uniform float clipWater;
uniform vec3 rolling; // wheel angle, deck travel, angular speed
// Enamel plate in carriage coordinates. The same print wraps the rolling
// stock in the station, on the viaduct, in the close-up and in the iris.
// Filter the ink in each eye before the print pass shrinks fine strokes.
float cover(float d,float aa){
  return 1.-smoothstep(-aa,aa,d);
}
float panel(vec2 p,vec2 size,float aa){
  vec2 d=abs(p)-size;
  return cover(max(d.x,d.y),aa);
}
float inset(vec2 p,vec2 size,float radius,float aa){
  vec2 q=abs(p)-size+radius;
  return cover(length(max(q,vec2(0.)))+min(max(q.x,q.y),0.)-radius,aa);
}
float inkBand(float p,float radius,float aa){
  // Conserve the coverage of hairlines smaller than a distant pixel.
  return cover(p-radius,aa)-cover(p+radius,aa);
}

// The repeated four-door rhythm and the little cab lights in rail.h.
// All windows share a single dark reveal. Only the fittings behind the
// glass move relative to the frame as the viewer leans along the platform.
vec3 carriageSide(vec2 p,vec2 ray,vec2 pixelSize,int end){
  float x=p.x,y=p.y;
  float ax=pixelSize.x,ay=pixelSize.y,aa=max(ax,ay);
  vec3 trim=mix(vec3(.655,.282,.56),rose,day*.76);
  vec3 c=mix(trim,violet,inkBand(y-.692,.077,ay));
  c=mix(c,gold,inkBand(y-1.385,.049,ay));
  c=mix(c,ink,s(1.61-ay,1.61+ay,y));
  c=mix(c,peach,s(3.08-ay,3.08+ay,y));
  c=mix(c,gold,inkBand(y-3.32,.045,ay));
  c=mix(c,ink,cover(y-.545,ay));

  // Group a pair of tall panes after every double door. Clamp the index
  // so the guards' lights at the two ends never start another repeat.
  float groupIndex=clamp(floor((x+5.19)/2.62),0.,3.);
  float dx=x+4.645-groupIndex*2.62;
  float glassX=dx-(dx<1.27?.855:1.685);
  vec2 q=vec2(glassX,y-2.355);
  float pane=inset(q,vec2(.372,.556),.047,aa);
  vec3 light=mix(vec3(1.,.67,.56),gold,s(-.53,.23,q.y));
  light=mix(light,cream,.72*inkBand(q.y-.012,.368,ay));
  light=mix(light,peach,inkBand(q.y+.37,.092,ay));
  light=mix(light,cream,.64*inkBand(q.x+.37*q.y+.1,.095,aa));
  if(t>=8.&&t<16.){
    vec2 handle=q-ray*.21;
    handle.x=abs(handle.x)-.188;
    float strap=inkBand(handle.x,.011,ax)*s(.25-ay,.25+ay,handle.y);
    float loop=inkBand(length(handle-vec2(0,.208))-.05,.009,aa);
    light=mix(light,plum,max(strap,loop)*.9);
  }
  c=mix(c,light,pane);

  vec2 door=vec2(dx,y-1.865);
  c=mix(c,ink,inset(door,vec2(.475,1.272),.069,aa));
  c=mix(c,trim,inset(door,vec2(.424,1.21),.038,aa));
  c=mix(c,dark,panel(door,vec2(.019,1.219),aa));
  vec2 slit=vec2(abs(dx)-.207,y-2.36);
  c=mix(c,plum,inset(slit,vec2(.171,.601),.039,aa));
  c=mix(c,gold,inset(slit,vec2(.135,.55),.023,aa));
  c=mix(c,peach,panel(vec2(dx,y-.703),vec2(.361,.025),aa));

  vec2 cab=vec2(abs(x)-5.565,y-2.36);
  bool outer=float(end)*x>0.;
  c=mix(c,plum,inset(cab,vec2(.194,.558),.04,aa));
  c=mix(c,outer?rose:gold,inset(cab,vec2(.15,.508),.022,aa));
  if(outer){
    c=mix(c,ink,inkBand(cab.y-1.04*cab.x,.026,aa)*inset(cab,vec2(.15,.508),.022,aa));
    float r=length(cab+vec2(-.069,1.18));
    c=mix(c,ink,cover(r-.123,aa));
    c=mix(c,end>0?cream:rose,cover(r-.084,aa));
  }
  return mix(c,ink,s(5.791-ax,5.791+ax,abs(x)));
}

// Crossing::trainBack, in the drawing's 2.82 m wide end elevation.
// Keep the side reflections parallel across the two panes and frame the
// tall centre door with a continuous keyline instead of separate boxes.
vec3 carriageEnd(vec2 p,float aa,bool rear){
  float x=abs(p.x),y=p.y;
  vec3 c=mix(rose,dark,s(1.53-aa,1.53+aa,y));
  c=mix(c,cream,s(3.16-aa,3.16+aa,y));
  c=mix(c,gold,inkBand(y-1.36,.05,aa));
  c=mix(c,ink,cover(y-.57,aa));
  c=mix(c,ink,cover(x-.438,aa));
  c=mix(c,plum,panel(vec2(x,y-1.87),vec2(.386,1.275),aa));
  vec2 centre=vec2(x,y-2.255);
  c=mix(c,gold,panel(centre,vec2(.31,.63),aa));
  c=mix(c,vec3(.58,.235,.51),panel(centre,vec2(.276,.576),aa));
  c=mix(c,ink,panel(vec2(x,y-3.271),vec2(.383,.131),aa));
  c=mix(c,pink,panel(vec2(x,y-3.271),vec2(.265,.034),aa));

  vec2 q=vec2(x-.874,y-2.306);
  c=mix(c,peach,panel(q,vec2(.36,.691),aa));
  vec3 pane=mix(plum,vec3(.69,.295,.581),inkBand(q.y-.71*sign(p.x)*q.x-.249,.143,aa));
  pane=mix(pane,ink,inkBand(q.x-.375*q.y+.066,.018,aa)*cover(q.y-.166,aa));
  c=mix(c,pane,panel(q,vec2(.313,.638),aa));
  vec2 lamp=vec2(x-1.044,y-.938);
  float r=length(lamp);
  c=mix(c,ink,cover(r-.181,aa));
  c=mix(c,pink,inkBand(r-.149,.015,aa));
  c=mix(c,rear?vec3(.91,.095,.42):gold,cover(r-.127,aa));
  c=mix(c,rear?rose:cream,cover(r-.081,aa));
  c=mix(c,rear?pink:cream,cover(r-.046,aa));
  if(!rear)c+=cream*.8*spark(lamp,.163+.174*hiss);
  c=mix(c,cream,spark(vec2(p.x,y-1.05),.178));
  return mix(c,ink,s(1.292-aa,1.292+aa,x));
}

vec3 coach(vec3 q,vec2 ray,int end){
  vec3 p=q*vec3(5.98,1.525,1.41)+vec3(0,1.95,0);
  vec3 aa=max(vec3(.001),fwidth(p)*.55);
  if(q.y>.947){
    float roof=panel(p.xz,vec2(5.79,1.247),max(aa.x,aa.z));
    return mix(ink,mix(peach,cream,roof),panel(p.xz,vec2(5.92,1.345),max(aa.x,aa.z)));
  }
  if(q.y<-.963)return ink;
  if(abs(q.x)>.977){
    if(float(end)*q.x<.5)return ink;
    return carriageEnd(p.zy,max(aa.y,aa.z),end<0);
  }
  return carriageSide(p.xy,ray,aa.xy,end);
}

vec3 ventilator(vec3 q){
  vec2 aa=max(vec2(.001),fwidth(q.xz)*.55);
  vec3 c=mix(ink,vec3(.61,.25,.51),panel(q.xz,vec2(.934,.916),max(aa.x,aa.y)));
  float slot=abs(fract(q.x*3.+.5)-.5);
  float grooves=mix(inkBand(slot,.152,3.*aa.x),.304,s(.09,.24,aa.x));
  float slots=grooves*panel(q.xz,vec2(.806,.747),max(aa.x,aa.y));
  return mix(c,dark,slots);
}

vec3 water(vec3 d){
  // Locally stretched wavelets break up the *actual* mirror image of the
  // carriages, sun and piers. Stabilise the fine frequencies at the horizon.
  vec2 q=local.xz;
  vec2 w=vec2(.24*q.x+.07*q.y,2.8*q.y-.27*q.x);
  vec2 crossWind=vec2(.29*q.y-.051*q.x,2.7*q.x+.24*q.y);
  float side=s(.33,.87,abs(d.x));
  float a=mix(fb(w+vec2(.012,-.49)*t),fb(crossWind+vec2(-.06,.37)*t),side);
  float b=n(w*vec2(1.2,1.7)+vec2(.26,-.95)*t);
  float fine=n(crossWind*vec2(1.2,2.6)+vec2(.64,-1.5)*t);
  float wave=a*.58+mix(b,fine,side)*.38+.04*n(q*2.+t*.26);
  float depth=s(0.,.68,-d.y);
  // Compress wave contrast and the displacement of the mirrored shore
  // toward the horizon, leaving long, thin reflections in the distance.
  float distant=s(35.,192.,length(q));
  wave=mix(wave,.5+.095*(a-.5),distant*.91);
  vec2 jitter=mix(1.,.13,distant)*vec2((wave-.5)*(.069+.29*depth),(b-.5)*(.012+.089*depth));
  vec3 reflection=capture?mix(plum,pink,.45+.28*wave):texture(mirror,gl_FragCoord.xy/resolution+jitter).rgb;
  vec3 water=mix(mix(violet,ink,depth),mix(rose,violet,depth),day);
  vec3 c=mix(water,reflection,.61-.22*depth);
  c=mix(c,mix(ink,plum,day),.31*s(.49,.34,wave));
  float path=length(normalize(d.xz)-normalize(sunshine.xz))+abs(d.y+sunshine.y)*.17;
  float glint=s(.33+.04*depth,.024,path+abs(wave-.5)*.26);
  c=mix(c,gold,s(.48,.65,wave)*glint*.87);
  c=mix(c,cream,s(.714-.078*glint,.744-.078*glint,wave)*(.39+.53*glint));
  c=mix(c,peach,s(.5,.517,wave)*s(.541,.52,wave)*(.125+.22*glint));
  // Short glints on wavelets, fixed to the surface for both eyes.
  // Let the whale break the stillness before the water lights up again.
  float quiet=s(62.,64.,t)*s(74.,70.,t);
  vec2 waveCell=q*.314;
  float seed=hash(floor(waveCell));
  vec2 offset=fract(waveCell)-vec2(.22+.56*seed,.22+.56*hash(floor(waveCell)+13.));
  float flash=pow(max(0.,cos(t*(2.8+2.*seed)+seed*50.)),7.);
  float size=(.025+.093*hiss+.041*pluck)*(.38+.62*flash);
  float crossGlint=spark(offset,size)+.6*spark(offset*vec2(.41,5.),size);
  c+=mix(peach,cream,seed)*crossGlint*flash*(1.-.88*quiet)*s(.012,.194,-d.y)*s(92.,37.,length(q));
  return c;
}

// Map marks to the whale's rest surface, before the spine wave. The same
// eight stars travel with its skin even as the tail rolls away from the eye.
const vec2 pins[8]=vec2[8](vec2(.265,.42),vec2(.315,.52),vec2(.369,.34),vec2(.458,.48),
  vec2(.531,.08),vec2(.622,.38),vec2(.689,.16),vec2(.794,.24));
float stripe(float v,float width){
  float aa=max(fwidth(v)*.58,.00001);
  return 1.-smoothstep(width-aa,width+aa,abs(v));
}
vec2 eyeSpace(vec3 p){
  return (p.xy-vec2(${whaleEye.x},${whaleEye.y}))/${whaleEye.radius};
}
vec3 hide(vec3 q,float rim){
  float u=clamp(q.x,0.,1.);
  float y=uv.x;
  // Voyager::mouth, normalized to the height of each elliptical section.
  // The lip starts nearly level, passing just below the eye at station 229.
  float lip=mix(.025+.25*s(.022,.284,u),1.,s(.19,.624,u));
  float chin=y+lip;
  float phase=t*1.86;
  vec3 c=mix(ink,plum,.11+.33*s(.24,-.53,y)+.16*s(.5,1.,y));
  c+=violet*(.34*rim+.065*fb(19.*q.xy));
  // The fourteen grooves in cetacean.h fan from different points on the
  // lip. Interpolate toward the keel on the skin, including its far side.
  float aa=max(.0001,.58*fwidth(chin));
  if(chin<.04&&u<.624){
    float groove=1.;
    for(int j=0;j<14;j++){
      float k=float(j),f=k/13.;
      float start=.008+.166*f*f;
      // Implicit parabola instead of sqrt(u-start): keep the steep ends
      // at the lip continuous at a distance and in the iris close-up.
      float span=(.16+.063*k)*1.8*(1.-lip);
      float a=span*span/(.584-start);
      float distance=abs(chin*chin-a*(u-start))*inversesqrt(.14*.14*a*a+4.*chin*chin+.00001);
      groove=min(groove,distance);
    }
    float v=sat(-chin/max(.001,1.-lip));
    vec3 throat=mix(rose,violet,s(.028,.288,u));
    vec3 belly=mix(throat,peach,s(.0,1.,v));
    float pleat=1.-smoothstep(.006-aa,.006+aa,groove);
    belly=mix(belly,plum*.85,pleat*s(.584,.51,u));
    c=mix(c,belly,1.-smoothstep(-aa,aa,chin));
    c=mix(c,ink,1.-smoothstep(.013-aa,.013+aa,abs(chin)));
  }
  float g=.93-y-.065*sin(20.*u+phase+y*4.);
  float current=g/(.16+.89*s(.2,.8,u));
  float curves=stripe(fract(current*13.)-.5,.044);
  c=mix(c,peach,.32*curves*s(.08,.36,u)*s(.94,.68,u)*s(1.,.63,current)*s(0.,.24,current));
  vec2 p=vec2(u,atan(uv.y,uv.x)*.095)*72.;
  float k=hash(floor(p));
  vec2 cell=fract(p)-.21-.58*vec2(hash(floor(p)+3.),hash(floor(p)+11.));
  float spot=s(.162,.053,length(cell))*s(.42,.97,k);
  c=mix(c,mix(rose,peach,k),spot*s(.035,.22,chin)*.85);
  vec2 metric=vec2(1.,max(.028,.124-.173*max(0.,u-.27)));
  for(int j=0;j<8;j++){
    vec2 a=metric*(vec2(u,y)-pins[j]);
    if(j>0){
      vec2 b=metric*(pins[j-1]-pins[j]);
      float distance=length(a-b*sat(dot(a,b)/dot(b,b)));
      c=mix(c,peach,s(.0018,.0002,distance)*.83);
    }
    float size=.008+.002*sin(float(j)*4.+phase)+.003*pluck;
    c+=gold*(spark(a,size)+.76*s(.0035,.0009,length(a)));
  }
  // Curved lower lid and luminous rim at the crest.
  if(t<96.){
    vec2 lid=eyeSpace(q)*vec2(1.,1.84);
    c=mix(c,rose,stripe(length(lid)-2.63,.16)*s(.0,-1.33,lid.y));
  }
  if(t<80.)c=mix(c,gold,.84*stripe(y-.946,.015));
  c=mix(c,gold,s(.42,.71,rim)*s(.07,.65,y));
  return mix(c,ink,s(.52,.84,rim));
}

// A convex reflection in the pupil. Cars move in the opposite direction to
// the crossing. Head translation shifts the reflection under the cornea.
vec3 iris(vec3 q,vec3 d,vec3 normal){
  float a=atan(q.y,q.x),r=length(q.xy);
  // Fourteen groups of engraved lines, like the rays on the wheels.
  float spoke=(a+.035*r)*224./tau;
  float tip=.845+.111*hash(vec2(floor(spoke),57.));
  float lineMask=1.-smoothstep(.12,.37,abs(fract(spoke)-.5));
  float inkWeight=.84-.51*fract(spoke/16.);
  vec3 c=mix(plum,rose,.48+.12*cos(14.*a));
  c=mix(c,gold,lineMask*inkWeight*s(tip,tip-.024,r));
  c=mix(c,gold,s(.017,.007,length(vec2(r-.941,.42*sin(a*7.)))));
  c=mix(c,ink,stripe(r-.827,.019));
  c=mix(c,rose,stripe(r-.972,.011));
  c=mix(c,gold,stripe(r-.805,.009));
  // Reflect the incident ray in the convex cornea. The atlas looks back
  // towards +Z so its right vector is -X. Both eyes sample it independently.
  vec3 reflected=reflect(d,normalize(vec3(.172*q.xy,1.)));
  vec2 image=.5+vec2(-.5,.5)*reflected.xy/max(.05,reflected.z);
  // A slight bow at the two edges carries the viaduct around the eye.
  image.y-=.074*q.x*q.x;
  vec3 pupil=texture(catchlight,clamp(image,.001,.999)).rgb;
  pupil=mix(pupil*vec3(1.,.86,1.),ink,.035+.19*s(.38,.755,r));
  pupil=mix(pupil,ink,s(.473,.5,max(abs(image.x-.5),abs(image.y-.5))));
  c=mix(c,pupil,s(.764,.75,r));
  c+=.57*pink*stripe(r-.70,.009)*s(.73,.93,cos(a-2.34));
  c+=.68*gold*stripe(r-.685,.005)*s(.81,.97,cos(a+1.13));
  // Only let the catchlight open up once the last carriage has passed.
  // Its final location and size lead into the sun in the return window.
  float u=t-96.,leave=s(6.45,8.,u);
  float flare=1.-s(1.4,2.9,u)+s(6.22,7.14,u);
  vec2 glint=vec2(.251+.094*sin(.75*u),.329-.045*cos(1.7*u));
  vec2 offset=q.xy-glint;
  float radius=mix(.024+.091*flare,.464,leave);
  float distance=length(offset);
  c+=gold*(.13+.34*flare)*exp(-2.6*distance/radius);
  c+=peach*leave*.29*exp(-1.7*distance);
  c=mix(c,gold,s(radius+.007,radius-.007,distance));
  c=mix(c,cream,spark(offset,radius*(1.94+.38*pluck))*flare*(1.-leave));
  c+=vec3(.36,.13,.28)*pow(max(0.,dot(reflect(d,normal),normalize(vec3(.52,.5,.84)))),17.);
  return c;
}
void main(){
  if(world.y<clipWater || (capture&&world.z<.15))discard;
  vec3 delta=world-eye,d=normalize(delta);
  vec3 normal=normalize(N);
  if(dot(normal,d)>0.)normal=-normal;
  float rim=pow(1.-abs(dot(d,normal)),2.);
  float lambert=dot(normal,normalize(vec3(-.51,.79,.36)));
  float key=clamp(.52+.53*lambert,0.,1.);
  bool inside=paint.a>=${interiorTag}.;
  int mode=int(paint.a)-(inside?${interiorTag}:0);
  float opacity=1.;
  vec3 base=paint.rgb;
  vec3 c=base*(.58+.48*key)+vec3(.04,.016,.061)*key;
#if defined(SEA)
  c=water(d);
#elif defined(CARRIAGE)
  c=coach(local,uv/max(.001,length(delta)),mode==11?0:mode==12?1:-1);
#elif defined(WHALE)
  if(mode==3){
    c=hide(local,rim);
    if(t>=96.&&t<104.){
      // Concentric eyelid folds give way to the same constellation and
      // throat pleats seen during the leap, around both sides of the head.
      // Eyelid folds and freckles are measured in iris radii.
      vec2 v=eyeSpace(local);
      float lower=1.49-1.23*s(-.24,-2.82,v.x)-1.04*s(.14,2.64,v.x);
      float upper=1.31-1.17*s(-.21,-2.43,v.x)-.65*s(.18,2.13,v.x)+.18*s(2.,2.9,v.x);
      float h=abs(v.y)-(v.y<0.?lower:upper);
      float band=fract(h/.121);
      vec3 lid=mix(ink,plum,s(.53,3.84,abs(v.y))*.6);
      float groove=s(-.034,.02,h)*s(.73,.679,h)*s(.52,.77,band);
      float taper=s(2.96,1.47,abs(v.x));
      float crest=s(.024,.008,abs(h-.021))*s(2.18,.57,abs(v.x+.4));
      lid=mix(lid,mix(v.y<0.?rose:violet,plum,s(0.,.84,h)),max(groove*taper,crest));
      lid+=pink*.56*s(.205,.024,length(fract(v*4.26)-.5))*s(.81,1.,hash(floor(v*4.26)));
      c=mix(lid,c,s(1.97,5.2,length(v*vec2(.77,1.27))));
      c+=violet*.21*rim;
    }
  }
  if(mode==5)c=iris(local,d,normal);
#else
  if(mode==1)c=base;
  if(mode==4){
    vec4 label=texture(signs,uv);
    opacity=label.a;
    if(t<8.&&abs(world.x)<1.2)opacity*=s(3.65,4.36,t)*s(7.83,7.29,t);
    if(opacity<.005)discard;
    c=base;
  }
  if(mode==40){
    float r=length(local.xy);
    c=mix(ink,rose,stripe(r-1.045,.015));
    c=mix(c,peach,stripe(r-.998,.009));
  }
  if(mode==6){
    // Two menisci catch the sky and the water on opposite sides of a drop.
    vec2 p=vec2(local.x,local.y);
    c=mix(mix(plum,rose,day),ink,s(-.51,.48,p.y)*.79);
    c=mix(c,peach,s(-.05,-.91,p.y));
    c=mix(c,gold,s(.72,.99,length(p))*.88);
    c+=cream*s(.27,.091,length(p-vec2(-.25,.475)));
    c+=peach*stripe(length(p)-.738,.063)*s(-.13,-.64,p.y);
  }
  if(mode==7){
    c=mix(c,ink,s(.04,.21,abs(local.z))*.51);
    if(local.x>.9){
      float rimWidth=.001+.0017*s(.0,.045,local.z);
      c=mix(c,peach,.88*s(rimWidth,.0,abs(local.y-.039))*s(.001,.012,local.z));
    }else if(local.x<.54){
      float f=sat((local.z-.069)/.159);
      float mid=.292+.225*f-.042*sin(pi*f);
      float width=.115*sqrt(f*(1.-f))*(1.19-.69*f)*(1.-.79*s(.66,1.,f));
      float edge=local.x-mid+width;
      c=mix(ink,plum,s(.63,.01,abs(edge)*6.));
      c=mix(c,peach,s(.005,.001,edge)*.92*s(.002,.014,width));
      vec2 bead=vec2((fract(18.*f)-.5)*.019,edge-.008);
      c+=gold*s(.004,.002,length(bead))*s(.006,.016,width);
    }
    c=mix(c,peach,s(.37,.95,rim));
  }
  if(mode==8 && abs(normal.y)<.4){
    vec2 cell=vec2(abs(normal.x)>.5?local.z:local.x,local.y)*vec2(1.75,5.);
    float lit=hash(floor(cell)+floor(world.z*.17));
    c+=violet*.14*local.y;
    if(lit>.57 && fract(cell.x)<.39 && fract(cell.y)<.185)c=mix(rose,gold,lit);
  }
  if(mode==9){
    float a=atan(local.y,local.x),r=length(local.xy);
    if(r>1.)discard;
    c=ink+plum*.12*s(.12,.95,r);
    for(int j=0;j<6;j++)c+=rose*.73*stripe(r-.861-.022*float(j),.0025);
    c=mix(c,gold,stripe(r-.991,.008));
    c+=rose*.26*stripe(r-.919,.015)*s(.84,.974,sin(a*14.));
  }
  if(mode==10){
    float z=world.z-((t-48.)*8.-3.35);
    float a=atan(local.y,local.x)/pi;
    float az=a*42.;
    vec2 edge=abs(fract(vec2(az,z*.77+.5*mod(floor(az),2.)))-.5);
    float lamp=pow(.5+.5*cos(z*1.5708),3.);
    c=mix(ink,plum,.13+.22*lamp+.102*hash(vec2(floor(az),floor(z*.77))));
    c=mix(c,ink,s(.458,.497,max(edge.x,edge.y)));
    c+=rose*.265*stripe(fract(az*.5+.5)-.5,.009);
  }
  if(mode==27){
    float a=atan(local.y,local.x)/pi;
    float stone=min(28.,floor(a*29.)),r=length(local.xy)/3.25;
    c=stone==14.?gold:mix(violet,rose,.17+.36*mod(stone,2.));
    c=mix(c,ink,s(.457,.49,abs(fract(a*29.)-.5)));
    c=mix(c,peach,stripe(r-1.049,.021));
    c=mix(c,rose,stripe(r-1.277,.008));
    c=mix(c,pink,stripe(r-1.363,.009));
    if(abs(normal.z)<.42)c*=.65;
  }
  if(mode==24){
    // Painted steel with pink horizon bounce and two long ceiling highlights.
    vec3 R=reflect(d,normal);
    float sky=s(-.22,.72,R.y),light=s(.86,.97,abs(R.z*.63+R.y*.77));
    c=base*(.43+.65*key)+violet*.21*sky;
    c+=rose*(.086+.34*rim)+peach*(.165*light+.39*stripe(R.y-.35,.047));
    c+=gold*.42*pow(max(0.,dot(R,normalize(vec3(-.48,.75,.45)))),38.);
  }
  if(mode==25){
    c=mix(ink,plum,key*.7)+rose*.095*n(local.xz*vec2(15.,2.));
    c*=1.-.47*s(.367,.12,abs(world.z+2.366));
  }
  if(mode==26){
    vec2 deck=world.xz-vec2(rolling.y,0.);
    vec2 groove=abs(fract(vec2(deck.x+deck.y,deck.x-deck.y)*6.)-.5);
    c=mix(ink,plum,.29+.23*key)+violet*.117*s(.06,.0,min(groove.x,groove.y));
    c+=rose*(.13+.12*n(deck*.58))*s(.8,-.99,deck.y);
    c*=1.-.59*s(.174,.02,abs(fract(deck.x/12.+.5)-.5));
  }
  if(mode==20){
    float r=length(local.xz),a=atan(-local.z,local.x)+rolling.x;
    // Print the fourteen alternating wedges on one wheel face. Keep
    // the narrow painted rims and hub sharp throughout the speed ramp.
    c=vec3(0.);
    for(int i=-2;i<=2;i++){
      float phase=a+float(i)*rolling.z/1040.;
      float sector=fract(14.*phase/tau+.5)-.5;
      vec3 paint=mix(violet,gold,step(0.,cos(phase*7.)));
      paint=mix(paint,ink,s(.363,.412,abs(sector)));
      paint=mix(paint,peach,.56*s(.024,.005,abs(sector+.19)));
      c+=paint*.2;
    }
    float wedge=fract(14.*a/tau+.5)-.5;
    c=mix(c,ink,s(.029,.019,length(vec2(r-.75,wedge*.335))));
    c=mix(c,rose,stripe(r-.64,.007));
    c=mix(c,gold,.48*stripe(r-.68-.05*bass,.003+.005*pluck));
    c=mix(c,plum,s(.787,.803,r));
    c=mix(c,ink,s(.819,.832,r));
    c=mix(c,violet,stripe(r-.90,.03));
    c=mix(c,pink,stripe(r-.957,.012));
    c=mix(c,gold,stripe(r-.984,.004)*s(.43,.37,abs(wedge)));
  }
  if(mode==48){
    float phase=atan(-local.z,local.x)+rolling.x;
    float r=length(local.xz),u=fract(7.*phase/tau+.5)-.5;
    c=mix(ink,peach,s(.087,.052,length(vec2(u*.67,r-.75))));
    c=mix(c,plum,s(.74,.32,r));
  }
  if(mode==41||mode==42){
    float k=.5+.5*local.y;
    c=mix(base,cream,k*k*.54);
    opacity=k*(mode==41?.51+.29*hiss:.245);
  }
  if(mode==45){
    c=base;
    opacity=(.091+.074*hiss)*(.8+.26*local.y);
  }
  if(mode==43){
    // Convex wet beads catch the warm rail below and the sky above.
    vec3 R=reflect(d,normal);
    c=mix(violet,pink,.29+.32*R.y);
    c=mix(c,cream,s(.62,.94,abs(R.y-.07)));
    c+=peach*.59*s(.016,.59,rim);
    c=mix(c,cream,s(.29,.08,length(local.xy-vec2(-.24,.27))));
  }
  if(mode==44){
    float x=world.x-rolling.y;
    float wave=fb(vec2(x*.83,world.y*34.));
    c=mix(ink,base,.33+.9*wave);
    c+=rose*.27*s(.44,.59,wave);
    c+=gold*.79*s(.67,.77,wave);
    c+=peach*.6*stripe(local.y-.69,.044);
  }
  if(mode==21){
    c=mix(gold,cream,s(.64,1.,rim));
    c=mix(c,rose,s(.17,.83,abs(local.z))*s(.84,.24,local.y));
  }
  if(mode==22){
    float h=(world.y+.28)*2.23;
    // Only the tunnel masonry travels past the viewer. The same
    // material also covers the stationary piers and lighthouse plinth.
    float z=world.z-(t>=44.&&t<68.?8.*t:0.);
    vec2 tile=vec2((abs(normal.x)>.58?z:world.x)*1.14+.5*mod(floor(h),2.),h);
    vec2 seam=abs(fract(tile)-.5);
    c=mix(ink,violet,.21+.31*hash(floor(tile)));
    c=mix(c,ink,s(.448,.497,max(seam.x,seam.y)));
  }
  if(mode==23){
    c=mix(base,ink,.31*s(-.8,.8,local.y));
    c=mix(c,ink,s(.869,.977,abs(local.x)));
    c+=rose*stripe(abs(local.x)-.715,.026);
  }
  if(mode==47)c=ventilator(local);
  if(mode==15){
    vec2 p=local.xy;
    float edge=max(abs(p.x),abs(p.y));
    float gleam=s(.44,.49,fract(p.x*.37-p.y*.25+.1*d.x));
    c=mix(plum,violet,gleam);
    c=mix(c,peach,stripe(edge-.824,.021));
    c=mix(c,ink,s(.849,.923,edge));
  }
  if(mode==16){
    // Light pools reflected on the glazed pavement and tactile pavers.
    vec2 q=world.xz*1.12;
    vec2 tile=abs(fract(q)-.5);
    float pool=s(.38,.49,.5+.5*sin(q.x*3.4+.16*q.y));
    c=mix(ink,plum,.32+.52*pool)+rose*.18*n(q*vec2(2.,42.));
    c+=rose*.13*s(-.35,-3.,world.z);
    // Narrow highlights stay in the tile joints as the train passes.
    vec2 film=world.xz*vec2(.79,8.);
    float wet=n(film+vec2(.0,.025*sin(t*2.2+world.x)));
    float shine=s(.6,.81,wet)*s(.039,.004,abs(fract(film.y)-.5));
    c+=mix(rose,peach,pool)*shine*(.31+.27*pool);
    c=mix(c,ink,s(.48,.497,max(tile.x,tile.y)));
  }
  if(mode==17){
    vec2 cell=fract(world.xz*10.)-.5;
    c=mix(gold,rose,s(.21,.15,length(cell)));
  }
  if(mode==18){
    // A gasket between a bevelled metal lip and the painted recess.
    c=mix(ink,violet,.19*key+.64*s(.09,.029,local.z));
    c+=rose*.61*stripe(local.z-.081,.0012);
    c+=gold*.37*stripe(local.z-.059,.001)*key;
    c+=pink*.11*pow(1.-abs(normal.z),4.);
  }
  if(mode==28){
    vec2 stitch=vec2(abs(local.x),local.y);
    float thread=s(.14,.21,fract(local.y*34.));
    c=mix(ink,plum,.09+.4*key);
    c+=rose*.58*stripe(stitch.x-.74,.035)*thread;
    c+=peach*.38*s(.73,.99,stitch.x);
  }
  if(mode==29){
    // Moulded resin picks up a soft strip from the overhead fluorescent
    // tube and a narrow reflection of the window along its underside.
    vec3 R=reflect(d,normal);
    c=mix(ink*.56,plum,.15+.39*key);
    c+=pink*(.56*s(.93,.99,R.y)+.36*s(.83,.97,abs(R.z)));
    c+=rose*(.23+.42*day)*s(-.13,-.91,normal.y);
    c=mix(c,ink,s(.68,.95,rim));
    c+=gold*.35*stripe(R.y+.42,.041);
  }
  if(mode==30){
    vec2 floorPos=t<8.||t>=104.?world.xz:world.zx;
    float pane=abs(fract(floorPos.x/2.4+.5)-.5);
    float beam=s(.47,.32,pane)*s(.83,.23,abs(floorPos.y));
    float grain=n(floorPos*vec2(14.,91.));
    c=mix(ink,plum,beam*.74+.16*grain);
    c+=rose*.16*exp(-18.*abs(abs(floorPos.y)-.596));
    c+=pink*.16*s(.026,.0,abs(abs(floorPos.y)-.642));
    c+=violet*.24*s(.04,.0,pane);
    c*=1.-.48*s(.62,.86,abs(floorPos.y));
  }
  if(mode==31){
    c=base*(.51+.28*key)+plum*.11;
    if(abs(local.y)>.97){
      float slit=abs(fract(local.x*22.)-.5);
      c=mix(c,ink,s(.3,.39,slit)*s(.91,.7,abs(local.z)));
      c+=rose*.19*s(.93,1.,abs(local.z));
    }
    c+=violet*.25*s(.94,.99,abs(local.x));
  }
  if(mode==32){
    vec2 fabric=vec2(local.x,local.y+local.z);
    float weave=sin(fabric.x*94.)*sin(fabric.y*65.);
    float piping=stripe(abs(local.y)-.53,.026)*s(.74,.9,abs(local.z));
    float shade=(1.-.48*s(.69,1.,abs(local.x)))*(.6+.4*key);
    c=base*shade+rose*(.07+.035*weave+.42*piping)+violet*.12*rim;
    c+=pink*.27*s(.96,1.,normal.y);
  }
  if(mode==35){
    // Grazing reflections on safety glass. The room behind remains visible
    // and the reflections move with the eye instead of sticking to the pane.
    vec3 R=reflect(d,normal);
    float strip=s(.038,.002,abs(R.y-.49-.09*R.x));
    float streak=s(.082,.01,abs(local.x+.19*local.y+.38-.6*R.x));
    float edge=s(.84,1.,max(abs(local.x),abs(local.y)));
    c=mix(violet,pink,.28+.31*strip+.22*streak);
    opacity=.034+.16*rim+.11*strip+.045*streak+.12*edge;
  }
  if(mode==36){
    float bevel=s(.9,1.,max(abs(local.x),abs(local.y)));
    float glint=s(.84,.998,reflect(d,normal).y);
    c=base*(.72+.39*key+.081*local.y);
    c+=rose*(.059*bevel+.087*rim)+peach*.18*glint;
    c*=1.-.36*s(-.5,-1.22,world.y);
  }
  if(mode==37){
    vec2 p=vec2(local.x,-local.z);
    float r=length(p);
    float q=mod(230.*pi/180.-atan(p.y,p.x)+tau,tau)*180./(280.*pi);
    float arc=s(1.006,.998,q);
    float major=s(.047,.012,abs(fract(10.*q+.5)-.5));
    float minor=s(.089,.016,abs(fract(50.*q+.5)-.5));
    float tick=max(major*s(.63,.67,r),minor*s(.77,.79,r));
    c=mix(ink,plum,.61*r);
    c=mix(c,mix(cream,rose,s(.78,.8,q)),arc*(tick+stripe(r-.896,.013))*s(.95,.914,r));
    c+=rose*.32*stripe(r-.575,.008)*arc;
    c+=gold*.68*stripe(r-.493,.02)*major*arc;
    c+=peach*.32*stripe(p.y+.55,.024)*s(.32,.29,abs(p.x));
  }
  if(mode==38){
    float y=local.y;
    float angle=atan(local.z,local.x)/tau;
    float band=step(.5,fract(y*2.5+.03));
    c=mix(peach,rose,band)*(.61+.492*key);
    vec2 course=vec2(angle*29.+.5*floor(y*31.),y*31.);
    vec2 joint=abs(fract(course)-.5);
    c*=.87+.13*s(.51,.424,max(joint.x,joint.y));
    float u=abs(fract(angle*5.+.5)-.5);
    float v=abs(fract((y-.31)*2.5+.5)-.5);
    float pane=max(u*1.084,v*.752);
    c=mix(c,ink,s(.167,.151,pane));
    c=mix(c,mix(cream,plum,day),s(.105,.086,pane));
  }
  if(mode==13&&abs(normal.y)>.5){
    vec2 p=world.xz;
    float row=floor(p.y*3.3);
    vec2 board=vec2(p.x/2.92+.5*mod(row,2.),p.y*3.3);
    vec2 uv=fract(board),edge=min(uv,1.-uv);
    float grain=n(vec2(2.1*p.x,77.*p.y)+n(p*5.6)*.7);
    float groove=min(edge.x*9.6,edge.y);
    float plank=hash(floor(board));
    c=mix(ink,violet,.20+.29*plank+.14*grain);
    c+=rose*.14*s(.069,.014,uv.y);
    c=mix(ink,c,s(.002,.037,groove));
    float fixing=length((edge-vec2(.033,.195))*vec2(9.6,1.));
    c=mix(c,ink,s(.075,.043,fixing));
    c+=pink*.43*s(.042,.02,fixing);
    // Warm pools below the pier lights and contact shade under benches.
    vec2 q=vec2(abs(p.x),p.y);
    float r=length(q-vec2(5.93,3.21));
    r=min(r,length(q-vec2(1.64,11.412)));
    r=min(r,length(q-vec2(1.64,21.042)));
    c+=peach*.37*exp(-.578*r*r);
    c*=1.-.63*s(1.51,1.08,abs(q.x-3.554))*s(.72,.29,abs(q.y-5.52));
    c+=rose*(.15+.172*day)*exp(-.56*abs(p.x));
  }
  if(mode==14){
    float shade=s(.52,1.,local.y);
    c=mix(base,plum,.38*key)+violet*(.18*shade+.28*day);
    if(t>=44.&&t<68.){
      vec2 p=vec2(world.x+.41*(world.z-8.*t),world.y);
      float rock=fb(p*vec2(.61,.216)+.4*fb(p));
      c=mix(c,ink,.49*s(.42,.51,rock)+.21*s(.57,.62,rock));
      c+=violet*.1*shade*s(.54,.6,rock);
    }
  }
#endif
  // Mode zero is shared by background objects and the whale's eye.
  if(mode==0){
    c*=.91+.1*key+.08*local.y;
    c+=rose*.064*s(.8,1.,max(abs(local.x),abs(local.y)));
  }
  if(inside&&mode!=1&&mode!=4&&mode!=6&&mode!=35){
    // Light enters each window as the train crosses a portal. The rear
    // carriage reaches daylight after the cab, not at the same instant.
    bool crosswise=t<8.||t>=104.;
    vec2 aisle=crosswise?world.zx:world.xz;
    float depth=(t-48.)*8.-3.35-world.z;
    float bore=(t>=44.&&t<68.)?s(-2.,3.,depth)*s(130.,125.,depth):0.;
    float lamp=abs(fract((depth-1.428)*.25+.5)-.5)*4.;
    float pool=exp(-1.83*lamp*lamp);
    float window=s(.8,-.65,world.y)*s(1.31,.48,abs(aisle.x));
    float incidence=s(.0,.88,dot(normal,sunshine));
    float shade=1.-.23*s(.64,1.29,abs(aisle.x))*s(-.25,-1.1,world.y);
    float x=world.x+(world.z+1.16)*sunshine.x;
    float y=world.y+(world.z+1.16)*sunshine.y;
    float front=s(1.18,.96,abs(x))*s(5.,1.7,world.z)*s(.87,.67,abs(y));
    float shaft=crosswise?s(1.06,.79,abs(mod(x+1.2,2.4)-1.2)):front;
    c*=shade*(.98-.27*bore);
    c+=pink*(.041+.105*day)*window*(1.-bore);
    c+=peach*(.078+.22*day)*incidence*shaft*(1.-bore);
    c+=rose*bore*pool*(.078+.127*abs(aisle.x))*s(.99,-.42,world.y);
  }
  vec3 haze=mix(rose,peach,day);
  // Keep the night sky on the whale's back legible against the sunrise.
  bool openSea=(t>=68.&&t<80.)||(t>=96.&&t<104.&&(mode==3||mode==7));
  float mist=s(13.,openSea?535.:169.,length(delta));
  if(t>=44.&&t<68.&&world.z<(t-48.)*8.-3.35&&world.z>(t-64.)*8.-3.35)haze=mix(ink,plum,.42);
  float veil=mode==2?.36:mode==14?.26:mode==8?.163:.49;
  c=mix(c,haze,mist*veil);
  if(mode==46){
    float air=s(690.,2220.,length(delta));
    vec3 pigment=mix(mix(ink,violet,day),mix(violet,rose,day),.16+.78*air);
    c=mix(pigment,haze,.14+.31*air+.067*s(.39,.01,local.y));
  }
  if(mode==34){
    c=ink;
    opacity=1.-s(55.,64.,t);
  }
  pixel=vec4(c,opacity);
}`;

const skyVertex=`
uniform mat4 unproject;
out vec3 ray;
void main(){
  vec2 corner=vec2(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.);
  gl_Position=vec4(corner,1.,1.);
  ray=(unproject*vec4(corner,1.,1.)).xyz;
}`;
export async function lights(gl,signal,post){
  const material=name=>[vertex,"#define "+name+"\n"+common+fragment];
  const programs=await linkPrograms(gl,{
    stage:material("STAGE"),sea:material("SEA"),carriage:material("CARRIAGE"),whale:material("WHALE"),
    sky:[skyVertex,common+`
    in vec3 ray;
    out vec4 pixel;
    void main(){pixel=vec4(firmament(normalize(ray)),1.);}`],
    ...post,
  },signal);
  const {sky}=programs;
  const bind=id=>{
    const u=name=>gl.getUniformLocation(id,name);
    const clock=u("clock"),day=u("day"),sun=u("sunshine"),radius=u("sunRadius");
    const camera=u("eye"),matrix=u(id===sky?"unproject":"clip");
    const water=u("clipWater"),resolution=u("resolution"),rolling=u("rolling");
    gl.useProgram(id);
    const capture=u("capture"),phase=u("whalePhase"),bank=u("bank");
    if(id!==sky){
      gl.uniform1i(u("mirror"),1);
      gl.uniform1i(u("catchlight"),2);
    }
    return (scene,view,pos,w,h,reflected,rear)=>{
      gl.useProgram(id);
      if(camera){
        gl.uniform1i(capture,rear?1:0);
        gl.uniform1f(phase,scene.whalePhase);
        gl.uniform2f(bank,scene.bank,scene.sea);
        gl.uniform1f(water,reflected?scene.sea:-1000);
        if(scene.rolling)gl.uniform3fv(rolling,scene.rolling);
        gl.uniform2f(resolution,w,h);
      }
      gl.uniform4fv(clock,scene.clock);
      gl.uniform1f(day,scene.day);
      gl.uniform1f(radius,scene.radius);
      gl.uniform3fv(sun,scene.sun);
      if(camera)gl.uniform3fv(camera,pos);
      gl.uniformMatrix4fv(matrix,false,view.toFloat32Array());
    };
  };
  return {
    stage:bind(programs.stage),sea:bind(programs.sea),carriage:bind(programs.carriage),
    whale:bind(programs.whale),sky:bind(sky),scale:programs.scale,print:programs.print,
    dispose(){for(const id of Object.values(programs))gl.deleteProgram(id);},
  };
}
