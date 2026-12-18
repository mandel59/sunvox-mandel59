import assert from "node:assert/strict";
import test from "node:test";
import {coachSize,spineWave,whaleAspect,whaleEye,whaleSection} from "../generated/recipes/video/tidewire/tide-model.mjs";
import {wheelMotion,wheels,wheelTrack,sprayPoint} from "../generated/recipes/video/tidewire/tide-wheels.mjs";
import {chapters,exposure,transitionAt,transitions} from "../generated/recipes/video/tidewire/journey.mjs";
import {bridge,dawnMasts,pier,truss} from "../generated/recipes/video/tidewire/tide-bridge.mjs";
import {breach,breachView,bridgeCurve,chaseView,fixedCoast,passageProfile,portrait,pursuit,stationClock,viaduct,windowMotion} from "../generated/recipes/video/tidewire/tide-route.mjs";

test("both carriage views follow the original leftward pan and five-second pole spacing",()=>{
  const project=(x,z)=>960+960*x/z;
  for(const t of [0,1,2,3.5,4,5,5.5,7.5]){
    const m=windowMotion(t);
    const pole=project(m.poleX+m.offset,m.poleDepth);
    const next=project(m.poleX+m.spacing+m.offset,m.poleDepth);
    const tower=project(m.towerX+m.offset,m.towerDepth);
    assert.ok(Math.abs(pole-(1110-308*t))<1e-6);
    assert.ok(Math.abs(next-(1110-308*(t-5)))<1e-6);
    assert.ok(Math.abs(tower-(1362-45*t))<1e-6);
    if(t<4)assert.deepEqual(windowMotion(104+t),m);
  }
  for(const t of [8,53,103.99,108])assert.equal(windowMotion(t),null);
});

test("the station clock reads 05:10 and ticks once per second of film",()=>{
  const degrees=radians=>radians*180/Math.PI;
  for(let t=8;t<16;t++){
    const hands=stationClock(t);
    assert.deepEqual(stationClock(t+59/60),hands);
    assert.equal(Math.round(degrees(hands.second)),(16+t-8)*6);
    assert.ok(Math.abs(degrees(hands.minute)-61.6-(t-8)*.1)<1e-6);
    assert.ok(Math.abs(degrees(hands.hour)-150-degrees(hands.minute)/12)<1e-6);
  }
});

test("the station, night bridge and portrait keep the coast and light fixed",()=>{
  for(const [start,end] of [[8,16],[16,24],[96,104]]){
    const view=fixedCoast(start);
    assert.ok(view);
    if(start<24)assert.ok(Number.isFinite(view.towerX));
    for(let frame=start*60;frame<end*60;frame++)assert.deepEqual(fixedCoast(frame/60),view);
  }
  for(const t of [0,7.9,24,44,67.99,68,79.99,80,88,104])assert.equal(fixedCoast(t),null);
});

test("wheel rotation and the passing deck share one accelerating, slip-free motion",()=>{
  const start=wheelMotion(32),end=wheelMotion(40);
  assert.equal(start.speed,8);
  assert.equal(end.speed,15);
  assert.ok(end.axle<start.axle-2);
  let last=start;
  for(let i=1;i<=480;i++){
    const now=wheelMotion(32+i/60);
    const step=now.angle-last.angle;
    assert.ok(now.speed>=last.speed&&now.axle<last.axle);
    assert.ok(step>0&&step<Math.PI/7,"gold sectors must not appear to reverse at 60 fps");
    const ground=now.travel-last.travel;
    assert.ok(Math.abs(ground-(now.axle-last.axle-.772*step))<1e-9);
    last=now;
  }
});

test("the wheel insert keeps two paired axles under each end of the same five coaches",()=>{
  const shapes={carriage:{},drum:{}};
  const noop=()=>{};
  for(const t of [32,34.6,36.5,39.98]){
    const cars=[],axles=[];
    wheels({shapes,box:noop,streak:noop,place(shape,x,y,z,r){
      if(shape===shapes.carriage)cars.push({x,z,half:r});
      if(shape===shapes.drum&&z>-3&&r===-wheelTrack.rail)axles.push(x);
    }},[t,.5,.25,.1]);
    assert.equal(cars.length,5);
    assert.equal(axles.length,20);
    for(const {x,z,half} of cars){
      assert.equal(z,wheelTrack.center);
      const local=axles.filter(a=>Math.abs(a-x)<half).map(a=>a-x);
      assert.equal(local.length,4);
      for(const i of [0,2]){
        const middle=Math.abs(local[i]+local[i+1])*.5;
        assert.ok(Math.abs(middle/half-coachSize.bogie/coachSize.halfLength)<1e-8);
        assert.ok(local[i+1]-local[i]>-2*wheelTrack.rail);
      }
      assert.ok(Math.max(...local.map(Math.abs))-wheelTrack.rail<half);
    }
    assert.ok(axles.some(x=>Math.abs(x-wheelMotion(t).axle)<1e-8));
  }
});

