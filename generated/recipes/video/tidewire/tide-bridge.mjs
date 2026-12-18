// Both bridges are drawn in track coordinates. Y=0 is the rail head,
// X crosses the track and Z follows it. The side view rotates the whole
// structure, including the hangers, piers and lamps, into its local frame.
import {at,sides,smooth,lighting,ink,night,plum,iris,pink,peach,gold,cream} from "./tide-model.mjs";

// NightBridge and DawnBridge in rail.h. The chase starts 69 cm above
// the highest wire. The morning lamps illuminate the outer walkways.
export const truss={span:12,half:3.36,top:5.68,wire:4.70,lamp:3.83};
export const viaduct={span:24,half:3.36,top:8.8,wire:4.70,carrier:5.07};
const walk=2.61,deckTop=-.15,soffit=-1.30;
const straight=()=>0;

// Shear the slabs between successive rail samples. Their end faces meet
// exactly on bends, including at the back of the chase camera.
export function trackBed(scene,bend,z,bridge){
  const {box,group}=scene;
  const a=bend(z),b=bend(z+4);
  const frame=at((a+b)/2,0,z+2);
  frame.m31=(b-a)/4;
  group(frame,()=>{
    const width=bridge?5.52:4.84;
    box(0,(deckTop+soffit)/2,0,width,deckTop-soffit,4,ink);
    for(let k=0;k<5;k++)box(0,-.155,k*.8-1.6,2.92,.104,.265,plum);
    for(const s of sides){
      const x=s*.758;
      box(x,-.081,0,.13,.138,4,night);
      box(x,-.017,0,.091,.034,4,bridge?gold:pink,1);
      if(!bridge)continue;
      // A coloured fascia and a line of light beneath the walkway.
      box(s*2.76,-.704,0,.102,.863,4,plum);
      box(s*2.818,-.991,0,.018,.067,4,bridge===truss?iris:peach,1);
      for(const y of [.49,.91])box(s*walk,y,0,.048,.044,4,night);
    }
  });
}

// A single pier cap supports both sides. Nothing at the rail head crosses
// the track: the cap terminates at the *underside* of the deck.
export function pier(scene,x,z,bottom,bridge){
  const {box,place,shapes}=scene;
  const arch=bridge===viaduct;
  const head=arch?-4.27:soffit-.46;
  box(x,(head+bottom)/2,z,3.12,head-bottom,1.23,night);
  box(x,bottom+.18,z,3.58,.53,1.72,plum);
  box(x,soffit-.23,z,arch?5.12:7.12,.46,1.96,ink);
  box(x,soffit-.38,z,arch?5.16:7.16,.047,2,iris);
  if(arch){
    box(x,(head+soffit)/2,z,3.03,soffit-head,1.14,night);
    for(const s of sides)for(const k of sides){
      place(shapes.bracket,x+1.21*s,head-.46,z,k*4.39,3.29,.228,plum,0,[0,90,0]);
      box(x+1.21*s,soffit-.17,z-k*3.97,.61,.34,1.66,night);
    }
  }else for(const s of sides){
    scene.bar([x+s*1.22,head-1.23,z],[x+s*3.17,head,z],.36,plum,0,.93);
  }
}

