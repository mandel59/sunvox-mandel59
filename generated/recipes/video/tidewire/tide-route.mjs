// TIDEWIRE, metres relative to the seated viewer. Y points up, -Z is forward.
// No camera animation is applied to the head. Scenery passes the cab instead.
// Instance material IDs in tide-light.mjs (surface.a):
//  0 paint, 1 lamp, 2 sea, 3 whale skin, 4 letters, 5 eye, 6 rain, 7 fins,
//  8 buildings, 9 record, 10 tunnel, 11 coach, 12 leading cab, 13 planks,
// 14 islands, 15 end windows, 16 tiles, 17 paving, 18 seals, 19 motion lines,
// 20 wheel, 21 suspended drop, 22 masonry, 23 trim, 24 steel, 25 sleeper, 26 walkway,
// 27 arch, 28 leather, 29 grip, 30 floor, 31 vents, 32 upholstery,
// 33 trailing cab, 34 portal shadow, 35 cab glass, 36 enamel, 37 dial, 38 lighthouse, 39 flukes,
// 40 engraved iris rim, 41 spray, 42 running light, 43 beads, 44 wet rail,
// 45 rain, 46 distant ridges, 47 roof vents, 48 painted hubs.
import {at,sides,coachSize,whaleEye,spineWave,fract,noise,loop,smooth,lighting,ink,night,plum,violet,iris,rose,pink,peach,gold,cream} from "./tide-model.mjs";
import {interior} from "./tide-interior.mjs";
import {wheels,wheelTrack} from "./tide-wheels.mjs";
import {bridge,trackBed,truss,viaduct} from "./tide-bridge.mjs";
export {viaduct} from "./tide-bridge.mjs";

const {PI,cos,sin,hypot}=Math;
const tau=PI*2;

// Match scenes.h and coast.h at the centre seat. In the 1920-wide original
// the tower travels left at 45 px/s and the poles at 308 px/s. Convert
// these to one rigid translation and two depths for the 90° desktop view.
const focal=960,towerDepth=49;
const speed=45*towerDepth/focal,poleDepth=speed*focal/308;
export function windowMotion(t){
  if((t>=8&&t<104)||t>=108)return null;
  const elapsed=t>=104?t-104:t;
  return {
    offset:-speed*elapsed,
    towerX:(1362-focal)*towerDepth/focal,towerDepth,
    poleX:(1540-430-focal)*poleDepth/focal,poleDepth,
    spacing:1540*poleDepth/focal,
    sunX:(1395-10*elapsed-focal)/focal
  };
}

// The station shot opens at 05:10:16. Count clockwise from twelve,
// with the second hand stepping on the same frames as the 2D clock.
export function stationClock(t){
  const second=16+Math.floor(t-8);
  const minute=10+second/60;
  const hour=5+minute/60;
  return {hour:hour*tau/12,minute:minute*tau/60,second:second*tau/60};
}

export function passageProfile(t){
  const radius=3.25,rail=-2.12,entrance=(t-48)*8-3.35;
  return {radius,rail,spring:rail+radius,entrance};
}

// Crossing::center(63) places the disc over the bend in the 2D artwork.
// Use its horizontal projection without rolling or pitching the headset.
export function bridgeCurve(t){
  const u=t%8,run=t>=88;
  const turn=sin(.89*u+(run?3:.25))*(t>=40&&t<44?smooth((4-u)/2):1);
  const bend=(run?338:204)*turn;
  const x=(bend*(1+.45*sin(63*.045))+44*sin(63*.08))*63/93;
  return {curve:(run?7.8:5.2)*turn,lightX:x/focal};
}

// Restore Crossing::project's 1020 px focal length on the desktop.
// Leave track depth in metres so the same coach fits all five positions.
export const chaseView={fov:2*Math.atan(focal/1020)*180/PI,shift:-.37};
export function pursuit(t){
  const u=t-80,theta=.034*24*u+.18;
  const s=sin(theta),c=cos(theta);
  const track=z=>-10.2*(sin(theta-.034*z)-s+.034*z*c);
  function bend(z){
    const d=Math.abs(z);
    if(d<=60)return track(z);
    // Crossing::point converges on the 119 m bearing. Ease the sampled
    // depth toward it while the physical deck continues to the shore.
    // The join has unit slope and zero second derivative at 60 m.
    const range=119-60;
    const sample=60+range*Math.tanh((d-60)/range);
    return track(Math.sign(z)*sample)*d/sample;
  }
  const eye=5.76+1.54*smooth(u/8);
  // Follow the end face, not the first bogie. On this coach the rear
  // overhang is 5.98 - 3.77 m instead of the drawing's 1.73 m.
  const tail=9.64+2.24*smooth(1-u/4.6)+1.68*u+.75*sin(.93*u)-1.73;
  const first=-tail-(coachSize.halfLength-coachSize.bogie);
  // Match the wheelbase of the shared 3D coach. Measure the chord of
  // the curve, since equal steps in depth pull couplers apart on bends.
  function ahead(z,distance){
    let lo=z-distance,hi=z;
    for(let i=0;i<16;i++){
      const mid=(lo+hi)/2;
      if(hypot(z-mid,bend(z)-bend(mid))>distance)lo=mid;
      else hi=mid;
    }
    return (lo+hi)*.5;
  }
  return {bend,eye,first,ahead,bank:.105*s};
}

// Stage the breach beyond the viaduct. Use the same animal for the
// portrait, with the sea and the train as independent depth cues.
const whaleLength=144;
export const breachView={fov:81,shift:.4};
const breachFocal=focal/Math.tan(breachView.fov*PI/360);
const breachHorizon=540*(1+breachView.shift);
export function breach(t){
  const a=t-64;
  // Follow Voyager's rostrum in cetacean.h. The rising arc starts below
  // the actual water plane so its reflection meets the emerging back.
  const lift=498*smooth((a-2)/14)+197*sin(.47*a-2.76)+102*smooth((a-6)/3);
  // Match the 75.30 s poster's projected length by moving the animal
  // offshore. Both eyes still see the full depth of its body and fins.
  const size=1.24+.17*sin(.33*a);
  const depth=whaleLength*breachFocal/(1008*size);
  // Reframe the 1920-wide drawing at the preview's 81 degree field of view.
  // Both paths use the same original pixels. The tip of the rounded
  // cheek projects slightly left of the central spine from this seat.
  const x=(2144-focal-171*a+12)/breachFocal;
  const light=[(200-49*a)/breachFocal,(breachHorizon-568+216*smooth((a-1)/11))/breachFocal,-1];
  const radius=(306+74*smooth(a/9))/breachFocal;
  // Submerge the shoulders until 69.3 s, then ease into the drawn arc.
  const crest=smooth((a-5.5)/4);
  const y=(breachHorizon-867+lift-5*crest)/breachFocal-.132*(1-smooth((a-5.38)/2.5));
  const phase=1.91*a;
  return {
    // Lower the eye relative to the unchanged coaches, leaving open water
    // between the first glimpse of the back and the parapet.
    sea:-11.25,trackY:-5.85,trackZ:-43,head:-43.6+17.2*(t-72),
    length:whaleLength,center:[x*depth,y*depth,-depth],light,radius,
    // Present the flank to the seated viewer as the animal crests.
    phase:phase+PI,flap:sin(phase-1.25),roll:19*crest,height:1-.11*crest,
    yaw:7.2+.7*(11.3-a),pitch:(-.2+.283*smooth((a-8)/6)+.049*smooth((a-8)/3))*180/PI
  };
}

