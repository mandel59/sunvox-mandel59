// The viewer tracks the bogies, gaining a little on them as in rail.h.
// Distances are in metres. Integrate the smooth speed ramp analytically:
// seeking to the same film frame must place every axle and tie identically.
import {sides,coachSize,fract,loop,noise,smooth,lighting,ink,night,plum,violet,iris,rose,pink,peach,gold,cream} from "./tide-model.mjs";

const {PI,cos,sin}=Math;
const tau=PI*2,radius=.772,rail=-radius;
export const wheelTrack={rail,center:-3.705,width:2.69/1.516,height:1.36};
const speedAt=elapsed=>8+7*smooth(elapsed/8);
export function wheelMotion(t){
  const elapsed=Math.max(0,Math.min(8,t-32)),u=elapsed/8;
  const speed=speedAt(elapsed);
  const distance=8*elapsed+56*u**3*(1-.5*u);
  const gain=.305*elapsed+.014*Math.max(0,elapsed-4)**2;
  return {elapsed,speed,angle:distance/radius,axle:.282-gain,travel:-distance-gain};
}

// Keep the same bogie centres relative to the car ends as in the chase.
// The insert enlarges the wheel faces and separates each pair for the spray.
const closePitch=16.24,closeScale=closePitch/coachSize.pitch,halfPair=1.015;
const closeBogie=coachSize.bogie*closeScale;
function wheelCoach(axle,index){
  const x=axle+halfPair-closeBogie+index*closePitch;
  return {x,bogies:[x-closeBogie,x+closeBogie]};
}

// Precompute the families of jets. Their short tails point along the
// ballistic path and the outwards velocity separates them in stereo.
const spray=Array.from({length:97},(_,i)=>({
  life:.165+.237*noise(31*i+92),
  speed:.261+.277*noise(47*i+91),
  lift:1.14+3.31*noise(53*i+59),
  outward:.145+.925*noise(11*i+47),
  width:.011+.014*noise(23*i+61),
  phase:noise(i+403)
}));

export function sprayPoint(jet,age,speed){
  return [-speed*jet.speed*age,jet.lift*age-4.905*age*age,jet.outward*age];
}

function contact(scene,motion,x,j,hiss){
  const {streak,place,shapes}=scene;
  const {elapsed,speed}=motion;
  const weight=smooth((10-Math.abs(x))/6);
  if(weight<=0)return;
  const intensity=weight*(.77+1.22*hiss);
  const seed=noise(j+105);
  const z=-2.151;
  // The tyre squeezes a thin sheet outwards. Short curved ribbons break
  // up into a spray of beads, with the brightest flecks at the leading edge.
  for(let k=0;k<9;k++){
    const phase=seed*tau+5.36*k+elapsed*(11+1.12*k);
    const reach=(.171+.053*k+.094*sin(phase))*(.78+.024*speed);
    const height=(.027+.021*k)*(.85+.56*hiss+.21*cos(phase));
    let last=[x-.032,rail+.019,z];
    for(let m=1;m<=5;m++){
      const f=m*.2;
      const p=[x-.032-f*reach,rail+.019+height*f*(1.8-.8*f),
        z+f*(.061+.083*noise(17*k+j))];
      const w=intensity*(.037-.027*f);
      streak(last,p,w,k%3?peach:pink,41);
      last=p;
    }
    const r=.016*intensity;
    place(shapes.globe,...last,r*1.53,r,r,pink,43);
  }
  // A low, broad fan at the water film, with a few high, slower beads.
  for(let i=0;i<spray.length;i++){
    const jet=spray[i];
    const u=fract(elapsed/jet.life+jet.phase+seed*(i+1));
    const age=u*jet.life;
    const fade=(1-u*u)*intensity;
    const width=jet.width*fade;
    if(width<.0015)continue;
    const launchSpeed=speedAt(elapsed-age);
    const [dx,dy,dz]=sprayPoint(jet,age,launchSpeed);
    if(dy<-.02)continue;
    const tail=sprayPoint(jet,Math.max(0,age-.021),launchSpeed);
    const p=[x-.057+dx,rail+.021+dy,z+dz];
    const a=[x-.057+tail[0],rail+.021+tail[1],z+tail[2]];
    streak(a,p,width,i%3===0?gold:i%3===1?pink:peach,41);
    if(i%3===0){
      const r=width*.72;
      place(shapes.globe,...p,1.21*r,r,r,peach,43);
      if(i%15===0)place(shapes.spark,p[0],p[1],p[2]+r,2.1*r,2.87*r,r,cream,1);
    }
  }
  const size=(.082+.19*hiss)*weight;
  place(shapes.spark,x,rail+.041,z+.062,size*1.59,size*.67,.021,cream,1);
  streak([x-.61,rail+.007,z],[x+.036,rail+.007,z],.042*intensity,gold,41);
}