// Independent lamps on each side. The small cap, glass and lower rim
// hang over the footway. Only the fine suspension wire crosses the sky.
export function dawnMasts(scene,x,z,bass,follow=false){
  const {top,half,carrier,wire}=viaduct;
  const {box,bar,place,shapes}=scene;
  const {lamp,ball}=lighting(scene);
  for(const s of sides){
    const post=x+s*half,light=x+s*2.84;
    box(x+s*2.965,-.46,z,1.27,.32,.54,plum);
    bar([x+s*2.71,-1.02,z],[post,-.48,z],.144,night);
    box(post,-.158,z,.374,.302,.384,night);
    box(post,top/2,z,.155,top,.155,ink);
    box(post,.29,z,.214,.65,.224,plum);
    lamp(post,.56,z,.224,.073,.23,peach);
    box(post,top-1.22,z,.184,.145,.184,gold,1);
    // A short projecting arm, braced at its heel and clear of the line.
    bar([post+s*.108,top,z],[light-s*.19,top,z],.108,night);
    bar([post,top-.694,z],[light+s*.135,top,z],.062,plum);
    box(light,top-.114,z,.058,.221,.058,ink);
    box(light,top-.245,z,.369,.116,.373,night);
    ball(light,top-.389,z,.136,gold);
    box(light,top-.504,z,.212,.046,.21,plum);
    const glint=.178+.153*bass;
    place(shapes.spark,light,top-.387,z,glint,glint*1.31,glint,cream,1);
    box(post,carrier,z,.222,.226,.22,plum);
    for(const d of [.18,.28,.38])box(post-s*d,carrier,z,.05,.131,.13,iris);
  }
  // The crosswire passes just under the chase viewpoint. Keep its
  // apparent weight comparable to the contact wire, as in rail.h.
  const w=follow?Math.min(.026,.003*Math.hypot(z,.69)):.026;
  box(x,carrier,z,2*half,w,w,plum);
  bar([x,carrier,z],[x,wire,z],1.48*w,ink);
  box(x,wire+w,z,.303,1.52*w,1.68*w,night);
}

// The end portals, side X braces and roof diagonals all share the same
// nodes. Long members span the chord, while the deck follows the rails.
function nightBay(scene,bend,z,bass){
  const {half,top,span,wire,lamp}=truss;
  const {box,bar,place,shapes}=scene;
  const {ball}=lighting(scene);
  const x=bend(z),next=bend(z+span);
  box(x,top,z,7.07,.383,.265,ink);
  box(x,top+.064,z,7.08,.036,.274,iris);
  box(x,(top+wire)/2,z,.059,top-wire,.061,ink);
  box(x,wire+.026,z,1.12,.052,.065,night);
  box(x,-.63,z,7.08,.79,.42,ink);
  for(const s of sides){
    const u=x+s*half,v=next+s*half;
    const a=[u,top,z],b=[v,top,z+span];
    const c=[u,-.26,z],d=[v,-.26,z+span];
    bar(a,b,.337,ink);
    bar(c,d,.428,night,0,.94);
    for(const [p,q] of [[c,b],[a,d]]){
      bar(p,q,.153,ink);
      bar([p[0],p[1]+.064,p[2]],[q[0],q[1]+.064,q[2]],.161,iris,0,.022);
    }
    bar(a,[next-s*half,top,z+span],.11,night);
    bar([u,top-.09,z],[v,top-.09,z+span],.352,iris,0,.034);
    box(u,top/2,z,.344,top+.71,.34,ink);
    box(u-s*.167,top/2,z,.031,top,.075,iris);
    bar([u,top-1.12,z],[x+s*2.15,top,z],.177,night);
    for(const h of [top-.18,-.21]){
      box(u,h,z,.407,.719,.966,night);
      for(const k of sides)place(shapes.bolt,u,h,z+k*.289,.049,.219,.049,peach,1,[0,0,90]);
    }
    // A warm running light on the inner face of each upright.
    const tip=u-s*.438;
    box(u-s*.266,lamp,z,.458,.117,.121,ink);
    box(tip,lamp+.123,z,.31,.098,.305,plum);
    ball(tip,lamp,z,.12,gold);
    const r=.214+.126*bass;
    place(shapes.spark,tip,lamp,z,r,r*1.28,r,cream,1);
  }
}

