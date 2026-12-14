// Regression checks on the projected geometry of the actual Web movie.
import {readFile} from 'node:fs/promises';
import {join} from 'node:path';
import assert from 'node:assert/strict';

const bytes=await readFile(join(process.argv[2],'player','scene.wasm'));
let vertices,reflected;
const {instance}=await WebAssembly.instantiate(bytes,{env:{
  sin:Math.sin,cos:Math.cos,pow:Math.pow,exp:Math.exp,
  batch(ptr,count,x,y,r){
    vertices=new Float32Array(api.memory.buffer,ptr,count*8);
    if(r>0)reflected=vertices.slice();
  }
}});
const api=instance.exports;
function front(frame){
  vertices=reflected=null;
  api.frame(frame/60,.4,.5,.6);
  api.front();
  assert.ok(vertices);
  return vertices;
}
function near(a,b){return Math.abs(a-b)<.02}
function vertex(v,x,y){
  for(let i=0;i<v.length;i+=8)if(near(v[i],x)&&near(v[i+1],y))return true;
  return false;
}

// Each brace is a 25 px stroke. Track its outer corner until the entire
// stroke clears the left edge, or the platform shot itself ends.
const reach=35+231+12.5*252/Math.hypot(231,252);
const yEnd=70+12.5*231/Math.hypot(231,252);
let checks=0;
for(let frame=480;frame<960;frame++){
  const t=frame/60-8,dx=39*t+11*t*t;
  const v=front(frame);
  for(let i=0;i<3;i++){
    const left=78+1290*i-1.42*dx;
    if(left+reach<0||left+reach>=1920)continue;
    assert.ok(vertex(v,left+reach,yEnd),'missing platform brace at frame '+frame);
    checks++;
  }
}
console.log('Visible right brace corners:',checks);

// A reflection entering at the right and two long streaks leaving at
// the left must still move by their usual per-frame distance across a wrap.
function edgeRun(a,b,y,lo,hi,step){
  let prev;
  for(let f=a;f<=b;f++){
    const v=front(f);
    let x;
    for(let i=0;i<v.length;i+=8){
      if(near(v[i+1],y)&&v[i]>lo&&v[i]<hi){x=v[i];break}
    }
    assert.ok(Number.isFinite(x),'missing edge detail at '+f);
    if(prev!==undefined)assert.ok(Math.abs(prev-x-step)<.06,'edge jump at '+f);
    prev=x;
  }
}
edgeRun(917,920,992.199,1920,1985,3.33);
edgeRun(2193,2196,288.376,-365,-235,15.104);
edgeRun(2299,2301,224.458,-355,-245,19.888);
console.log('Floor reflection and speed lines OK');

// At the old seven-span limit, a new bay used to appear fully opaque.
// Measure both uprights of that same bay on either side of the beat.
function uprights(v){
  const out=[];
  for(let i=0;i+47<v.length;i+=24){
    const alpha=v[i+5];
    if(alpha<.8||alpha>.95)continue;
    const width=Math.hypot(v[i]-v[i+8],v[i+1]-v[i+9]);
    const height=Math.hypot(v[i+8]-v[i+16],v[i+9]-v[i+17]);
    if(width>2&&width<4&&near(height/width,5.68/.36))out.push(alpha);
  }
  return out;
}
for(const frame of [1650,1710]){
  const a=uprights(front(frame-1)),b=uprights(front(frame));
  assert.equal(a.length,2,'before '+frame);
  assert.equal(b.length,2,'after '+frame);
  assert.ok(Math.abs(a[0]-b[0])<.03);
}
const cover=front(5280);
assert.ok(vertex(cover,-80,0)&&vertex(cover,2000,1080),'cut at 1:28 is exposed');
console.log('Distant trusses and chase transition OK');