// Mirror the crossing on the curved cornea. A 5-car set takes a
// little under four seconds to pass the pupil, from left to right.
export function portrait(t){
  const u=t-96,arrive=smooth((u-.28)/2.96),leave=smooth((u-6.45)/1.55);
  // Reproduce catchlight.h's exponential push by moving the entire
  // whale. The headset keeps its projection and room to lean. Frame
  // the iris a little smaller than the original near the end of the shot.
  const length=whaleLength;
  const radius=16.8*Math.exp(3.077*arrive)+36*smooth((u-2.1)/4.1)+45*leave;
  const depth=length*whaleEye.radius*focal/(radius*(1.09-.24*arrive));
  const focusX=(-181-82*sin(u*.9))*(1-arrive)-10*arrive;
  const focusY=(95-58*cos(u*1.19))*(1-arrive)+39*arrive;
  // Turn the brow toward the viewer to recover the side profile lost to
  // perspective. Pivot about the eye, facing it squarely for the reflection.
  const turn=1-smooth((u-.7)/1.6);
  const phase=.98*u+.7;
  return {
    length,
    yaw:11.5*turn,pitch:(.056-.034*sin(u))*turn*180/PI,
    phase:phase+PI+.48,flap:sin(phase-1.25),
    head:-20.1+23.4*(u-3),
    center:[focusX*depth/focal+1.006*leave,focusY*depth/focal+.042*leave,-depth]
  };
}

// The 2D edit pans across a wider drawing. In the fixed VR shots use a
// single world placement throughout, on both sides of the viewing point.
export function fixedCoast(t){
  if(t>=8&&t<16)return {towerX:-10.2,light:[.425,.192,-1],radius:.151};
  if(t>=16&&t<24)return {towerX:21.9,light:[-.326,.365,-1],radius:.221};
  if(t>=96&&t<104)return {light:[.82,.362,-1],radius:.261};
  return null;
}

