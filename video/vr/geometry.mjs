export const defaults = {pitch:0, yaw:0, roll:0, distance:2.5, height:0, scale:100};
export const ranges = {
  pitch: ["仰角", -45, 90, 5, "°"],
  yaw: ["左右", -180, 180, 5, "°"],
  roll: ["回転", -180, 180, 5, "°"],
  distance: ["距離", 1.5, 30, .1, "m"],
  height: ["上下位置", -1, 1, .05, "m"],
  scale: ["大きさ", 60, 2000, 5, "%"],
};
export const presets = {front:["正面",0], lounge:["斜め上",45], ceiling:["天井",90]};
// Size and seating choices are independent of orientation, including overhead placement.
export const sizes = {
  standard:{name:"標準",scale:defaults.scale,distance:defaults.distance},
  cinema:{name:"映画館",scale:1000,distance:9},
  frontRow:{name:"前列",scale:1000,distance:6},
};
export function setSize(s,key){
  const {scale,distance}=sizes[key];
  Object.assign(s,{scale,distance});
}
const rad = Math.PI/180;
// Half the original 66° / 46° screens at 3 m gives an 88-inch landscape TV
// at 100% while keeping the cinema and maximum dimensions unchanged.
const tvWidth=3*Math.tan(33*rad), portraitHeight=3*Math.tan(23*rad);
export const dot = (a,b) => a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
export const add = (a,b,t=1) => a.map((v,i)=>v+b[i]*t);
export const mul = (a,t) => a.map(v=>v*t);
export function adjust(settings,key,value) {
  const [,lo,hi,step]=ranges[key];
  settings[key]=Number(Math.max(lo,Math.min(hi,Math.round(value/step)*step)).toFixed(2));
}
// Each pair gives a threshold and the remote's step above it. At the threshold
// use the step in the direction of travel. The PC slider always uses ranges.
const remoteSteps={scale:[[150,25],[500,50]],distance:[[6,.5]]};
export function nudge(s,key,direction){
  const value=s[key];
  let [,lo,hi,step]=ranges[key];
  for(const [edge,nextStep] of remoteSteps[key]??[]){
    if(value<edge || (value===edge && direction<0)){
      hi=edge;
      break;
    }
    lo=edge;
    step=nextStep;
  }
  // Land on the boundary even when starting from a finer PC slider value.
  adjust(s,key,Math.max(lo,Math.min(hi,value+direction*step)));
}
export function label(s,k) {
  if(k==="height") return Math.round(s.height*100)+" cm";
  return (k==="distance"?s[k].toFixed(1)+" ":s[k])+ranges[k][4];
}
export function preset(s,key) {
  Object.assign(s,{pitch:presets[key][1],yaw:0,roll:0,height:0});
}

// The runtime defines the horizontal origin and forward (-Z). The first tracked
// pose may still include a turn or lean from before a headset recenter.
export function referenceSeat(m) {
  return [0,m[13],0];
}
export function basis(yaw,pitch,roll) {
  const x=Math.sin(yaw), z=Math.cos(yaw), y=Math.sin(pitch), h=Math.cos(pitch);
  const forward=[x*h,y,-z*h], side=[z,0,x], top=[-x*y,h,z*y];
  const c=Math.cos(roll), s=Math.sin(roll);
  return {forward,right:add(mul(side,c),top,-s),up:add(mul(top,c),side,s)};
}
export function aim(s,m) {
  // The moving preview must not jump between the 5° controller steps.
  const horizontal=Math.hypot(m[8],m[10]);
  // At the zenith use the headset's right axis to keep the image upright.
  const heading=horizontal>.001?Math.atan2(-m[8],m[10]):Math.atan2(m[2],m[0]);
  const pitch=Math.atan2(-m[9],horizontal);
  const {right,up}=basis(heading,pitch,0);
  const hand=[m[0],m[1],m[2]];
  s.yaw=Number((heading/rad).toFixed(1));
  s.pitch=Number(Math.max(ranges.pitch[1],pitch/rad).toFixed(1));
  s.roll=Number((Math.atan2(-dot(hand,up),dot(hand,right))/rad).toFixed(1));
  s.height=0;
  return [m[12],m[13],m[14]];
}
export function screen(s,portrait=false,seat=[0,0,0]) {
  const axes=basis(s.yaw*rad,s.pitch*rad,s.roll*rad);
  // Slide along the screen's unrolled vertical, which runs towards the head on the ceiling.
  const vertical=basis(s.yaw*rad,s.pitch*rad,0).up;
  const center=add(add(seat,axes.forward,s.distance),vertical,s.height);
  const height=(portrait ? portraitHeight : tvWidth*9/16)*s.scale/100;
  return {...axes,center,width:height*(portrait?9/16:16/9),height,distance:s.distance};
}
export function measurements(s,portrait=false){
  const {width,height}=screen(s,portrait);
  const span=portrait?height:width;
  const degrees=Math.round(2*Math.atan(span/(2*s.distance))/rad);
  const inches=Math.round(Math.hypot(width,height)/.0254);
  const tv=inches<=150, digits=tv?2:1;
  return {dimensions:width.toFixed(digits)+" × "+height.toFixed(digits)+" m",
    angle:(tv?"約"+inches+"型　":"")+(portrait?"垂直":"水平")+" 約"+degrees+"°"};
}
export function panelPose(m,drop=.095) {
  const right=[m[0],m[1],m[2]], up=[m[4],m[5],m[6]], forward=[-m[8],-m[9],-m[10]];
  const center=add(add([m[12],m[13],m[14]],forward,1.12),up,-drop);
  return {right,up,forward,center,width:1.08,height:.72};
}
export function hit(panel,m,captured=false) {
  const ray=[-m[8],-m[9],-m[10]], pos=[m[12],m[13],m[14]];
  const denom=dot(ray,panel.forward);
  if (denom<=.001) return null;
  const t=dot(add(panel.center,pos,-1),panel.forward)/denom;
  if(t<=0) return null;
  const local=add(add(pos,ray,t),panel.center,-1);
  const x=.5+dot(local,panel.right)/panel.width;
  const y=.5-dot(local,panel.up)/panel.height;
  // Once captured, the slider can follow the ray beyond the panel edges.
  return captured || (x>=0&&x<=1&&y>=0&&y<=1) ? {x,y} : null;
}