// The near bays give way to a simpler continuous deck. Continue the same
// centreline to land in both directions, even behind the chase camera.
function reachShore(scene,style,bend,origin,start,side,bottom){
  const {group,box,bar}=scene;
  const dark=style===truss,limit=dark?384:1320;
  let z=start;
  while(Math.abs(z)<limit){
    const length=Math.abs(z)<240?12:Math.abs(z)<480?24:48;
    const end=z+side*length;
    const x=bend(z),next=bend(end);
    const frame=at((x+next)/2,0,(z+end)/2);
    frame.m31=(next-x)/(end-z);
    group(frame,()=>{
      box(0,-.72,0,5.52,1.18,length,night);
      if(Math.abs(z)<240){
        for(const s of sides){
          box(s*.758,-.06,0,.1,.11,length,peach);
          box(s*walk,.91,0,.063,.061,length,night);
        }
      }
    });
    z=end;
  }
  // The pier and mast cadence stays locked to the moving near spans.
  const spacing=style.span;
  for(let i=Math.ceil((start-origin)*side/spacing);;i++){
    const z=origin+side*i*spacing;
    if(Math.abs(z)>=limit)break;
    const x=bend(z);
    if(bottom!=null&&(!dark||i%2===0)){
      box(x,(bottom-.96)/2,z,3.04,-.96-bottom,1.23,plum);
    }
    if(Math.abs(z)>315)continue;
    for(const s of sides){
      box(x+s*style.half,style.top/2,z,dark?.32:.161,style.top,.2,night);
      if(dark){
        const to=z+spacing;
        bar([x+s*style.half,style.top,z],[bend(to)+s*style.half,style.top,to],.32,night);
        bar([x+s*style.half,0,z],[bend(to)+s*style.half,style.top,to],.14,night);
      }
    }
    if(dark)box(x,style.top,z,7,.349,.267,night);
  }
}

// A whole number of 24 m spans keeps pier parity and railing posts stable
// across the moving origin. Stop the exterior at each portal, never inside.
export function bridge(scene,style,{
  origin=0,bend=straight,bottom,bass,from=-120,to=120,close=false,portal,follow=false,through=false
}){
  const {box,place,shapes}=scene;
  const dark=style===truss;
  const {span}=style;
  const start=origin+Math.ceil((from-origin)/4-1e-6)*4;
  // Transition to the tunnel wire over the last 12 m. At chase height
  // cap the foreground stroke like contactWire() in crossing.h.
  const contact=z=>portal==null?style.wire:
    style.wire+(5.314-style.wire)*smooth(1-Math.abs(z-portal)/12);
  const stations=dark?6:10;
  for(let j=0;start+4*j<to-.001;j++){
    const z=start+4*j;
    if(!close)trackBed(scene,bend,z,style);
    const gauge=follow?Math.min(.015,.003+.0014*Math.abs(z+2)):.016;
    scene.bar([bend(z),contact(z),z],[bend(z+4),contact(z+4),z+4],gauge,plum);
  }
  if(through&&start<to){
    const end=start+Math.ceil((to-start-.001)/4)*4;
    if(portal==null||!dark)reachShore(scene,style,bend,origin,start,-1,bottom);
    if(portal==null||dark)reachShore(scene,style,bend,origin,end,1,bottom);
  }
  const first=Math.floor((from-origin)/span);
  for(let i=first;origin+span*i<to-.001;i++){
    const z=origin+span*i;
    if(z>=from-.001){
      if(!dark)dawnMasts(scene,bend(z),z,bass,follow);
      else if(portal==null||z>=portal+36-.001)nightBay(scene,bend,z,bass);
      if(bottom!=null&&(!dark||i%2===0))pier(scene,bend(z),z,bottom,style);
    }
    for(let j=0;j<stations;j++){
      const f=z+span*j/stations;
      if(f<from-.001||f>=to-.001)continue;
      // Posts sit on the same four-metre chords as the handrails.
      const a=z+4*Math.floor((f-z)/4);
      const center=bend(a)+(bend(a+4)-bend(a))*(f-a)/4;
      for(const s of sides){
        const x=center+s*walk;
        box(x,.407,f,.05,1.126,.05,night);
        place(shapes.globe,x,.91,f,.036,.036,.036,peach,1);
      }
    }
  }
}
