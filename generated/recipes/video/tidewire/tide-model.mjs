// Shared material palette and placement helpers for the scenery and train.
const {sin}=Math;
export const interiorTag=64,railTag=128;
export const sides=[-1,1];
// All exterior views place the two bogie centres from the same car plan.
export const coachSize={pitch:12.28,halfLength:5.98,bogie:3.77};
export const ink=0x1a0c32,night=0x2d164a,plum=0x521962,violet=0x7a2787,iris=0xaa4f99,
  rose=0xee659e,pink=0xff99c9,peach=0xffbcae,gold=0xffe793,cream=0xfff4ca;
export const fract=x=>x-Math.floor(x);
export const noise=i=>fract(sin(i*21.793+7.45)*30069.213);
export const loop=(v,length)=>fract(v/length+.5)*length-length/2;
export const smooth=v=>{const u=Math.min(1,Math.max(0,v));return u*u*(3-2*u);};

// Same two travelling waves as Voyager::spine, with Y pointing up.
// The eye sockets and light trails must follow the GPU deformation.
export function spineWave(x,phase,close){
  const u=Math.min(1,x);
  return (close?.067:.092)*u*u*sin(phase-5*u)+(close?0:.041*u*sin(phase-3*u));
}

// Loft Voyager's back and throat independently, following the roof and
// keel in cetacean.h. Round just the tip, ending the blend before the eye.
export const whaleAspect=.69;
export function whaleSection(x){
  const snout=1-smooth(x/.18);
  const r=.232*(1-x)**1.42*(2.7*x)**(.44-.035*snout)+.013*smooth((x-.72)/.26);
  // Carry the head's depth through the shoulders. The narrower lateral
  // aspect keeps the near cheek and socket at the same distance in stereo.
  const shoulder=1-smooth((x-.36)/.29);
  const back=(.72+.135*shoulder+.022*snout)*r+.019*sin(Math.PI*x);
  const throat=(.93+.215*shoulder)*r+.019*sin(2*Math.PI*x);
  const taper=Math.min(1,(1-x)/.063);
  return {axis:.039*x+(back-throat)*.5*taper,radius:(back+throat)*.5*taper};
}

// The iris follows the ellipse at station 229 on the 1000-unit body.
const x=.229,section=whaleSection(x),drop=.05*section.radius;
export const whaleEye={
  x,y:section.axis-drop,
  z:whaleAspect*Math.sqrt(section.radius**2-drop**2)+.0024,radius:9/1000
};

export const at=(x,y,z,azimuth=0)=>new DOMMatrix().translateSelf(x,y,z).rotateSelf(0,azimuth,0);

export function lighting({box,place,shapes}){
  const lamp=(x,y,z,w,h,d,c=gold)=>box(x,y,z,w,h,d,c,1);
  const ball=(x,y,z,r,c)=>place(shapes.globe,x,y,z,r,r,r,c,1);
  const star=(x,y,z,r,c=cream)=>place(shapes.spark,x,y,z,r*.76,r,.142*r,c,1);
  return {lamp,ball,star};
}