test("wheel spray leaves the rail, falls under gravity and survives arbitrary seeks",()=>{
  const jet={lift:2,speed:.4,outward:1};
  const [x,y,z]=sprayPoint(jet,.15,10);
  assert.ok(x<0&&z>0&&y>0);
  assert.ok(sprayPoint(jet,.45,10)[1]<0);
  function traces(t,hiss){
    const drops=[];
    const noop=()=>{};
    wheels({place:noop,bar:noop,box:noop,shapes:{},streak(a,b,width,color,mode){
      if(mode===41)drops.push([a,b,width]);
    }},[t,.6,.4,hiss]);
    return drops;
  }
  const first=traces(35.4,.2),later=traces(39,1);
  assert.ok(first.length>300&&later.length>300);
  for(const [a,b,width] of first.concat(later)){
    assert.ok(a.concat(b,width).every(Number.isFinite)&&width>0);
    assert.ok(b[2]<-1.6&&b[1]>=-.772);
  }
  const breadth=drops=>drops.reduce((sum,[,,w])=>sum+w,0);
  assert.ok(breadth(traces(35.4,.8))>breadth(first));
  assert.deepEqual(traces(35.4,.2),first);
});

test("the semicircular tunnel clears the track across 32 four-metre bays",()=>{
  const p=passageProfile(48);
  assert.equal(p.radius,3.25);
  assert.equal(p.rail,-2.12);
  assert.equal(p.spring-p.rail,p.radius);
  assert.equal(p.entrance,-3.35);
  assert.equal(passageProfile(64).entrance-p.entrance,32*4);
  assert.equal(passageProfile(47).entrance,p.entrance-8);
});

test("the morning supports clear the footway and no pier crosses the rails",()=>{
  const span=[];
  const scene={
    shapes:{},
    box(x,y,z,w,h){span.push([Math.abs(x)-w/2,y-h/2,y+h/2]);},
    bar(a,b,w){
      const edge=a[0]*b[0]<=0?0:Math.min(Math.abs(a[0]),Math.abs(b[0]));
      span.push([edge-w/2,Math.min(a[1],b[1])-w/2,Math.max(a[1],b[1])+w/2]);
    },
    place(shape,x,y,z,w,h){span.push([Math.abs(x)-w,y-h,y+h]);}
  };
  for(const style of [truss,viaduct]){
    pier(scene,0,0,-6.24,style);
    assert.ok(span.every(([,low,high])=>low<=high&&high< -1),"the concrete crosshead stays under the slab");
    span.length=0;
  }
  dawnMasts(scene,0,0,1);
  for(const [edge,low,high] of span){
    if(high<=0)continue;
    if(low>=viaduct.wire-.04&&high<=viaduct.carrier+.03)continue;
    assert.ok(edge>2.48,"only suspension hardware may cross the track");
  }
});

test("night portals repeat every 12 m, morning masts and pier caps every 24 m",()=>{
  for(const style of [truss,viaduct]){
    const lamps=[],caps=[],shapes={spark:{}};
    bridge({
      shapes,bar(){},
      box(x,y,z,w,h){if(x===0&&h===.46)caps.push(z);},
      place(shape,x,y,z){if(shape===shapes.spark&&x>0)lamps.push(z);}
    },style,{origin:3.5,bottom:-6.24,from:0,to:48,bass:1,close:true});
    assert.deepEqual(caps,[3.5,27.5]);
    assert.deepEqual(lamps,style===truss?[3.5,15.5,27.5,39.5]:[3.5,27.5]);
  }
});

test("the night moon and morning sun follow Crossing::center(63) through either turn",()=>{
  for(const [start,size,phase] of [[24,204,.25],[88,338,3]]){
    for(let i=0;i<480;i++){
      const {lightX,curve}=bridgeCurve(start+i/60);
      const bend=size*Math.sin(.89*i/60+phase);
      const x=(bend*(1+.45*Math.sin(63*.045))+44*Math.sin(63*.08))*63/93;
      assert.ok(Math.abs(lightX*960-x)<1e-6);
      assert.ok(curve*bend>=0);
    }
  }
  assert.equal(bridgeCurve(40).lightX,bridgeCurve(24).lightX);
  assert.ok(Math.abs(bridgeCurve(43.99).curve)<.001);
});

