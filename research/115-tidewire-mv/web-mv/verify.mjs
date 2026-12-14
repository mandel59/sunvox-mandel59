import {createRequire} from 'node:module';
import {pathToFileURL} from 'node:url';
import {join,resolve} from 'node:path';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createHash} from 'node:crypto';
import {preview} from './preview.mjs';

const [out,tools,master]=process.argv.slice(2);
const {chromium}=createRequire(resolve(tools,'package.json'))('playwright');
const folder=resolve(out),dest=folder+'/build/';
const site=await preview(folder);
const edge='C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const b=await chromium.launch({executablePath:process.env.TEST_BROWSER || (fs.existsSync(edge)?edge:undefined),headless:true});
const failure=[];
function listen(p){
  p.setDefaultTimeout(13000);
  p.on('pageerror',e=>failure.push(e.message));
  p.on('console',m=>{if(m.type()==='error')failure.push(m.text().slice(0,300))});
  p.on('response',r=>{if(r.status()>=400)failure.push(r.url())});
}
// Hold only the project download. Verify cancellation, then resume the
// same pending load and check that a long wait does get a notice.
async function checkBuffering(){
 const p=await b.newPage();listen(p);
 let release;
 const gate=new Promise(resolve=>{release=resolve});
 await p.route('**/portal.sunvox',async route=>{await gate;await route.continue()});
 try{
   await p.goto(site.player);
   await p.waitForFunction(()=>ready);
   await p.evaluate(()=>{
     window.notices=[];
     const node=$('status');
     new MutationObserver(()=>{
       if(!node.hidden)notices.push(performance.now()-window.clicked);
     }).observe(node,{attributes:true,attributeFilter:['hidden']});
     document.addEventListener('click',()=>{window.clicked=performance.now()},true);
   });
   await p.locator('#cover').click();
   await p.locator('#play').click();
   await p.evaluate(()=>new Promise(done=>setTimeout(done,waitDelay+80)));
   assert.ok(await p.evaluate(()=>!wanted&&$('status').hidden&&!notices.length));
   await p.locator('#play').click();
   await p.waitForFunction(()=>!$('status').hidden);
   const elapsed=await p.evaluate(()=>notices[0]);
   assert.ok(elapsed>=695);
   release();
   await p.waitForFunction(()=>active&&position>.12);
   assert.ok(await p.evaluate(()=>$('status').hidden));
   await p.locator('#play').click();
   await p.evaluate(()=>{notices.length=0});
   await p.locator('#play').click();
   await p.waitForFunction(()=>active&&position>1);
   assert.ok(await p.evaluate(()=>!notices.length&&$('status').hidden));
   console.log('Buffering: pause cancelled, slow load visible at',Math.round(elapsed),'ms, cached resume hidden');
 }finally{release();await p.close()}
}
try{
 await checkBuffering();
 const page=await b.newPage({viewport:{width:1024,height:865}});
 listen(page);
 await page.goto(site.parent);
 const f=page.frames()[1];
 assert.notEqual(new URL(f.url()).origin,new URL(page.url()).origin);
 await f.waitForFunction(()=>ready||failed);
 assert.ok(await f.evaluate(()=>ready&&embedded&&!failed&&!initialized&&!active));
 await f.locator('#cover').click();
 await f.waitForFunction(()=>position>.45||failed);
 assert.ok(await f.evaluate(()=>active&&initialized&&!failed));
 await f.locator('#play').click();
 await f.locator('#quality').selectOption('1080');
 assert.deepEqual(await f.evaluate(()=>[gl.drawingBufferWidth,gl.drawingBufferHeight]),[1920,1080]);
 await f.locator('#quality').selectOption('auto');
 await f.locator('#seek').focus();
 await page.keyboard.press('End');
 await page.keyboard.press('Home');
 await f.locator('#seek').evaluate(el=>{
   el.value=50.91;el.dispatchEvent(new Event('input'));el.dispatchEvent(new Event('change'));
 });
 assert.ok(await f.evaluate(()=>position===50.91&&!active&&!wanted));
 await f.locator('#play').click();
 await f.waitForFunction(()=>position>51.12||failed);
 await f.locator('#play').click();
 assert.ok(await f.evaluate(()=>position>51&&!active&&!failed));
 await f.locator('#mute').click();assert.equal(await f.locator('#level').inputValue(),'0');
 await f.locator('#mute').click();assert.equal(await f.locator('#level').inputValue(),'0.8');
 console.log('Cross-origin play, pause, 1080p, seek, mute OK');
 if(await f.evaluate(()=>document.fullscreenEnabled)){
   await f.locator('#full').click();await f.waitForFunction(()=>!!document.fullscreenElement);
   await f.locator('#full').click();await f.waitForFunction(()=>!document.fullscreenElement);
   console.log('Fullscreen OK');
 }
 await page.screenshot({path:dest+'embed.png'});
 await page.goto(site.player+'?t=72');
 await page.waitForFunction(()=>ready||failed);
 assert.equal(await page.evaluate(()=>position),72);
 await page.locator('#chapters button').nth(6).click();
 assert.equal(await page.evaluate(()=>position),97);
 await page.locator('#play').click();await page.waitForFunction(()=>position>97.21||failed);
 await page.locator('#play').click();
 assert.ok(await page.evaluate(()=>position>97&&initialized&&!failed));
 // A viewer's blink covers the entire 1:44 cut, including the sun.
 // Check actual composited pixels on both sides, including the chapter jump.
 await page.locator('#chapters button').last().click();
 const windowAt=await page.evaluate(()=>position);
 assert.ok(windowAt>=104&&windowAt<105);
 const light=await page.evaluate(start=>{
   const ctx=new OffscreenCanvas(32,18).getContext('2d',{willReadFrequently:true});
   return [103.85,103.94,103.99,104,104.01,104.08,start].map(at=>{
     paint(at);
     ctx.drawImage(art,0,0,32,18);
     const rgba=ctx.getImageData(0,0,32,18).data;
     const avg=(y,h)=>{
       let sum=0;
       for(let i=y*32*4;i<(y+h)*32*4;i+=4)sum+=(rgba[i]+2*rgba[i+1]+rgba[i+2])/4;
       return sum/(32*h);
     };
     return {top:avg(0,3),middle:avg(8,3),bottom:avg(15,3),all:avg(0,18)};
   });
 },windowAt);
 for(const i of [0,6])assert.ok(light[i].all>55,'eye or window obscured');
 for(const i of [1,5]){
   const {top,middle,bottom}=light[i];
   assert.ok(middle>Math.max(top,bottom)+35,'blink should close from the edges');
 }
 for(const i of [2,3,4])assert.ok(light[i].all<18,'uncovered cut');
 console.log('Blink and window cue OK',light.map(v=>Math.round(v.all)));
 for(const at of [5,11,18,27,34,42,44,47.9,51,64.5,75.3,81.45,92,100.77,106,111.3]){
   await page.evaluate(t=>seek(t,false),at);
   await page.locator('#art').screenshot({path:dest+'at-'+at+'.png'});
   assert.equal(await page.evaluate(()=>gl.getError()),0);
 }
 console.log('All scenes drawn, chapter and query OK');
 const mobile=await b.newPage({viewport:{width:360,height:740},deviceScaleFactor:2,hasTouch:true});
 listen(mobile);await mobile.goto(pathToFileURL(join(folder,'TIDEWIRE-SunVox.html')).href);
 await mobile.waitForFunction(()=>ready||failed);
 assert.ok(await mobile.evaluate(()=>document.documentElement.scrollWidth<=360 && Math.abs(art.width-art.getBoundingClientRect().width*2)<=1));
 await mobile.screenshot({path:dest+'mobile.png',scale:'css'});
 await mobile.tap('#cover');await mobile.waitForFunction(()=>position>.4||failed);
 assert.ok(await mobile.evaluate(()=>active&&!failed));await mobile.close();
 console.log('DPR 2 and touch OK');
 await page.goto(pathToFileURL(join(folder,'TIDEWIRE-iframe.html')).href);
 const offline=page.frames()[1];
 await offline.waitForFunction(()=>ready||failed);await offline.locator('#cover').click();
 await offline.waitForFunction(()=>position>.25||failed);
 assert.ok(await offline.evaluate(()=>active&&!failed));
 await offline.locator('#play').click();
 console.log('Offline embed OK');
 await page.goto(pathToFileURL(join(folder,'TIDEWIRE-SunVox.html')).href);
 const state=()=>page.evaluate(()=>({ready,failed,initialized,position,wanted,active,generated,live:live.size,view:displayTime,notice:$('status').innerText}));
 if(master){
   await page.waitForFunction(()=>ready||failed);
   assert.equal((await state()).ready,true);
   await page.evaluate(()=>{
    const stats=window.stats={times:[],gaps:0,played:[],last:0,rms:[],marks:[],dropouts:0};
    const add=node=>{
     const start=node.start.bind(node),stop=node.stop.bind(node);
     const times=[];
     node.start=(when,skip)=>{times[0]=when;stats.times.push(times);return start(when,skip)};
     node.stop=when=>{if(when!==undefined)times[1]=when;return stop(when)};
    };
    const original=AudioContext.prototype.createBufferSource;
    AudioContext.prototype.createBufferSource=function(){const s=original.call(this);add(s);return s};
   });
   const click=Date.now();
   await page.locator('#cover').click();
   await page.waitForFunction(()=>active||failed);assert.ok((await state()).active);
   console.log('first schedule after',Date.now()-click,'ms');
   await page.evaluate(()=>{
    const tap=context.createAnalyser();master.connect(tap);
    const dat=new Float32Array(tap.fftSize);
    let count=0,started=false;
    function statsTick(){
     if(active){
      count++;
      if(count%12===0){
       tap.getFloatTimeDomainData(dat);
       const p=Math.sqrt(dat.reduce((s,v)=>s+v*v,0)/dat.length);
       stats.rms.push(p);stats.played.push([position,displayTime]);
      }
      if(position<stats.last-.001)stats.gaps++;
      if(position>stats.last&&position-stats.last>.22)stats.marks.push([position,position-stats.last]);
      stats.last=position;started=true;
     }else if(started&&wanted)stats.dropouts++;
     stats.count=count;
     if(!failed&&position<116)requestAnimationFrame(statsTick)
    }
    requestAnimationFrame(statsTick);
   });
   await page.waitForFunction(()=>failed||(!wanted&&position>=116),null,{timeout:155000});
   console.log('real time',Date.now()-click,'ms',await state());
   const scan=await page.evaluate(async()=>{
    let head=0,gap=0;
    for(const [when,end] of stats.times){
      if(!(end>when))throw Error('Missing or invalid buffer end');
      if(head)gap=Math.max(gap,Math.abs(when-head));
      head=end;
    }
    let k=0,peak=0,sum=0;
    const bytes=new Uint8Array(116*44100*6);
    for(const buf of buffers){
      const l=buf.getChannelData(0),r=buf.getChannelData(1);
      for(let i=0;i<Math.min(span,l.length);i++){
       for(let c=0;c<2;c++){
        const v=c?r[i]:l[i],s=Math.round(v*8388607);
        peak=Math.max(peak,Math.abs(v));sum+=v*v;
        bytes[k++]=s;bytes[k++]=s>>8;bytes[k++]=s>>16;
       }
      }
    }
    const digest=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes))).map(v=>v.toString(16).padStart(2,'0')).join('');
    const diff=stats.played.map(([x,y])=>Math.abs(x-y));
    return {digest,peak,rms:Math.sqrt(sum/(k/3)),generated,peakAtDestination:Math.max(...stats.rms),
    chunkCount:stats.times.length,worstGap:gap,dropouts:stats.dropouts,regress:stats.gaps,
    frameCount:stats.count,maxQuantization:Math.max(...diff),slowFrames:stats.marks.slice(0,4),glError:gl.getError()};
   });
   const original=createHash("sha256").update(fs.readFileSync(master).subarray(44)).digest('hex');
   console.log('measured',JSON.stringify(scan),'originalPCM',original);
   fs.writeFileSync(dest+'playthrough.json',JSON.stringify({scan,original},null,2));
   assert.equal(scan.digest,original);assert.ok(scan.peakAtDestination>.01);
   assert.ok(scan.generated===116*44100&&scan.worstGap<.000001&&!scan.glError&&!scan.dropouts);
   await page.click('#play');await page.waitForFunction(()=>active&&position>0&&position<2);await page.click('#play');console.log('replay',await state());
 }
 assert.deepEqual(failure,[]);
}finally{await b.close();site.close()}