// The exit arch obscures the first pair of lamps until the train draws near.
// Test final visibility, even when a light straddles the curved inner lip.
function tunnelCovers(v,i,x,y){
  for(;i+23<v.length;i+=24){
    // The light's own gold centre and cream glint are not occluders.
    if(v[i+2]>.999||v[i+5]<.999||v[i+13]<.999||v[i+21]<.999)continue;
    const ax=v[i]-x,ay=v[i+1]-y,bx=v[i+8]-x,by=v[i+9]-y,cx=v[i+16]-x,cy=v[i+17]-y;
    const a=ax*by-ay*bx,b=bx*cy-by*cx,c=cx*ay-cy*ax;
    if((a>=0&&b>=0&&c>=0||a<=0&&b<=0&&c<=0)&&Math.abs(a+b+c)>1e-5)return true;
  }
  return false;
}
let hidden=0,visible=0;
for(let f=59*60;f<=62.8*60;f++){
  const v=front(f),t=f/60,exit=3.35+8*(64-t),z=exit+12;
  const eye=2.12+.012*Math.sin(2*Math.PI*t);
  const offset=3.11*1060/z;
  const fTurn=Math.max(0,(61-t)/5);
  const turn=fTurn*fTurn*(3-2*fTurn);
  const lean=219*turn*Math.sin((t-47)*.67+.58);
  const center=960+3*Math.sin(3.37*t)+z/(z+16)*lean;
  const shift=(z/(z+16)-exit/(exit+16))*exit/1060;
  for(const side of [-1,1]){
    const expected=center+side*offset;
    let lamp=-1;
    for(let i=0;i+23<v.length;i+=24){
      if(near(v[i],expected)&&near(v[i+8]-v[i],.15*1060/z)&&near(v[i+9],v[i+1])&&
         near(v[i+2]*255,255)&&near(v[i+3]*255,231)&&near(v[i+4]*255,147)){lamp=i;break}
    }
    assert.ok(lamp>=0,'missing bridge lamp at '+f);
    // The last rib has an inner radius of .938 times the bore radius.
    // Ignore only the sub-pixel tolerance at the polygonal edge.
    const d=Math.hypot(side*3.11*exit/z+shift*lean,
                       (eye-8.45)*exit/z-(eye-3.25)+shift*turn*29*Math.sin(t*.79));
    if(Math.abs(d-.938*3.25)<.01)continue;
    const occluded=d>.938*3.25;
    assert.equal(tunnelCovers(v,lamp+24,v[lamp],v[lamp+1]),occluded,'bridge lamp at '+f+' side '+side);
    if(occluded)hidden++;else visible++;
  }
}
assert.ok(hidden&&visible);
console.log('Bridge lamps behind vault:',hidden,'visible through exit:',visible);

// Track the same 8.8 m masts in the portal, cab, broadside and eye shots.
// The eye projection reverses x and only bends y, preserving vertical lengths.
function morningBridge(v,side){
  const poles=[],piers=[];
  for(let i=0;i+47<v.length;i+=24){
    if(v[i]!==v[i+24]||v[i+1]!==v[i+25])continue;
    if(!near(v[i+2]*255,80)||!near(v[i+3]*255,20)||!near(v[i+4]*255,95))continue;
    const x=v[i],dx=v[i+8]-x,dy=v[i+9]-v[i+1];
    const width=side?Math.abs(dx):Math.hypot(dx,dy);
    const height=Math.hypot(v[i+16]-v[i+8],v[i+17]-v[i+9]);
    if(near(height/width,8.8/.16))poles.push(x+dx/2);
    // Measure the tapered stem below the two arms. Its signed scale also
    // tells us whether the entire span was mirrored with the train.
    if(side&&near((v[i+16]-v[i+40])/dx,1.6/1.28)&&near((v[i+16]+v[i+40])/2,x+dx/2))
      piers.push({x:x+dx/2,scale:dx/1.28});
  }
  return {poles,piers};
}
for(const [start,end] of [[3840,3955],[5280,5760]]){
  for(let f=start;f<end;f++){
    const v=front(f);
    assert.ok(morningBridge(v,false).poles.length>=6,'open deck masts at '+f);
    assert.equal(uprights(v).length,0,'night truss on morning bridge at '+f);
  }
}
for(const [start,end,mirror] of [[4020,4800,false],[5940,6134,true]]){
  for(let f=start;f<end;f++){
    const view=front(f);
    const {poles,piers}=morningBridge(mirror?reflected:view,true);
    assert.ok(piers.length>=3,'missing piers at '+f);
    for(const [i,{x,scale}] of piers.entries()){
      assert.equal(scale<0,mirror,'reflection at '+f);
      if(i)assert.ok(near(x-piers[i-1].x,24*scale),'span at '+f);
      // During the pan out of the cab, both shots contribute masts.
      for(const k of [-1,1])
        assert.ok(poles.some(p=>near(p,x+k*3.36*.095*scale)),'mast over pier at '+f);
    }
  }
}
console.log('Open deck, 24 m spans and mirrored mast pairs OK');

