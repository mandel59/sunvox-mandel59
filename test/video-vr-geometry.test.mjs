import test from "node:test";
import assert from "node:assert/strict";
import {defaults,preset,screen,dot,referenceSeat,aim,hit,panelPose,adjust,setSize,measurements,nudge,add} from "../video/vr/geometry.mjs";
import {stageCamera,stageToWorld,stageFocal} from "../generated/recipes/video/double-take/stage.mjs";

const zero=[0,0,0];
test("3D uses an off-axis pair around a fixed screen plane, including rotated ceiling views",()=>{
  const seat=[.2,1.5,-.4];
  for(const pitch of [0,45,90])for(const roll of [0,30,90])for(const key of ["standard","cinema","frontRow"]){
    const settings={...defaults,pitch,roll,yaw:25};
    setSize(settings,key);
    const p=screen(settings,true,seat);
    const m=stageToWorld(p);
    function world(x,y,z){
      return [0,1,2].map(i=>m[i]*x+m[4+i]*y+m[8+i]*z+m[12+i]);
    }
    near(world(540,960,0),add(add(p.center,p.right,p.width/2),p.up,p.height/2));
    near(world(0,0,stageFocal),seat);
    assert.ok(dot(add(world(0,0,200),p.center,-1),p.forward)<0);
    const lens=x=>stageCamera(p,add(seat,p.right,x));
    near(lens(0),stageCamera());
    const l=lens(-.032),r=lens(.032);
    near(l,[-r[0],0,r[2]]);
    const project=(eye,z)=>(90-z*eye[0])/(1-z*eye[2]);
    assert.equal(project(l,0),project(r,0));
    assert.ok(project(l,140)>project(r,140));
    assert.ok(project(l,-300)<project(r,-300));
    assert.ok(project(lens(.1),140)<project(r,140));
  }
});
const identity=[1,0,0,0,0,1,0,0,0,0,1,0,...zero,1];
// Roll-free pose tilted straight up. +Z is the top edge of the ceiling screen.
const overhead=[1,0,0,0,0,0,1,0,0,-1,0,0,0,1.6,0,1];
function near(actual,expected){
  assert.equal(actual.length,expected.length);
  actual.forEach((v,i)=>assert.ok(Math.abs(v-expected[i])<.00001,actual+" vs "+expected));
}
test("standard starts at eye level with an 88-inch TV at 2.5 m",()=>{
  const tv=screen(defaults,false,[0,1.2,0]);
  near(tv.center,[0,1.2,-2.5]);
  assert.ok(Math.abs(Math.hypot(tv.width,tv.height)/.0254-88)<.01);
  assert.deepEqual(measurements(defaults),{dimensions:"1.95 × 1.10 m",angle:"約88型　水平 約43°"});
  assert.deepEqual(measurements(defaults,true),{dimensions:"0.72 × 1.27 m",angle:"約58型　垂直 約29°"});
});
test("ceiling is face down with an upright image for someone lying on their back",()=>{
  const s={...defaults};
  near(screen(s).center,[0,0,-s.distance]);
  preset(s,"ceiling");
  const p=screen(s,false,referenceSeat(overhead));
  near(p.center,[0,1.6+s.distance,0]);near(p.up,[0,0,1]);near(p.right,[1,0,0]);
  s.height=.4;
  near(screen(s).center,[0,s.distance,.4]);
  s.distance=4;
  near(screen(s).center,[0,4,.4]);
  assert.equal(p.width,screen(s).width);
});
test("front uses local -Z, not the first headset turn or lean",()=>{
  for(const deg of [-60,-30,0,30,60]){
    const a=deg*Math.PI/180,c=Math.cos(a),v=Math.sin(a);
    const m=[c,0,-v,0,0,1,0,0,v,0,c,0,-.2,1.6,.15,1];
    const p=screen(defaults,false,referenceSeat(m));
    near(p.center,[0,1.6,-defaults.distance]);
    near(p.right,[1,0,0]);
    const s={...defaults};
    const custom=screen(s,false,aim(s,m));
    near([s.yaw],[-deg]);
    near(custom.center,[-.2-s.distance*v,1.6,.15-s.distance*c]);
    preset(s,"front");
    near(screen(s,false,referenceSeat(m)).center,p.center);
  }
});
test("aim works at the zenith and preserves scale and distance",()=>{
  const s={...defaults,yaw:150,roll:90,height:.8,scale:125,distance:2.7};
  const p=screen(s,true,aim(s,overhead));
  near(p.center,[0,4.3,0]);near(p.up,[0,0,1]);
  assert.equal(s.scale,125);
  near([p.width/p.height],[9/16]);
  const tilted=[0,0,1,0,-1,0,0,0,0,-1,0,0,0,0,0,1];
  const q=screen(s,true,aim(s,tilted));
  near(q.right,[0,0,1]);near(q.up,[-1,0,0]);
});
test("aim follows the chosen elevation between stick steps, including near the ceiling",()=>{
  for(const elevation of [23.7,86.2]){
    const angle=elevation*Math.PI/180,c=Math.cos(angle),v=Math.sin(angle);
    const m=[1,0,0,0,0,c,v,0,0,-v,c,0,0,0,0,1];
    const s={...defaults};
    const p=screen(s,false,aim(s,m));
    assert.equal(s.pitch,elevation);
    near(p.center,[0,s.distance*v,-s.distance*c]);
  }
});
test("orientation remains orthonormal and height is independent of roll",()=>{
  for(const pitch of [-45,0,45,90])for(const yaw of [-180,0,80])for(const roll of [90,30,-170]){
    const s={...defaults,pitch,yaw,roll,height:.45};
    const {forward:f,up:u,right:r,center}=screen(s);
    near([dot(f,u),dot(f,r),dot(r,u)],zero);
    near([dot(f,f),dot(r,r),dot(u,u)],[1,1,1]);
    near(center,screen({...s,roll:0}).center);
  }
});
test("controller ray hits front and ceiling menus, rejects behind and outside",()=>{
  for(const pose of [identity,overhead]){
    const panel=panelPose(pose);
    const point=hit(panel,pose);
    near([point.x,point.y],[.5,.5-.095/.72]);
    const away=pose.slice();
    for(const i of [8,9,10])away[i]*=-1;
    assert.equal(hit(panel,away),null);
    const off=pose.slice();off[12]+=2;
    assert.equal(hit(panel,off),null);
    assert.ok(hit(panel,off,true).x>1);
    assert.equal(hit(panel,away,true),null);
  }
});
test("slider and thumbstick values snap to the same bounds",()=>{
  const s={...defaults};
  adjust(s,"height",.333);adjust(s,"distance",.1);adjust(s,"pitch",180);
  near([s.height,s.distance,s.pitch],[.35,1.5,90]);
});
test("cinema and front row preserve the ceiling, custom orientation and aspect ratio",()=>{
  const s={...defaults,pitch:90,yaw:35,roll:12,height:.35};
  const before=screen(s);
  setSize(s,"cinema");
  const cinema=screen(s);
  near(cinema.right,before.right);
  near(cinema.up,before.up);
  near([cinema.width,cinema.height],[before.width*10,before.height*10]);
  assert.deepEqual(measurements(s),{dimensions:"19.5 × 11.0 m",angle:"水平 約95°"});
  assert.deepEqual(measurements(s,true),{dimensions:"7.2 × 12.7 m",angle:"垂直 約71°"});
  setSize(s,"frontRow");
  near([s.height,screen(s).center[1],screen(s).width],[.35,6,cinema.width]);
  assert.equal(measurements(s).angle,"水平 約117°");
  setSize(s,"standard");
  assert.deepEqual(screen(s),before);
});
test("the remote changes step size in both directions and clamps at the limits",()=>{
  for(const [key,min,edge,small,large,max] of [
    ["scale",60,150,5,25,2000],
    ["scale",60,500,25,50,2000],
    ["distance",1.5,6,.1,.5,30],
  ]){
    const s={...defaults,[key]:edge-small};
    for(const [sign,expected] of [[1,edge],[1,edge+large],[-1,edge],[-1,edge-small]]){
      nudge(s,key,sign);
      near([s[key]],[expected]);
    }
    for(let i=0;i<110;i++)nudge(s,key,1);
    assert.equal(s[key],max);
    for(let i=0;i<110;i++)nudge(s,key,-1);
    assert.equal(s[key],min);
  }
});
test("remote size adjustments stop at 500% from fine PC settings",()=>{
  for(const [scale,direction] of [[490,1],[525,-1]]){
    const s={...defaults,scale};
    nudge(s,"scale",direction);
    assert.equal(s.scale,500);
  }
});
