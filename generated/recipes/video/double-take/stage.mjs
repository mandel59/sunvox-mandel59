const mul=(a,t)=>a.map(v=>v*t);
const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
// Map poster coordinates into the theater. At z=0, the four corners coincide
// with the frame. Positive depth points out of the frame towards the viewer.
export const stageFocal=3200;
export function stageToWorld(p){
  return [...mul(p.right,p.width/1080),0,...mul(p.up,p.height/1920),0,
    ...mul(p.forward,-p.distance/stageFocal),0,...p.center,1];
}
// Eye position in stage coordinates, divided by its local z distance.
export function stageCamera(p,eyePosition){
  if(!p||!eyePosition)return [0,0,1/stageFocal];
  const offset=eyePosition.map((v,i)=>v-p.center[i]);
  const depth=-dot(offset,p.forward);
  const inv=1/(stageFocal*Math.max(.001,depth/p.distance));
  const unit=1080/p.width;
  return [dot(offset,p.right)*unit*inv,dot(offset,p.up)*unit*inv,inv];
}
