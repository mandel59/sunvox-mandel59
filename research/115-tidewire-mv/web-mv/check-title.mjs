// Inspect actual logo triangles in the WebAssembly movie before blending.
// A scanline may cross several adjoining triangles, but never the same ink twice.
import {readFile} from 'node:fs/promises';
import {join} from 'node:path';
import assert from 'node:assert/strict';

const wasm=await readFile(join(process.argv[2],'player/scene.wasm'));
const {instance}=await WebAssembly.instantiate(wasm,{env:{
  sin:Math.sin,cos:Math.cos,pow:Math.pow,exp:Math.exp,batch
}});
const api=instance.exports;
let rows,triangles;
function batch(ptr,count){
  const v=new Float32Array(api.memory.buffer,ptr,count*8);
  for(let i=0;i<v.length;i+=24){
    // Only the flat, partially transparent cream shapes. Japanese glyphs
    // use the alpha atlas, and so have nonzero texture coordinates.
    if(v[i+6]!==0||v[i+2]!==1||Math.abs(v[i+3]-243/255)>.0001||
       Math.abs(v[i+4]-.8)>.0001||v[i+5]<=0||v[i+5]>=1)continue;
    triangles++;
    const ymin=Math.min(v[i+1],v[i+9],v[i+17]),ymax=Math.max(v[i+1],v[i+9],v[i+17]);
    for(let row=Math.floor(ymin*2);row<ymax*2;row++){
      const y=(row+.5)/2;
      let lo=Infinity,hi=-Infinity;
      for(let k=0;k<3;k++){
        const a=i+8*k,b=i+8*((k+1)%3);
        const ya=v[a+1],yb=v[b+1];
        if((ya<=y)===(yb<=y))continue;
        const x=v[a]+(y-ya)*(v[b]-v[a])/(yb-ya);
        lo=Math.min(lo,x);hi=Math.max(hi,x);
      }
      if(hi>lo)(rows[row]??=[]).push([lo,hi]);
    }
  }
}
for(const [start,end] of [[3.65,4.36],[7.29,7.83],[108.9,109.86],[113.18,114.31]]){
  let worst=0,frames=0;
  for(let frame=Math.floor(start*60)+1;frame<end*60;frame++){
    rows=[];triangles=0;
    api.frame(frame/60,0,0,0);api.front();
    assert.ok(triangles>200,'Missing logo at '+frame);
    frames++;
    for(const spans of Object.values(rows)){
      spans.sort((a,b)=>a[0]-b[0]);
      let last=-Infinity;
      for(const [lo,hi] of spans){
        worst=Math.max(worst,Math.min(hi,last)-lo);
        last=Math.max(last,hi);
      }
    }
  }
  console.log(start,end,frames,'frames, max overlap in design pixels',worst);
  // Allow less than a hundredth of a pixel for rounding the shared edges.
  if(worst>.01)process.exitCode=1;
}