export function buildRoute(scene,clock){
  const [t,bass,bell,hiss]=clock;
  const {box,bar,group,place,label,shapes}=scene;
  const {ring,globe,drum,jewel,bolt}=shapes;
  const {lamp,ball,star}=lighting(scene);
  const cabin=windowMotion(t),station=t>=8&&t<16;
  const flight=t>=68&&t<80?breach(t):null,passage=t>=44&&t<68,roll=t>=40&&t<44;
  const eyeShot=t>=96&&t<104;
  const whale=eyeShot?portrait(t):flight;
  const chase=t>=80&&t<88?pursuit(t):null;
  const rise=chase?chase.eye-1.76:0;
  // Keep the waterline at a constant depth below the bridge when the
  // camera climbs above the train. The pier stems must stay above water.
  // In the portrait leave room beneath the entire far flipper.
  const sea=eyeShot?-54:station?-12:flight?flight.sea:cabin?-10.7:-8-rise;
  const day=eyeShot?.27:smooth((t-53)/8);
  const fixed=fixedCoast(t);
  const crossingView=t>=24&&t<32||roll||t>=88&&t<96?bridgeCurve(t):null;
  const seaLight=smooth((t-64)/4);
  const dawnX=(200-49*(t-64))/focal;
  let light,radius;
  // The sun crosses the sky during the breach. The observer stays still.
  if(cabin){
    light=[cabin.sunX,.159-.0125*cos(.6*(t%8)),-1];radius=.194;
  }else if(flight||fixed){
    ({light,radius}=flight??fixed);
  }else if(passage){
    const a=smooth((t-61)/5);
    const x=-.60+.674*smooth((t-48)/6)+.097*a;
    const y=.204-.084*smooth((t-48)/6)+.045*a;
    const r=.152+.074*smooth((t-48)/6);
    const open=.304+.067*smooth((t-64)/9);
    light=[x+(dawnX-x)*seaLight,y+(.205-y)*seaLight,-1];
    radius=r+(open-r)*seaLight;
  }else if(chase){
    light=[chase.bend(-63)/63,.132,-1];radius=.25;
  }else{
    light=[crossingView?.lightX??-.082,.122,-1];radius=.202;
  }
  const sun=light.map(q=>q/hypot(...light));

  function tower(x,z,h){
    const roof=sea+h;
    box(x,sea+.148,z,4.17,.516,1.57,night);
    for(const s of sides)box(x+s*1.72,sea+.48,z,.737,.416,1.09,plum);
    for(const s of sides){
      bar([x+s*1.72,sea,z],[x+s*.31,roof,z],.104,night);
      bar([x+s*.31,roof,z],[x,roof+3,z],.075,night);
    }
    for(let j=0;j<7;j++){
      const y=sea+h*j/7,w=1.72-j*.201;
      for(const s of sides)bar([x+s*w,y,z],[x-s*(w-.2),y+h/7,z],.066,night);
      box(x,y,z,w*2.33,.106,.32,ink);
    }
    box(x,roof+1.4,z,3,.126,.44,night);
    box(x,roof+3.25,z,.08,1.16,.08,ink);
    ball(x,roof+3.9,z,.093,pink);
  }
  function lighthouse(x,y,z){
    // The gallery surrounds a tapered masonry shaft. A warm lantern and
    // dark uprights read from the back of the pier and from a passing cab.
    place(shapes.beacon,x,y,z,1.05,6.79,1.05,peach,38);
    for(const [h,r,d] of [[.098,1.46,.169],[.353,1.32,.109],[6.544,1,.083],[6.772,1.331,.121]])
      place(drum,x,y+h,z,r,d,r,night,24);
    for(const h of [6.963,7.583])place(shapes.ring,x,y+h,z,1.235,1.235,.223,plum,24,[90,0,0]);
    place(drum,x,y+7.51,z,.649,.722,.649,gold,1);
    for(let j=0;j<12;j++){
      const a=tau*j/12;
      place(bolt,x+1.233*cos(a),y+7.219,z+1.233*sin(a),.029,.375,.029,night);
      place(bolt,x+.683*cos(a),y+7.56,z+.683*sin(a),.041,.729,.041,ink);
    }
    place(drum,x,y+8.248,z,.955,.137,.955,ink,24);
    place(globe,x,y+8.369,z,.826,.439,.826,plum,24);
    place(bolt,x,y+8.949,z,.037,.42,.037,night);
    ball(x,y+9.344,z,.092,cream);
    star(x,y+9.344,z,.224,gold);
    box(x,y+.992,z-1.107,.778,1.731,.343,night,24);
    box(x,y+1.161,z-1.296,.421,.552,.047,peach,1);
    box(x,y+1.945,z-1.232,1.066,.114,.947,plum,24);
  }

  function flock(){
    // Keep a continuous flight path through each shot. A wrapped X
    // coordinate makes a gull blink across the sky when seen from the side.
    const u=t%8-4;
    const count=flight?3:9;
    for(let i=0;i<count;i++){
      const wingbeat=.5+.5*sin(t*(4.6+.52*noise(i))+.82*i);
      let bird;
      const pale=flight&&i===1;
      if(flight){
        // The three samples of coast.h's flock pass behind the fins,
        // moving to the right while the whale moves to the left.
        const [dx,level,phase,span]=[[0,429,0,26],[50,502,5.22,19],[-147,480,4.16,15]][i];
        const depth=245+i*21,unit=depth/breachFocal;
        const x=-120+2290*.064*(t-67.1)+dx;
        const y=level+21*sin(1.75*t+phase);
        const size=span*unit;
        bird=at((x-focal)*unit,(breachHorizon-y)*unit,-depth,-32).scaleSelf(size,size,size);
      }else{
        const x=(i-(count-1)*.5)*3.93-u*4.72;
        const y=2.86+4.1*noise(i+8)+.42*sin(.96*u+i);
        const z=-32-13*noise(i)+1.75*u;
        bird=at(x,y,z,-31+9*sin(.45*u+i)).rotateSelf(0,0,8*cos(.93*u+.632*i));
      }
      group(bird,()=>{
        place(globe,0,0,0,.063,.073,.276,pale?cream:plum);
        place(globe,0,.038,-.217,.062,.063,.083,peach);
        place(bolt,0,.029,-.317,.022,.064,.024,gold,0,[90,0,0]);
        for(const s of sides){
          place(shapes.gullWing,0,0,0,s,1,1,pale?cream:night,0,[0,0,s*(47*wingbeat-17)]);
          bar([0,0,.163],[s*.106,.039,.389],.044,plum,0,.081);
        }
      });
    }
  }

  function rain(){
    // Slanting rain in the open air. Leave the platform canopy, the
    // carriage and the space immediately around the viewer dry.
    for(let i=0;i<840;i++){
      const seed=51+i*7;
      const z=(i%2?1:-1)*((station?5.34:cabin?2.54:1.56)+14*noise(seed));
      const speed=6.4+5.72*noise(seed+1);
      const f=fract(noise(seed+2)+t*speed/14);
      const y=8-14*f;
      const x=loop(43*noise(seed+3)+.31*y,43);
      if(!cabin&&!station&&x*x+z*z<9)continue;
      const len=.13+.43*noise(seed+4);
      const w=(.009+.021*noise(seed+5))*(station?1:.76);
      scene.streak([x+.31*len,y+len,z],[x,y,z],w,i%4?pink:peach,45);
    }
  }

  // The houses and quay are a single distant shore. Keep the near
  // telegraph poles and towers independent of this perspective scale.
  function town(s){
    for(let i=0;i<108;i++){
      const x=loop(i*1.76,190),z=s*(59+noise(i+s)*13);
      const h=2.68+noise(i+3*s)*5.62+(station||t<24&&!cabin?1.41:0);
      box(x,h/2,z,1.14+noise(i)*1.54,h,2.51,i%3?night:plum,8);
      if(i%3===1){
        box(x,h+.39,z,.79,.79,.82,plum);
        box(x,h+1.31,z,.047,1.08,.077,ink);
        ball(x,h+1.88,z,.057,i%2?cream:rose);
      }
    }
    box(0,.22,s*65,194,.5,18,night);
    box(0,.27,s*55.9,194,.68,.49,ink);
    box(0,.624,s*55.9,194,.036,.505,iris);
    for(let j=-20;j<=20;j++)box(4.8*j,.32,s*55.62,.412,.86,.371,plum);
  }

  function coast(){
    place(shapes.sea,0,sea-.1,0,2600,.1,2600,ink,2);
    // Distant relief is broad in silhouette but its foot stays within
    // two degrees of the horizon, even when the camera rises.
    // The skyline in openSea is a thin strip below the whale's fins.
    const relief=flight?.36:t>=80&&t<96?.7:1;
    place(shapes.ridge,0,sea,0,910,49*relief,910,plum,46);
    place(shapes.ridge,0,sea,0,1390,114*relief,1390,iris,46,[0,39,0]);
    place(shapes.ridge,0,sea,0,2090,210*relief,2090,rose,46,[0,104,0]);
    // A distant trio crosses behind the whale, as in openSea.
    if(flight||t>=80&&t<96)flock();
    // Open water throughout the winding chase and the following cab ride.
    // Keep the distant ridges fixed even when looking back along the line.
    if(t>=80&&t<96)return;
    for(const s of sides){
      if(day&&!cabin&&s<0)continue;
      group(at(0,sea,0).scaleSelf(6,4.85,6),()=>town(s));
      if(cabin)tower(cabin.towerX,s*cabin.towerDepth,15);
      else if(fixed?.towerX!==undefined)tower(fixed.towerX,s*towerDepth,15);
      else if(t>=24&&t<32)tower(-30.2,s*towerDepth,15);
    }
    if(t<24)rain();
    if(t>=16&&t<24||flight){
      lighthouse(6.813,-1.68,32.65);
    }else{
      // A nearby headland shares the train's travel. Distant ridges stay
      // on the horizon. Never place a lighthouse in the tunnel cutting.
      const x=eyeShot?-45:21;
      let z=35;
      if(t>=24&&t<32)z=24*(t-27.2);
      if(passage)z=22+8*(t-44);
      const base=Math.max(-5.65,sea+3.415);
      place(shapes.hill,x-2.8,sea,z,12,base-sea+.19,8,plum,14);
      place(shapes.hill,x+3,sea,z+1,8,base-sea-.631,7,night,14);
      place(drum,x,base-.751,z,2.67,.786,2.67,night,24);
      lighthouse(x,base,z);
    }
  }

  // One rounded shell carries the complete print, including the end
  // elevation. Only the silhouette and running gear need separate solids.
  function car(x,y,z,end=0){
    if(end<=0)box(x+coachSize.pitch/2,y+1.89,z,.56,2.35,1.94,night);
    place(shapes.carriage,x,y+1.95,z,coachSize.halfLength,1.525,1.316,ink,end<0?33:end>0?12:11);
    box(x,y+.39,z,11.97,.235,2.34,ink);
    for(const s of sides){
      // A pair of low vents leaves the centre clear for the collector.
      box(x+3.045*s,y+3.555,z,2.1,.17,1.71,plum,47);
      const axle=x+coachSize.bogie*s;
      box(axle,y+.35,z,2.1,.56,2,night);
      for(const u of [-.64,.64])place(drum,axle+u,y+.31,z,.32,1.08,.32,ink,0,[90,0,0]);
    }
    if(end)box(x+coachSize.halfLength*end,y+.301,z,.128,.24,1.13,ink);
  }

  function collector(x,y,z,contact){
    const knee=[x-1.28,y+4.195,z];
    for(const s of sides){
      box(x,y+3.527,z+s*.38,.963,.106,.103,plum);
      bar([x,y+3.55,z+s*.38],knee,.069,ink);
      bar(knee,[x,contact,z+s*.17],.055,ink);
      bar([x,contact,z+s*.75],[x,contact-.115,z+s*.92],.046,ink);
    }
    box(x,contact,z,.103,.076,1.51,ink);
    lamp(x,contact+.033,z,.066,.022,1.28,gold);
  }

  function crossing(){
    const y=eyeShot?-2.02:station?-2.24:flight?flight.trackY:3.35;
    const z=eyeShot?-23:station?-7.25:flight?flight.trackZ:-33;
    const head=whale?whale.head:station?9.8-24*(1-smooth((t-8)/7)):-32+11.4*(t-16);
    // Compress only the night truss. At dawn the viewer sees the same
    // coach dimensions as on the platform, farther out across the water.
    const depth=station||eyeShot||flight?1:.62;
    const angle=station?0:flight?-1.5:eyeShot?6:4;
    group(at(0,0,z,angle).scaleSelf(1,1,depth).translateSelf(0,0,-z),()=>{
      const style=flight||eyeShot?viaduct:truss;
      if(station){
        box(0,y-.42,z,236,.66,3.7,ink);
        for(const s of sides){
          box(0,y-.072,z+s*.75,236,.14,.13,pink);
          const v=z+s*1.86;
          lamp(0,y-.73,v,236,.066,.055,rose);
          box(0,y+.418,v,236,.048,.065,ink);
          for(let i=-42;i<=42;i++)box(i*2.7,y+.148,v,.04,.617,.053,ink);
        }
        for(let i=-7;i<=7;i++){
          const x=(i+.41)*15.3;
          box(x,(sea+y)/2,z,.84,y-sea,3.08,ink);
          box(x,y-1.045,z,1.37,.87,3.32,plum);
          box(x,sea+.29,z,1.65,.62,3.52,plum);
        }
      }else{
        group(at(0,y,z,90),()=>bridge(scene,style,{
          origin:(flight?-.30:-.41)*style.span,bottom:sea-y,bass,from:flight?-180:-120
        }));
      }
      // Land both ends of the viaduct inside a headland. This is especially
      // visible in the periphery beside the whale's tail and rostrum.
      for(const s of sides){
        const shore=flight&&s<0?-161:s*101;
        place(shapes.hill,shore+s*17,sea-.1,z,24,y-sea+10,16,plum,14);
        place(shapes.hill,shore+s*6,sea-.2,z+6,17,y-sea+2.3,11,night,14);
        box(shore,(sea+y)/2,z,4,y-sea+1,4.46,night,22);
      }
      for(let i=0;i<5;i++){
        const x=head-coachSize.pitch*i;
        car(x,y,z,i===0?1:i===4?-1:0);
        if(!station&&i%2===0)collector(x+.44,y,z,y+style.wire);
      }
      if(station){
        // The lower contact wire stays level. Droppers connect it to
        // the curved carrier, just as in stationWire in rail.h.
        const spacing=7.25*791/focal;
        const contact=2.46;
        for(let j=-11;j<=11;j++){
          const u=j*spacing+3.6;
          box(u,.451,z-1.98,.091,5.86,.107,ink);
          box(u,contact+.5,z-.91,.092,.086,2.751,night);
          bar([u,contact+.5,z-1.161],[u,contact,z],.045,ink);
          if(j===11)continue;
          const point=f=>[u+spacing*f,contact+.5-1.18*f*(1-f),z];
          for(let k=0;k<6;k++){
            bar(point(k/6),point((k+1)/6),.025,night);
            if(k)bar(point(k/6),[u+spacing*k/6,contact,z],.014,ink);
          }
          bar([u,contact,z],[u+spacing,contact,z],.029,ink);
        }
        const x=head-3;
        for(const s of sides){
          bar([x,1.3,z],[x+s*.76,1.88,z],.065,ink);
          bar([x+s*.76,1.88,z],[x,2.47,z],.065,ink);
        }
        box(x,2.46,z,.91,.048,.2,ink);
      }
    });
    if(!station&&!eyeShot)lookout();
  }

  function lookout(){
    // The spectator stands at the seaward end of a timber footbridge.
    // Stop the rear parapet at the path, which leads to the headland.
    const deck=-1.68;
    box(0,deck-.218,3.46,13,.416,9.63,night);
    box(0,deck-.047,3.46,13,.094,9.63,plum,13);
    function railing(ax,az,bx,bz,n){
      const p=(k,h)=>[ax+(bx-ax)*k/n,deck+h,az+(bz-az)*k/n];
      bar(p(0,.877),p(n,.877),.072,plum,24);
      bar(p(0,.912),p(n,.912),.037,peach,24);
      for(const h of [.293,.599])bar(p(0,h),p(n,h),.023,iris,24);
      for(let j=0;j<=n;j++){
        const [x,,z]=p(j,0);
        place(bolt,x,deck+.45,z,.042,.45,.042,night,24);
        place(bolt,x,deck+.042,z,.104,.042,.104,night,24);
        place(bolt,x,deck+.927,z,.066,.041,.066,iris,24);
        place(bolt,x,deck+.971,z,.046,.012,.046,gold,1);
      }
    }
    // Keep the near rail below the original framing of the train.
    railing(-6.39,-1.207,6.39,-1.207,8);
    box(0,deck-.127,19.67,2.963,.23,22.79,plum,13);
    for(const s of sides){
      railing(6.39*s,-1.207,6.39*s,8.128,6);
      railing(6.39*s,8.128,1.377*s,8.128,3);
      railing(1.377*s,8.128,1.377*s,30.612,14);
      for(let i=0;i<6;i++){
        const z=8.12+i*4;
        place(bolt,s*1.1,(sea+deck)/2,z,.21,(deck-sea)*.5,.21,night);
        bar([s*1.1,deck-3,z],[s*1.1,deck-.21,z+4],.104,plum);
      }
      // Slatted benches face the viaduct. The reader sees the warm
      // edge of each board between the cast-iron ends.
      const x=s*3.554,z=5.492;
      for(let j=-2;j<=2;j++){
        box(x,deck+.492,z+.108*j,2.551,.063,.092,plum,13);
        box(x,deck+.771+.108*j,z+.324+.018*j,2.551,.093,.046,violet,36,[-9,0,0]);
        box(x,deck+.805+.108*j,z+.295+.018*j,2.54,.012,.012,rose,24);
      }
      for(const k of sides){
        const u=x+1.101*k;
        bar([u,deck,z+.151],[u,deck+1.069,z+.417],.074,night,24);
        box(u,deck+.196,z-.193,.079,.408,.092,night,24);
        box(u,deck+.425,z,.081,.078,.624,night,24);
        box(u,deck+.631,z-.189,.051,.261,.058,iris,24);
        box(u,deck+.761,z+.047,.064,.054,.546,peach,24);
      }
      for(const [px,pz] of [[5.93,3.21],[1.64,11.412],[1.64,21.042]]){
        const u=s*px;
        if(pz>8){
          box(1.529*s,deck-.082,pz,.564,.163,.444,night,24);
          bar([1.338*s,deck-.442,pz],[u,deck-.084,pz],.077,plum,24);
        }
        place(bolt,u,deck+1.16,pz,.047,1.16,.047,night,24);
        place(bolt,u,deck+.245,pz,.111,.245,.111,plum,24);
        place(bolt,u,deck+2.324,pz,.155,.045,.155,ink,24);
        place(bolt,u,deck+2.564,pz,.113,.217,.113,cream,1);
        place(bolt,u,deck+2.819,pz,.182,.054,.182,ink,24);
        for(const k of sides)box(u+k*.106,deck+2.564,pz,.02,.416,.053,plum);
        star(u,deck+2.897,pz,.094,gold);
      }
    }
    // Land the footbridge level with the headland. The path continues
    // across the landing to the base of the lighthouse.
    box(0,deck-.252,32.63,4.3,.504,3.164,plum,13);
    box(3.71,deck-.282,32.623,4.17,.564,2.08,night,13);
    place(shapes.hill,-3,sea,36,14,deck-sea-.7,10,plum,14);
    place(shapes.hill,5,sea,34,9,deck-sea-.63,9,night,14);
    box(6.813,deck-.934,32.651,4.32,1.87,4.622,plum,22);
    railing(-2.02,31.201,-2.02,34.04,2);
    railing(-2.02,34.04,2.019,34.04,3);
    railing(2.019,33.562,4.666,33.562,2);
    railing(2.019,31.684,4.666,31.684,2);
  }

  function platform(){
    box(0,-1.84,-.35,86,.66,10.1,night,16);
    box(0,-1.504,-4.79,86,.024,.46,gold,17);
    box(0,-1.504,-5.31,86,.03,.097,peach,1);
    box(0,2.31,-.21,86,.185,9.21,night);
    for(const s of sides){
      box(s*42.8,-1.025,-.32,.073,.054,10,peach);
      for(let j=-3;j<=3;j++)box(s*42.8,-1.26,j*1.55-.32,.06,.541,.06,night);
      box(s*41.2,.37,-2.46,.19,3.811,.169,ink);
    }
    for(let i=-6;i<=6;i++){
      const x=6.2*i+1.05;
      box(x,.23,-2.42,.234,3.97,.226,ink);
      box(x,-1.24,-2.42,.337,.544,.34,night);
      box(x,2.02,-.1,.34,.27,9.24,ink);
      for(const k of sides){
        bar([x,.86,-2.423],[x+1.34*k,2.02,-2.423],.104,ink);
        bar([x,1.13,-2.42],[x,2.04,-2.42+1.53*k],.09,ink);
      }
      for(let j=0;j<6;j++)lamp(x,-.582-j*.071,-2.30,.245,.027,.031,j%2?pink:violet);
      for(const z of [-4.64,.7])lamp(x-3.1,2.108,z,2.36,.056,.22,cream);
      box(x,-.61,4.5,.1,1.83,.115,plum);
      box(x,-.51,4.5,6.2,.085,.09,pink);
      place(shapes.panel,x,-.992,3.26,1.286,.073,.436,night);
      for(const s of [-1,0,1]){
        place(shapes.panel,x+s*.847,-.897,3.247,.411,.068,.367,iris);
        place(shapes.panel,x+s*.847,-.621,3.622,.411,.281,.064,violet);
        lamp(x+s*.847,-.394,3.552,.734,.014,.011,rose);
      }
      for(const k of sides){
        box(x+k*.882,-1.282,3.26,.115,.46,.406,ink);
        box(x+k*1.231,-.743,3.226,.06,.399,.071,ink);
        box(x+k*1.231,-.564,3.327,.071,.056,.569,ink);
      }
      if(Math.abs(x)<10)for(let j=0;j<4;j++)label([10+j],x,.26-j*.165,-2.281,.173,.17,cream);
    }
    group(at(-2.09,.29,-1.711),()=>{
      for(const s of sides)box(s*.82,1.54,-2.35,.037,1.34,.04,ink);
      place(shapes.panel,0,.93,-2.35,1.14,.414,.07,ink);
      lamp(0,.955,-2.27,2.19,.63,.04,cream);
      lamp(0,.634,-2.244,2.2,.078,.021,violet);
      label([8,9],0,1.054,-2.24,.357,.48,ink);
      label([10,11,12,13],0,.786,-2.24,.148,.16,plum);
      star(0,.631,-2.21,.066,cream);
      lamp(.841,.631,-2.208,.239,.012,.012,cream);
      for(const s of sides)bar([.931,.631+.032*s,-2.208],[.989,.631,-2.208],.012,cream,1);
      for(const s of sides)box(s*.847,.928,-2.236,.36,.021,.026,violet);
      const x=1.68;
      box(x,1.56,-2.36,.051,1.34,.06,ink);
      place(drum,x,.91,-2.36,.379,.055,.379,ink,24,[90,0,0]);
      place(drum,x,.91,-2.304,.341,.005,.341,cream,1,[90,0,0]);
      place(ring,x,.91,-2.304,.36,.36,.32,ink);
      for(let i=0;i<60;i++){
        const a=i*PI/30;
        const major=i%5===0;
        const r=major?.283:.296;
        box(x+r*cos(a),.91+r*sin(a),-2.293,major?.052:.023,major?.021:.01,.01,plum,0,[0,0,i*6]);
      }
      const {hour,minute,second}=stationClock(t);
      function hand(angle,length,width,z,color){
        bar([x,.91,z],[x+length*sin(angle),.91+length*cos(angle),z],width,color);
      }
      hand(hour,.177,.038,-2.275,ink);
      hand(minute,.256,.023,-2.254,ink);
      hand(second,.281,.011,-2.239,rose);
      star(x,.91,-2.226,.049,ink);
    });
  }
  function trackside(){
    const {poleX,poleDepth,spacing}=cabin;
    for(const side of sides){
      const z=side*poleDepth;
      for(let i=-4;i<=6;i++){
        const x=poleX+i*spacing;
        box(x,(sea+3.09)/2,z,.093,3.09-sea,.104,ink);
        for(const h of [2.84,2.44]){
          box(x,h,z,.704,.043,.058,ink);
          bar([x,h-.311,z],[x+.34,h,z],.032,ink);
          for(const u of [-.23,-.104,.129,.286])box(x+u,h+.052,z,.038,.106,.049,ink);
          if(i===6)continue;
          const point=f=>[x+spacing*f,h-1.36*f*(1-f),z];
          for(let j=0;j<8;j++)bar(point(j/8),point((j+1)/8),.015,night);
        }
      }
    }
  }
  // Echo of the droplet in the prologue. Express the two-second sweep
  // from passage.h in metres, so the ripples have real depth and tilt.
  function echo(){
    const a=smooth((t-48.8)/1.2)*smooth((56.6-t)/1.4);
    if(a<.01)return;
    const u=(t-48)%2,f=smooth(u/1.94),progress=smooth(u/1.86);
    const r=(.179+.107*bell)*smooth(u/.37)*a;
    const y=1.49-2.21*f*f,z=-5.73;
    if(r>.003){
      bar([0,y,z],[0,2.84,z],.009,gold,1);
      place(shapes.drop,0,y,z,r,1.62*r,r,gold,21);
      star(0,y-.35*r,z+.89*r,r*.89,cream);
    }
    for(let i=0;i<5;i++){
      const v=(t-48+.5*i)%2.5;
      const scale=.18+v*.958;
      place(shapes.halo,0,-.733-.061*v,z,scale,.0126*a,scale,i%2?pink:gold,1);
    }
    // Echo the strike with a short, low glint and beads leaving the
    // expanding ring, rather than flashing the entire tunnel.
    const impact=a*(1-smooth(u/.51));
    if(impact>.01){
      place(shapes.spark,0,-.706,z,.87*impact,.266*impact,.138*impact,cream,1);
      for(let i=0;i<22;i++){
        const angle=i*tau/22;
        const speed=1.46+2.8*noise(i+117);
        const r=.019*impact;
        const lift=(2.32+1.04*noise(6*i+42))*u-4.905*u*u;
        if(lift>0)place(globe,speed*u*cos(angle),-.733+lift,z+speed*u*sin(angle),r,r*1.44,r,gold,43);
      }
    }
    for(const s of sides)for(let j=0;j<21;j++){
      const q=progress-.02*j;
      if(q<=0)continue;
      const angle=(1-q)*PI*.89,reach=(151+263*q)*(-z/focal);
      const size=a*(1-smooth((q-.74)/.26))*(1-smooth(j/21));
      if(size>.01){
        const x=s*reach*.92*sin(angle),y=reach*cos(angle);
        star(x,y,z-.053*j,(.116+.041*bell)*size,gold);
        ball(x,y,z-.053*j,.024*size,cream);
      }
    }
    for(let i=0;i<70;i++){
      const f=fract(noise(i+18)+.56*t),angle=tau*noise(5*i+32),d=.37+f*f*4.;
      star(d*cos(angle),-.32+d*sin(angle),z+f*2,(.023+.042*noise(i*15))*(1-f)*a,pink);
    }
  }

  // The profile in passage.h has a 3.25 m vertical jamb and a
  // semicircular vault of the same radius, with the eye 2.12 m up.
  function tunnel(){
    const {entrance,rail,spring,radius:R}=passageProfile(t);
    const arc=(i,r,z)=>[r*cos(i*PI/28),spring+r*sin(i*PI/28),z];
    // Subdivide the lining at every rib. A single 128 m chord would cut
    // across the rail as the line curves through the mountain.
    for(let j=0;j<32;j++){
      const mid=entrance-4*j-2;
      place(shapes.vault,0,spring,mid,1,1,2,night,10);
      for(const s of sides){
        box(3.41*s,rail+R/2,mid,.34,R+.06,4,night,22);
        box(3.09*s,rail+.074,mid,.58,.44,4,night);
        for(const h of [.38,.87,2.63]){
          box(3.186*s,rail+h,mid,.108,.119,4,ink);
          lamp(3.123*s,rail+h+.019,mid,.017,.022,4,h===2.63?pink:iris);
        }
      }
      box(0,rail-.45,mid,7,.54,4,ink);
      box(0,3.194,mid,.021,.021,4,ink);
    }
    for(let j=0;j<=32;j++){
      const z=entrance-4*j;
      const beat=fract(t*2);
      for(const s of sides){
        box(3.144*s,rail+R/2,z,.164,R,.193,ink);
        lamp(3.059*s,rail+R/2,z,.014,R,.019,iris);
        if(j<32)lamp(3.163*s,rail+1.739,z-1.428,.106,.102,1.31,pink);
        ball(3.012*s,spring-.22,z,.061,gold);
        star(2.99*s,spring-.22,z,.134,cream);
      }
      for(let i=0;i<28;i++){
        bar(arc(i,3.15,z),arc(i+1,3.15,z),.168,ink,0,.185);
        const pulse=Math.abs(Math.min(i,27-i)-14*beat)<1.26;
        bar(arc(i,3.055,z),arc(i+1,3.055,z),.032,pulse?(bell>.3?cream:gold):iris,1);
      }
      lamp(0,3.832,z,.491,.051,.084,iris);
      bar([0,3.19,z],[0,4.2,z],.035,ink);
    }
    for(const end of sides){
      const z=end>0?entrance:entrance-128;
      group(at(0,spring,z,end>0?0:180),()=>{
        place(shapes.spandrel,0,0,0,1,1,.717,plum,22);
        place(shapes.masonry,0,0,.774,1,1,.194,iris,27);
        box(0,5.684,0,12.865,.398,1.971,ink);
        lamp(0,5.922,0,13,.082,2.04,gold);
        lamp(0,5.532,1.002,12.62,.104,.088,iris);
        for(const s of sides){
          box(4.746*s,1.151,0,3,8.939,1.434,plum,22);
          box(4.746*s,-5.67,0,3,5.27,1.432,night,22);
          box(5.2*s,1.234,.86,1.247,8.713,.556,plum,23);
          box(5.2*s,.721,1.166,.594,7.477,.193,night,23);
          for(let k=0;k<4;k++)lamp(5.2*s,5.231-k*.236,1.172,1.394,.09,.082,rose);
          box(5.2*s,-2.761,1.153,1.34,1.31,.39,ink);
          lamp(5.2*s,-2.256,1.36,1.358,.088,.064,pink);
          box(5.2*s,-.794,1.293,.417,.871,.122,ink);
          lamp(5.2*s,-.794,1.368,.291,.664,.131,gold);
          star(5.2*s,-.794,1.471,.399,cream);
          for(let k=0;k<7;k++){
            box(3.751*s,-.279-k*.504,.817,1.017,.485,.31,k%2?iris:violet,23);
            lamp(3.286*s,-.28-k*.504,.98,.065,.475,.039,pink);
          }
          box(3.76*s,.028,.886,1.45,.345,.401,ink);
          lamp(3.76*s,.028,1.099,1.428,.135,.054,peach);
          // Splayed, sloping retaining walls and striped clearance posts.
          for(let k=0;k<11;k++){
            const x=(6.32+.568*k)*s,h=4.12-.248*k;
            box(x,(h-9.3)/2,0,.606,h+9.3,1.83,plum,22);
            box(x,(h-9.3)/2,.96,.188,h+9.3,.254,ink);
          }
          bar([6.11*s,4.312,.412],[12.3*s,1.607,.412],.147,pink,1,1.396);
          box(4.39*s,-2.618,3.2,.266,1.27,.261,ink);
          for(let k=0;k<4;k++)lamp(4.39*s,-2.18-k*.268,3.339,.268,.105,.037,gold);
          // Real terrain wraps the roof without entering the clear bore.
          for(let i=0;i<15;i++){
            const x=13.92+2.473*i;
            const h=5.86+2.78*noise(i+6)+s*1.14-.162*i;
            place(shapes.hill,x*s,-9.44,-6.83,6.826,h+9.439,7+i*.32,plum,14);
            for(let j=0;j<2;j++){
              const r=1.1+noise(28*i+j);
              place(shapes.fir,s*(x+.782*j),h*.41-1.81,-1.56+.56*noise(i*8+j),.36*r,1.76*r,.36*r,night);
            }
            for(let k=0;k<3;k++){
              const size=.63+noise(i*13+k+2)*1.17;
              place(shapes.fir,s*(x+1.62*(k/2-.5)+1.68),h-.695,-7.18+.42*k,.19*size,size,.19*size,ink);
            }
          }
          for(let i=0;i<11;i++)place(shapes.hill,17*s,-10,-12*i-9,8,17+2*noise(i),10,plum,14);
        }
        // The fluted foot of the hill reaches 1 + .14 + .117 times
        // its radius. Keep even its peaks behind the face of the portal.
        const depth=5.021;
        place(shapes.hill,0,5.22,-1.26*depth,13,2.79,depth,plum,14);
        for(let i=-16;i<=16;i++)place(shapes.fir,i*.46,6.62-.012*i*i,-3.19,.43,1.944+noise(i),.44,night);
        // Central keystone, name board and the two-aspect approach signal.
        star(0,3.809,1.023,.242,night);
        box(0,5.094,.972,4.683,1.292,.484,night);
        box(0,5.094,1.245,4.615,1.249,.068,peach,1);
        box(0,5.094,1.292,4.518,1.136,.044,ink);
        for(const s of sides)for(const k of sides)
          place(bolt,s*2.14,5.094+k*.437,1.322,.036,.014,.036,gold,1,[90,0,0]);
        label([8,9,14,15],0,5.094,1.337,.866,.975,cream);
        if(end<0){
          // Let the sunrise fill just the far opening from 55 to 64 s.
          if(t<64)place(shapes.plaque,0,0,-.16,R+.02,R+.02,1,ink,34);
          return;
        }
        box(-3.025,-1.54,3.2,.164,3.88,.183,ink);
        for(let i=0;i<7;i++)box(-3.025,-2.717+.321*i,3.312,.462,.053,.113,iris);
        place(shapes.panel,-3.025,.449,3.22,.399,.764,.23,ink);
        for(let i=0;i<2;i++){
          const y=.753-.614*i;
          place(drum,-3.025,y,3.447,.306,.104,.306,violet,0,[90,0,0]);
          place(drum,-3.025,y,3.558,.23,.022,.23,i?night:gold,1,[90,0,0]);
        }
        star(-3.025,.753,3.609,.315+.214*hiss,cream);
      });
    }
    echo();
  }

  function alongTrack(){
    const profile=passageProfile(t);
    const y=passage?profile.rail:-1.76;
    const curve=crossingView?.curve??(passage?7.35*smooth((t-62.8)/3.2):0);
    const exit=profile.entrance-128;
    const tangent=passage?Math.min(0,exit):0;
    const bend=chase?.bend??(z=>z<tangent?curve*(1-cos((z-tangent)*.062)):0);
    const bottom=sea-y+rise;
    group(at(0,y,0),()=>{
      if(passage){
        const {entrance}=profile;
        // Leave a clear run up to the nameboard. Only build spans within
        // sight of the viewer at either end of the 128 m bore.
        bridge(scene,truss,{origin:entrance,portal:entrance,through:true,from:entrance,to:Math.min(entrance+120,122),bottom,bass});
        for(let i=0;i<32;i++)trackBed(scene,bend,exit+i*4,null);
        bridge(scene,viaduct,{origin:exit-12,portal:exit,through:true,bend,from:Math.max(exit-120,-124),to:exit,bottom,bass});
      }else{
        const style=t<32||roll?truss:viaduct;
        bridge(scene,style,{origin:t*24%24,through:true,bend,bottom:roll?null:bottom,bass,follow:!!chase});
      }
    });
    if(passage)tunnel();
    if(chase){
      let back=chase.first;
      for(let j=0;j<5;j++){
        const front=chase.ahead(back,2*coachSize.bogie);
        const dx=bend(front)-bend(back),dz=back-front;
        const a=Math.atan2(dx,dz)*180/PI;
        const x=(bend(back)+bend(front))/2,z=(back+front)/2;
        group(at(x,0,z,90-a),()=>{
          car(0,y,0,j===0?-1:j===4?1:0);
          if(j%2===0)collector(.44,y,0,y+viaduct.wire);
        });
        back=chase.ahead(front,coachSize.pitch-2*coachSize.bogie);
      }
    }
    if(!chase&&!roll)interior(scene,t,day,true);
  }

  function rotatingBridge(){
    // The wheel passes its rotation to the same truss we rode across.
    // The coast, celestial sphere and headset reference all stay level.
    const u=(t-40)/4;
    const phase=(t-40-.18)/3.76;
    group(at(0,0,0).rotateSelf(0,0,-360*smooth(phase)+5.16*sin(1.61*u*4)),alongTrack);
  }

  function chimes(){
    // Carry the little parabolic sparks in cetacean.h around the bay,
    // outside the central view of the reflected train.
    for(let i=0;i<7;i++){
      const f=fract(.28*(t-96)+.1375*i);
      const h=2.9+4.1*noise(i+75);
      const d=10+6*noise(91+i);
      const start=1.09+.536*i;
      const point=v=>{
        const a=start+.364*v;
        return [d*sin(a),4*h*v*(1-v)-3.86,-d*cos(a)];
      };
      const life=smooth(f*8)*smooth((1-f)*6);
      if(life<.01)continue;
      const r=life*(.089+.11*bell);
      star(...point(f),r,cream);
      place(ring,...point(f),r*.77,r*.77,r*.47,peach,1,[0,-(start+.364*f)*180/PI,0]);
      for(let j=1;j<=19&&f>j/69;j++){
        const size=life*.026*(1-j/20);
        ball(...point(f-j/69),size,gold);
      }
    }
  }

  function voyager(){
    const close=eyeShot;
    const {length,center,yaw,pitch,phase,flap,roll=0,height=1}=whale;
    const pose=at(...center,yaw).rotateSelf(0,0,pitch).rotateSelf(roll,0,0).scaleSelf(length,length*height,length);
    const {x,z,radius:r}=whaleEye;
    const y=whaleEye.y+spineWave(x,phase,close);
    if(close)pose.translateSelf(-x,-y,-z);
    shapes.body.add(pose,plum,3);
    shapes.dorsal.add(pose,night,7);
    for(const s of sides){
      // Stagger the shoulders so both fins read against the sun.
      const shoulder=close?(s>0?.292:.244):(s>0?.311:.203);
      const stroke=s>0?(close?20:1)-13*flap:(close?-15:-11)-6*flap;
      const hinge=pose.translate(shoulder,-.021,0).rotate(0,0,stroke);
      const stretch=s>0?[1,1,1]:close?[.46,1.53,-1]:[.61,2,-.72];
      const wing=hinge.scale(...stretch).translate(-.292,.021,0);
      shapes.flipper.add(wing,violet,7);
      const lobe=s>0?shapes.lowerFluke:shapes.upperFluke;
      lobe.add(pose.scale(1,1,s),plum,39);
      const eye=pose.translate(x,y,s*z);
      // The reflected image changes between shots, the anatomy does not.
      jewel.add(eye.translate(0,0,-s*.43*r).scale(1.174*r,1.143*r,.515*r),ink);
      ring.add(eye.scale(r,r,r*.62),close?rose:peach,close?40:1);
      jewel.add(eye.scale(r,r,r*.27),ink,close?5:0);
      if(!close)globe.add(eye.translate(-.19*r,.23*r,s*.26*r).scale(.31*r,.31*r,.31*r),gold,1);
    }
    if(close){
      // The train actually traverses a viaduct behind the spectator.
      group(new DOMMatrix().scaleSelf(1,1,-1),crossing);
      chimes();
      for(let i=0;i<86;i++){
        const a=tau*noise(i),r=4.5+noise(i+17)*9;
        const h=loop(noise(i+3)*17+(t-96)*(.38+.31*noise(i+45)),17);
        star(r*sin(a),h,r*cos(a),.009+.037*noise(i+24),i%4?peach:cream);
      }
    }
    if(!close){
      // Streamers leave the caudal peduncle with the same wave, then spread
      // through different depths. Short illuminated knots mark the envelope.
      group(pose,()=>{
        for(let k=0;k<14;k++){
          const lane=k-6.5;
          const point=f=>{
            const x=.812+1.58*f,w=Math.min(1,x);
            const amp=smooth((x-.82)/.34);
            const y=.039*w+.018*sin(PI*w)+spineWave(w,phase,false);
            return [x,y+amp*(lane*f*.035+.054*sin(13*f-2*t+k*.33)),
              // Keep the threads behind the lobes until they clear both tips.
              lane*(.0016+.029*f)-.018-.032*cos(5*f+k)*amp-.07*(1-smooth((x-1.1)/.36))];
          };
          let prev=point(0);
          for(let i=1;i<=59;i++){
            const f=i/59,next=point(f);
            bar(prev,next,(.0017+.00058*(k%3))*(1-.79*f),k%3?pink:gold,1);
            prev=next;
          }
          for(let j=0;j<10;j++){
            const f=fract(noise(j*13+37*k)+t*.16);
            const r=(.004+.005*bell+.003*noise(k))*(1-f);
            if(k%3)star(...point(f),r,cream);
            else place(ring,...point(f),r,r,r*.71,gold,1);
          }
        }
      });
    }
  }
  function coda(){
    const z=-3.51;
    place(drum,0,0,z,1.462,.11,1.462,night,0,[90,0,0]);
    place(shapes.plaque,0,0,z+.114,1.46,1.46,1,ink,9,[0,0,(t-108)*24]);
    // Match the 2D record's label diameter and lettering offset (echo.h).
    const width=407*1.59*3.31/focal;
    scene.title(0,.053*width,-3.31,width,cream);
    for(const s of sides)star(0,s*.867,-3.326,.125+.061*bell,pink);
  }
  let rolling;
  if(cabin){
    // Move only the exterior. Window lettering, the carriage and the XR
    // eye transforms keep their original orientation and handedness.
    group(at(cabin.offset,0,0),()=>{coast();trackside();});
  }else if(t<108)coast();
  if(cabin){
    interior(scene,t,day,false);
    if(t>3.65&&t<7.83){
      // Project the 2D title centre (660,428) onto the window, fixed in world space.
      const depth=1.192,s=depth/focal;
      scene.title((660-focal)*s,(540-428)*s,-depth,796*s,cream);
    }
  }
  else if(station||t<24||flight){
    crossing();
    if(station)platform();
    if(flight)voyager();
  }else if(t>=32&&t<40){
    rolling=wheels(scene,clock);
    // The close-up uses an enlarged running gear and loading gauge.
    // Retain the twelve-metre rhythm and move it with the sleepers.
    const {rail,center,width,height}=wheelTrack;
    group(at(0,rail,center,90).scaleSelf(width,height,1),()=>{
      bridge(scene,truss,{origin:rolling[1]%24,close:true,bass});
    });
  }else if(roll)rotatingBridge();
  else if(chase){
    scene.beginChase();
    group(at(0,-rise,0),alongTrack);
  }
  else if(t<96)alongTrack();
  else if(t<104)voyager();
  else coda();
  const reflect=t<108;
  return {sun,day,radius,sea,reflect,eyeShot,rolling,bank:chase?.bank??0,whalePhase:whale?.phase??0};
}