test("the chase matches the drawing near the train and converges on one distant bearing",()=>{
  const focal=960/Math.tan(chaseView.fov*Math.PI/360);
  for(let i=0;i<480;i++){
    const u=i/60,theta=.034*24*u+.18;
    const {bend}=pursuit(80+u);
    // Horizontal component of Crossing::project before the 2D camera roll.
    const drawing=d=>-10.2*(Math.sin(theta+.034*d)-Math.sin(theta)-.034*d*Math.cos(theta))*1020/Math.abs(d);
    const projected=d=>focal*bend(-d)/Math.abs(d);
    for(const sign of [-1,1]){
      for(const d of [12,24,48,60])assert.ok(Math.abs(projected(sign*d)-drawing(sign*d))<1e-6);
      const horizon=drawing(sign*119);
      // From 240 m out, stay within one pixel of the 2D vanishing point.
      for(const d of [240,480,960,1320]){
        assert.ok(Math.abs(projected(sign*d)-horizon)<1);
      }
    }
  }
});

test("the chase preserves the drawn end distance and bank through both turns",()=>{
  assert.ok(Math.abs(960/Math.tan(chaseView.fov*Math.PI/360)-1020)<1e-6);
  for(let i=0;i<480;i++){
    const u=i/60,{first,bank}=pursuit(80+u);
    const a=Math.max(0,1-u/4.6);
    const distance=9.64+2.24*a*a*(3-2*a)+1.68*u+.75*Math.sin(.93*u)-1.73;
    const overhang=coachSize.halfLength-coachSize.bogie;
    assert.ok(Math.abs(-first-overhang-distance)<1e-6);
    assert.ok(Math.abs(bank-.105*Math.sin(.034*24*u+.18))<1e-6);
  }
});

test("the chase clears the span wires and both bogies follow the curved line",()=>{
  assert.ok(viaduct.top>7.3&&viaduct.carrier>viaduct.wire);
  for(let i=0;i<8*60;i++){
    const {bend,eye,first,ahead}=pursuit(80+i/60);
    assert.ok(eye-viaduct.carrier>.68);
    assert.ok(Math.abs(bend(0))<1e-6);
    let a=first;
    for(let j=0;j<5;j++){
      const b=ahead(a,7.54);
      assert.ok(Math.abs(Math.hypot(b-a,bend(a)-bend(b))-7.54)<.001);
      a=ahead(b,4.74);
    }
  }
});

test("the whale surfaces beyond the viaduct and crosses the rising sun",()=>{
  // Sample the moving dorsal contour at the same stations as the skin.
  function aboveWater(t){
    const {sea,center,length,phase,pitch}=breach(t);
    const a=pitch*Math.PI/180;
    let high=-Infinity;
    for(let i=0;i<=100;i++){
      const x=i/100,{axis,radius}=whaleSection(x);
      const y=axis+radius+spineWave(x,phase,false);
      high=Math.max(high,center[1]+length*(x*Math.sin(a)+y*Math.cos(a))-sea);
    }
    return high;
  }
  assert.ok(aboveWater(69.1)<0);
  assert.ok(aboveWater(69.5)>0);
  assert.ok(breach(70).center[1]<breach(70).sea);
  for(let frame=68*60;frame<80*60;frame++){
    const {center,length,trackY,trackZ,sea}=breach(frame/60);
    // Even the forward pectoral tip is beyond the far row of masts.
    assert.ok(center[2]+.228*length<trackZ-viaduct.half);
    assert.ok(trackY-sea>4.73);
  }
  const {center:[x,y,z],length,trackZ,light,radius}=breach(74.6);
  assert.ok(trackZ<-40&&-z>100);
  assert.ok(Math.hypot((x+length*whaleEye.x)/-z-light[0],y/-z-light[1])<radius);
});

test("the rising sun and the whale meet as in the 1920 by 1080 poster",()=>{
  const f=960/Math.tan(breachView.fov*Math.PI/360),h=540*(1+breachView.shift);
  const sun=t=>{
    const {light,radius}=breach(t);
    return [960+f*light[0]/-light[2],h-f*light[1]/-light[2],f*radius];
  };
  // scenes.h animates the disc even while the camera is at rest.
  assert.deepEqual(sun(68).map(Math.round),[964,529,337]);
  assert.deepEqual(sun(79).map(Math.round),[425,352,380]);
  const [cx,cy,r]=sun(75.3);
  assert.ok(Math.hypot(cx-606.3,cy-354.5)<.25&&Math.abs(r-380)<.1);

  const {center,length,height,roll,pitch,yaw,phase}=breach(75.3);
  function turn(x,y,degrees){
    const a=degrees*Math.PI/180;
    return [x*Math.cos(a)-y*Math.sin(a),x*Math.sin(a)+y*Math.cos(a)];
  }
  function project(x,y,z){
    y=(y+spineWave(x,phase,false))*height;
    [y,z]=turn(y,z,roll);
    [x,y]=turn(x,y,pitch);
    [z,x]=turn(z,x,yaw);
    const k=f/(-center[2]-length*z);
    return [960+k*(center[0]+length*x),h-k*(center[1]+length*y)];
  }
  const [ex,ey]=project(whaleEye.x,whaleEye.y,whaleEye.z);
  assert.ok(Math.hypot(ex-472,ey-337)<8);
  // The rounded cheek projects just past the left rim of the disc.
  const {axis,radius}=whaleSection(.01);
  const [tip]=project(.01,axis,whaleAspect*radius);
  assert.ok(cx-r-tip>5&&cx-r-tip<22);
});