function slipstream({streak},motion){
  // Glints on the running rail, then deeper bands behind the wheels.
  // Wrap individual streaks well beyond the near field on either side.
  for(let i=0;i<256;i++){
    const near=i<98;
    const z=near?-2.227:-2.81-3.26*noise(32*i);
    const y=near?rail-.04-.272*noise(i+7):rail+.067+1.52*noise(14*i+39);
    const x=loop(42*noise(i+428)+motion.travel,42);
    const length=(.092+.96*noise(i+102))*(near?.52:1.42);
    streak([x+length,y,z],[x,y,z],.005+.016*noise(i*7+37),i%4?pink:gold,42);
  }
}

export function wheels(scene,clock){
  const [t,,pluck,hiss]=clock;
  const {box,bar,place,shapes}=scene;
  const {lamp}=lighting(scene);
  const {coil,tyre,ring,drum,bolt}=shapes;
  const motion=wheelMotion(t);
  const {angle,travel,speed}=motion;
  slipstream(scene,motion);
  const hub=(x,y,z,r,d,c,mode=0)=>place(drum,x,y,z,r,d,r,c,mode,[90,0,0]);
  box(0,rail-.674,wheelTrack.center,286,.537,9.74,ink);
  for(const z of [-2.36,-5.05]){
    box(0,rail-.199,z,286,.346,.103,plum,44);
    box(0,rail-.341,z,286,.082,.346,night);
    box(0,rail-.058,z,286,.116,.206,iris,44);
    lamp(0,rail-.011,z+.101,286,.022,.025,gold);
  }
  for(let i=-57;i<=57;i++){
    const x=i*.868+travel%.868;
    box(x,rail-.404,-3.69,.323,.143,4.378,plum,25);
    for(const z of [-2.106,-2.611])place(bolt,x,rail-.309,z,.077,.052,.077,iris,24);
  }
  // The shot sits on the near walkway inside the truss. Keep the far
  // side of the bridge and its railings visible through the axle gaps.
  const {center,width,height}=wheelTrack;
  for(const s of sides){
    const edge=center+s*width*2.61;
    box(0,-1.16,edge-s*.985,286,.31,2.44,plum,26);
    for(const h of [.49,.91])box(0,rail+h*height,edge,286,.057,.063,night,24);
    for(const d of [-1,1]){
      const z=edge-s*.985+d*1.2;
      box(0,-.992,z,286,.05,.081,night,24);
      lamp(0,-.964,z,286,.012,.024,peach);
    }
  }
  // The band runs across the sill above both trucks. Keep the axle ends
  // and the corner of the door on the same side of the near rail.
  function wheelset(x,j){
    const near=Math.abs(x)<10;
    hub(x,0,center,.151,1.448,ink);
    hub(x,0,-5.05,radius,.127,night);
    hub(x,0,-2.522,.81,.044,ink);
    hub(x,0,-2.365,radius,.14,ink);
    place(tyre,x,0,-2.227,.712,.712,.627,violet);
    hub(x,0,-2.176,.765,.052,gold,20);
    for(const s of sides){
      const u=x+s*.241;
      box(u,.462,-2.049,.079,.831,.084,ink);
      if(near){
        place(coil,u,.47,-2.052,.064,.196,.064,violet);
        for(const h of [.259,.674])place(bolt,u,h,-2.052,.082,.022,.082,night);
        box(u,.036,-2.03,.134,.232,.146,night);
        place(bolt,u,.01,-1.941,.033,.036,.033,peach,1,[90,0,0]);
      }else box(u,.473,-2.061,.119,.421,.136,night);
    }
    hub(x,0,-2.071,.274,.116,ink,48);
    place(ring,x,0,-1.963,.244,.244,.102,rose,1);
    place(ring,x,0,-1.948,.122,.122,.104,iris,1);
    const size=.074+.031*pluck;
    place(shapes.spark,x,0,-1.919,size*.87,size,.014,gold,1,[0,0,-angle*180/PI]);
    if(near)contact(scene,motion,x,j,hiss);
  }
  const length=2*coachSize.halfLength*closeScale;
  for(let i=-2;i<=2;i++){
    const {x,bogies}=wheelCoach(motion.axle,i);
    place(shapes.carriage,x,3.01,center,length/2,2.012,1.864,ink,i===2?12:i===-2?33:11);
    if(i<2)box(x+closePitch/2,2.966,center,.65,3.213,3.05,ink);
    box(x,.953,center,length,.24,3.52,ink,1);
    box(x,.93,-1.954,length,.197,.16,plum,1);
    lamp(x,.96,-1.87,length-.076,.025,.021,gold);
    for(const [b,truck] of bogies.entries()){
      box(truck,.57,center,3.77,.611,1.916,night);
      box(truck,.746,-2.42,3.521,.203,.34,ink);
      wheelset(truck-halfPair,4*i+2*b);
      wheelset(truck+halfPair,4*i+2*b+1);
    }
  }
  return [angle,travel,speed/radius];
}