// Check painter order against the projected geometry, independently of the
// coach-side test in crossing.h. A roof edge crosses the shaft above the
// 3.48 m mark if the car is farther from the camera than the mast.
let mastFirst=0,carFirst=0;
for(let frame=4800;frame<5280;frame++){
  const v=front(frame),roofs=[],masts=[];
  const point=i=>[v[i],v[i+1]];
  const color=(i,r,g,b)=>Math.abs(v[i+2]*255-r)<.1&&Math.abs(v[i+3]*255-g)<.1&&Math.abs(v[i+4]*255-b)<.1;
  for(let i=0;i+53<v.length;i+=24){
    if(v[i]!==v[i+24]||v[i+1]!==v[i+25])continue;
    // The peach roof is immediately followed by its cream inset.
    if(color(i,255,188,174)&&color(i+48,255,243,204))
      roofs.push({i,corners:[point(i),point(i+8),point(i+16),point(i+40)]});
    if(!color(i,80,20,95))continue;
    const width=Math.hypot(v[i+8]-v[i],v[i+9]-v[i+1]);
    const dx=v[i+16]-v[i+8],dy=v[i+17]-v[i+9];
    if(!near(Math.hypot(dx,dy)/width,8.8/.16))continue;
    masts.push({i,x:(v[i]+v[i+8])/2,y:(v[i+1]+v[i+9])/2,dx,dy});
  }
  assert.equal(roofs.length,5,'coach count at '+frame);
  assert.ok(masts.length>=8,'too few full-size masts at '+frame);
  for(const {i,x,y,dx,dy} of masts){
    const side=([a,b])=>(a-x)*dy-(b-y)*dx;
    for(const {i:car,corners} of roofs){
      for(let j=0;j<4;j++){
        const a=corners[j],b=corners[(j+1)%4];
        const u=side(a),w=side(b);
        if((u<0)===(w<0))continue;
        const s=u/(u-w);
        const level=(a[1]+s*(b[1]-a[1])-y)/dy;
        if(level<0||level>1)continue;
        const closer=level>3.48/8.8;
        assert.equal(i>car,closer,'mast occlusion at '+frame);
        if(closer)carFirst++;else mastFirst++;
      }
    }
  }
}
assert.ok(mastFirst>0&&carFirst>0);
console.log('Mast in front:',carFirst,'coach in front:',mastFirst);

