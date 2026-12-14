// Regression checks on the projected geometry of the actual Web movie.
import {readFile} from 'node:fs/promises';
import {join} from 'node:path';
import assert from 'node:assert/strict';

const bytes=await readFile(join(process.argv[2],'player','scene.wasm'));
let vertices;
const {instance}=await WebAssembly.instantiate(bytes,{env:{
  sin:Math.sin,cos:Math.cos,pow:Math.pow,exp:Math.exp,
  batch(ptr,count){vertices=new Float32Array(api.memory.buffer,ptr,count*8)}
}});
const api=instance.exports;
function front(frame){
  vertices=null;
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
function uprights(frame){
  const v=front(frame),out=[];
  for(let i=0;i+47<v.length;i+=24){
    const alpha=v[i+5];
    if(alpha<.8||alpha>.95)continue;
    const width=Math.hypot(v[i]-v[i+8],v[i+1]-v[i+9]);
    const height=Math.hypot(v[i+8]-v[i+16],v[i+9]-v[i+17]);
    if(width>2&&width<4&&near(height/width,5.68/.36))out.push(alpha);
  }
  return out;
}
for(const frame of [1650,1710,5520]){
  const a=uprights(frame-1),b=uprights(frame);
  assert.equal(a.length,2,'before '+frame);
  assert.equal(b.length,2,'after '+frame);
  assert.ok(Math.abs(a[0]-b[0])<.03);
}
const cover=front(5280);
assert.ok(vertex(cover,-80,0)&&vertex(cover,2000,1080),'cut at 1:28 is exposed');
console.log('Distant trusses and chase transition OK');