test("the tapered head keeps the iris seated just above its surface",()=>{
  const {x,y,z}=whaleEye,{axis,radius}=whaleSection(x);
  const skin=whaleAspect*Math.sqrt(radius**2-(y-axis)**2);
  assert.ok(z>skin&&z-skin<whaleEye.radius*.3);
  // At the eye the body is about 29 percent of the rostrum-to-tail span.
  assert.ok(2*radius>.28&&2*radius<.30);
  const snout=whaleSection(.06).radius/radius;
  assert.ok(snout>.68&&snout<.76);
  assert.ok(whaleSection(.75).radius<radius*.32);
  assert.equal(whaleSection(0).radius,0);
  assert.equal(whaleSection(1).radius,0);
});

test("the portrait approaches the same small eye as the leap without filling the headset",()=>{
  assert.equal(whaleEye.radius,9/1000);
  assert.equal(whaleEye.x,.229);
  assert.ok(portrait(96.3).yaw>10);
  assert.equal(portrait(99).yaw,0);
  // Project the iris onto the 1920-wide preview, at a 90 degree field of view.
  const radius=t=>{
    const {length,center}=portrait(t);
    return 960*length*whaleEye.radius/-center[2];
  };
  assert.ok(radius(96.8)>19&&radius(96.8)<25);
  assert.ok(radius(98)>94&&radius(98)<116);
  assert.ok(radius(100)>310&&radius(100)<344);
  assert.ok(radius(104)<390);
});

test("the corneal crossing arrives from the left and clears before the window",()=>{
  assert.ok(portrait(99).head+5.98<-13);
  assert.ok(portrait(100).head>0);
  assert.ok(portrait(103).head-4*12.28-5.98>13);
  for(let i=0;i<=480;i++)assert.ok(portrait(96+i/60).center[2]<-3.2);
});

test("default immersive cuts fade to black, then fade in without exposing the old wipes",()=>{
  assert.deepEqual(chapters.map(([t])=>t),[0,8,16,24,32,40,44,68,80,88,96,104,108]);
  for(const [at] of chapters.slice(1)){
    for(let k=-14;k<=14;k++)assert.equal(exposure(at+k/60),0);
    for(const side of [-1,1]){
      let previous=0;
      for(let k=0;k<=60;k++){
        const gain=exposure(at+side*k/60);
        assert.ok(gain>=previous&&gain<=1);
        previous=gain;
      }
      assert.equal(previous,1);
      assert.ok(Math.abs(exposure(at+side*.55)-.5)<1e-6);
    }
  }
});
test("all twelve joins use the selected transition without interrupting the tunnel",()=>{
  for(const mode of Object.keys(transitions)){
    for(const t of [0,.5,115.5,116])assert.equal(transitionAt(t,mode).gain,exposure(t));
    for(let i=45*60;i<=67*60;i++){
      assert.deepEqual(transitionAt(i/60,mode),{gain:1,style:0,phase:0});
    }
    for(const [at] of chapters.slice(1)){
      const style={fade:0,cut:0,iris:1,wipe:2}[mode];
      assert.deepEqual(transitionAt(at,mode),{gain:mode==="fade"?0:1,style,phase:0});
      for(const sign of [-1,1]){
        assert.deepEqual(transitionAt(at+sign,mode),{gain:1,style:0,phase:0});
        if(style)assert.ok(Math.abs(transitionAt(at+sign*.4,mode).phase-sign*.5)<1e-6);
      }
      assert.deepEqual(transitionAt(at,"unknown"),transitionAt(at));
    }
  }
});

test("the portal shot stays continuous and loop endpoints are black",()=>{
  assert.equal(exposure(0),0);
  assert.equal(exposure(116),0);
  for(let i=45*60;i<=67*60;i++)assert.equal(exposure(i/60),1);
});