// Lateral bridge shot. Inspect the projected parts in actual paint order.
// Projected bearings and truss nodes must stay together as the camera pans.
let pierCount=0,collectorCount=0;
for(let f=960;f<1440;f++){
  api.frame(f/60,.4,.5,.6);
  api.back();
  const v=vertices,posts=[],seams=[],shoes=[],wheels=[];
  let railY,wireY,farEnd=-1,nearStart=Infinity;
  const s=.615;
  for(let i=0;i+23<v.length;i+=24){
    const x=v[i],y=v[i+1],dx=v[i+8]-x,dy=v[i+17]-v[i+9];
    if(near(dx,2.6)&&near(dy,32)&&near(v[i+9],y)&&x+1.3>=0&&x+1.3<1920)seams.push(x+1.3);
    if(x===0&&dx===1920){
      if(near(dy,5))railY=y;
      if(near(dy,2)&&y>400&&y<460)wireY=y+dy/2;
    }
    if(v[i+16]>=0&&x<1920&&near(dx,0)&&near(v[i+16]-x,70*s)&&near(dy,0)&&near(v[i+9]-y,5*s))
      shoes.push([i,(y+v[i+9])/2]);
    // First triangle of each outer wheel disc, centre and first point on rim.
    if(x>=0&&x<=1920&&near(dx,19*s)&&near(y,v[i+9])&&near(y,588-19*s))wheels.push([i,y+dx]);
    if(dx>10&&dx<13&&near(-dy/dx,5.94/.36)){
      if(dx<11.8)farEnd=i;
      else {posts.push(x+dx/2);nearStart=Math.min(i,nearStart)}
    }
  }
  assert.ok(farEnd>=0&&nearStart<Infinity&&shoes.length&&wheels.length,'missing parts at '+f);
  for(const [i] of shoes.concat(wheels))assert.ok(i>farEnd&&i<nearStart,'truss layering at '+f);
  for(const [,h] of shoes)assert.ok(near(h,wireY),'wire contact at '+f);
  for(const [,h] of wheels)assert.ok(near(h,railY),'wheel contact at '+f);
  collectorCount+=shoes.length;
  const faces=front(f);
  assert.ok(seams.length===2||seams.length===3,'visible supports at '+f);
  const unit=244*s/(4.70-.112),half=3.36;
  const scale=z=>94/(94+z);
  for(const center of seams){
    assert.ok(posts.some(x=>near(x,center)),'pier joint at '+f);
    // Reconstruct this pier from the visible truss joint. Distinguish its
    // horizontal planes by the elevation of the third corner of the quad.
    const offset=(center-960)/scale(-half);
    const y=(h,z)=>784+(railY+unit*(.112-h)-784)*scale(z);
    function face(z,height,width,thirdY,dx=0){
      const left=960+(offset+unit*(dx-width))*scale(z);
      const right=960+(offset+unit*(dx+width))*scale(z);
      for(let j=0;j+47<faces.length;j+=24){
        if(near(faces[j],left)&&near(faces[j+8],right)&&near(faces[j+1],height)&&
           near(faces[j+9],height)&&near(faces[j+17],thirdY))return j;
      }
      return -1;
    }
    const cap=face(-4,y(-1.36,-4),1.57,y(-2.08,-4));
    const underside=face(-4,y(-2.08,-4),1.36,y(-2.08,4));
    const footing=face(4,y(-7.43,4),1.26,y(-7.43,-4));
    const stem=face(-3.49,y(-2.08,-3.49),.75,y(-7.43,-3.49));
    assert.ok(underside>=0&&underside<cap&&cap<stem,'cap underside against shaft at '+f);
    assert.ok(footing>=0&&footing<stem,'footing behind shaft at '+f);
    assert.equal(face(4,y(-1.36,4),1.57,y(-1.36,-4)),-1,'hidden top of cap at '+f);
    for(const k of [-1,1]){
      const far=face(half-.76,y(-.95,half-.76),.33,y(-1.36,half-.76),k*.48);
      const close=face(-half,y(0,-half)+32,.33,y(-1.36,-half),k*.48);
      assert.ok(far>=0&&far<close&&close<cap,'bearing depth at '+f+' side '+k);
    }
    pierCount++;
  }
}
console.log('Bridge frames: 480, pantographs:',collectorCount,'aligned pier caps:',pierCount);
