import {readFile,writeFile,mkdir} from 'node:fs/promises';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {resolve,join} from 'node:path';
import {createServer} from 'node:http';
import {createRequire} from 'node:module';
import {once} from 'node:events';
import assert from 'node:assert/strict';
import {gzipSync} from 'node:zlib';
import {existsSync} from 'node:fs';

const here=fileURLToPath(new URL('.',import.meta.url));
const out=resolve(process.argv[2] ?? 'preview');
const [template,glsl,host]=await Promise.all(['player.html','../print.frag','host.html'].map(p=>readFile(join(here,p),'utf8')));
const fs=glsl.replace('#version 330','#version 300 es\nprecision highp float;\nprecision highp int;\nuniform sampler2D land;')
 .replace('if(stage.x<.5)result=vec4(skyPrint(p),1);',
 'if(stage.x<.5){vec4 c=texture(land,uv);result=vec4(mix(skyPrint(p),c.rgb,c.a),1.);}');
assert.ok(fs.includes('texture(land,uv)'));
// Preserve the original blur scale when the source textures change size.
// The main image stays at native resolution while glow has a wider kernel.
const scaled=fs.replace('0.85+z).rgb','max(0.,0.85+z+view.z)).rgb')
 .replace('/res,1.).rgb','/res,max(0.,1.+view.z)).rgb')
 .replace('4.+lod).rgb','max(0.,5.+view.z)).rgb')
 .replace('6.+lod).rgb','max(0.,7.+view.z)).rgb');
assert.equal(scaled.match(/view\.z/g)?.length,4);
const player=template.replace('__FRAGMENT__',scaled);
const esc=s=>s.replaceAll('&','&amp;').replaceAll('"','&quot;').replaceAll('<','&lt;').replaceAll('>','&gt;');
const standalone=host.replace('__FRAME__','srcdoc="'+esc(player)+'"');
await mkdir(out,{recursive:true});
await Promise.all([writeFile(join(out,'TIDEWIRE-Web.html'),standalone),writeFile(join(out,'player.html'),player)]);
console.log('player bytes',Buffer.byteLength(player),'gzip',gzipSync(player).byteLength,'standalone',Buffer.byteLength(standalone));
if(!process.argv[3])process.exit(0);

const {chromium}=createRequire(join(resolve(process.argv[3]),'package.json'))('playwright');
const local=async handler=>{
 const s=createServer(handler);s.listen(0,'127.0.0.1');await once(s,'listening');
 return {s,url:'http://127.0.0.1:'+s.address().port};
};
const reply=(res,body,h={})=>{res.writeHead(200,{'Content-Type':'text/html; charset=utf-8',...h});res.end(body)};
const parent=await local((req,res)=>reply(res,host.replace('__FRAME__','src="'+child.url+'/player/"'),req.url==='/isolated'?{
 'Cross-Origin-Opener-Policy':'same-origin','Cross-Origin-Embedder-Policy':'require-corp'}:{}));
const child=await local((req,res)=>reply(res,player,{
 'Content-Security-Policy':'frame-ancestors '+parent.url,
 'Cross-Origin-Opener-Policy':'same-origin','Cross-Origin-Embedder-Policy':'require-corp',
 'Cross-Origin-Resource-Policy':'cross-origin'
}));
const denied=await local((req,res)=>reply(res,host.replace('__FRAME__','src="'+child.url+'/player/"')));
let browser;
try{
 const edge='C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
 browser=await chromium.launch({executablePath:process.env.TEST_BROWSER || (existsSync(edge)?edge:undefined),headless:true});
 console.log('Browser',browser.version());
 const page=await browser.newPage({viewport:{width:1120,height:950}});
 page.setDefaultTimeout(7500);
 const unexpected=[];
 page.on('pageerror',e=>{console.warn('page error',String(e));unexpected.push(e.message)});
 page.on('console',m=>{if(['error','warning'].includes(m.type)) console.warn(m.text().slice(0,380))});
 for (const mode of ['normal','isolated','file']) {
   await page.goto(mode==='file'?pathToFileURL(join(out,'TIDEWIRE-Web.html')).href:parent.url+'/'+mode);
   if(mode!=='file'){
     assert.equal(await page.evaluate(()=>window.crossOriginIsolated),mode==='isolated');
     assert.notEqual(new URL(page.url()).origin,new URL(page.frames()[1].url()).origin);
   }
   const frame=page.frameLocator('iframe');
   await frame.locator('#art').waitFor();
   const childFrame=page.frames()[1];
   const check=()=>childFrame.evaluate(()=>({ready:valid,gl:!!gl,isolated:crossOriginIsolated,full:document.fullscreenEnabled,time:pos,day,playing,fit:document.documentElement.scrollWidth<=innerWidth&&document.documentElement.scrollHeight<=innerHeight}));
   const init=await check();console.log(mode,JSON.stringify(init));
   assert.ok(init.ready&&init.fit);
   if(mode==='normal')assert.equal(init.isolated,false);
   assert.equal(await childFrame.locator('audio,video').count(),0);
   const resolution=async expected=>{
     const info=await childFrame.evaluate(()=>{
       const a=art.getBoundingClientRect();
       const d=window.devicePixelRatio;
       const targets=[art,edge,paper].map(c=>[c.width,c.height]);
       const vp=Array.from(gl.getParameter(gl.VIEWPORT));
       return {targets,buffer:[gl.drawingBufferWidth,gl.drawingBufferHeight],vp,expected:[Math.round(a.width*d),Math.round(a.height*d)],status:$('dimensions').textContent};
     });
     const size=expected??info.expected;
     for(const k of info.targets)assert.deepEqual(k,info.buffer);
     assert.deepEqual(info.vp,[0,0,...info.buffer]);
     assert.equal(info.status,info.buffer.join('×'));
     assert.ok(size.every((v,i)=>Math.abs(v-info.buffer[i])<=(expected?0:1)),JSON.stringify(info));
     return info.buffer;
   };
   const select=async v=>frame.locator('#quality').selectOption(v);
   const autoSize=await resolution();
   await select('1080');await resolution([1920,1080]);
   assert.equal((await check()).time,0);
   console.log(mode,'auto',autoSize.join('x'),'fixed 1920x1080');
   if(mode==='normal'){
     await select('720');await resolution([1280,720]);await select('540');await resolution([960,540]);
   }
   await select('auto');await resolution();
   if(mode==='normal'){
     await page.screenshot({path:join(out,'night.png')});
     await frame.locator('#go').click();
     await childFrame.waitForFunction(()=>pos>.06);
     await select('1080');await resolution([1920,1080]);
     assert.ok((await check()).playing);
     await select('auto');
     await frame.locator('#go').click();
     const paused=await check();assert.ok(!paused.playing&&paused.time>0);
   }
   await frame.locator('#dawn').click();
   await frame.locator('#pos').focus();
   await page.keyboard.press('End');
   const sought=await check();assert.ok(sought.day===1&&sought.time>3.98&&!sought.playing);
   await frame.locator('#moon').click();assert.equal((await check()).time,sought.time);
   await frame.locator('#dawn').click();
   if(mode==='normal'){
     await page.screenshot({path:join(out,'dawn.png')});
     await select('1080');await resolution([1920,1080]);
     assert.equal((await check()).time,sought.time);assert.equal((await check()).day,1);
     if(init.full){
       await frame.locator('#full').click();
       await childFrame.waitForFunction(()=>!!document.fullscreenElement);
       await resolution([1920,1080]);
       await frame.locator('#full').click();
       await childFrame.waitForFunction(()=>!document.fullscreenElement);
       console.log('fullscreen enter / exit OK');
     }
     await select('auto');
     await page.setViewportSize({width:360,height:780});
     await childFrame.waitForFunction(()=>art.width<500);await resolution();
     assert.ok((await check()).fit);
     await page.screenshot({path:join(out,'small.png')});
     await page.setViewportSize({width:320,height:690});
     assert.ok((await check()).fit);
     await page.setViewportSize({width:1120,height:950});
   }
 }
 for(const dpr of [1.25,2,3]){
   const dense=await browser.newPage({viewport:{width:1000,height:850},deviceScaleFactor:dpr});
   dense.setDefaultTimeout(12500);
   await dense.goto(parent.url+'/normal');
   const cf=dense.frames()[1];
   await cf.waitForFunction(()=>valid);
   const size=await cf.evaluate(()=>{
     const rect=art.getBoundingClientRect();
     return [[rect.width,rect.height],[art.width,art.height],[gl.drawingBufferWidth,gl.drawingBufferHeight],[edge.width,edge.height],[paper.width,paper.height]];
   });
   assert.ok(size[0].every((v,k)=>Math.abs(v*dpr-size[1][k])<=1.1));
   for(let j=2;j<size.length;j++)assert.deepEqual(size[1],size[j]);
   console.log('DPR',dpr,'CSS',size[0].join('x'),'backing',size[1].join('x'));
   if(dpr===2){
     await dense.frameLocator('iframe').locator('#dawn').click();
     await dense.frameLocator('iframe').locator('#pos').focus();await dense.keyboard.press('End');
     await dense.screenshot({path:join(out,'density2.png'),scale:'css'});
   }
   await dense.close();
 }
 assert.deepEqual(unexpected,[]);
 const blocked=page.waitForEvent('console',m=>/frame-ancestors/i.test(m.text()));
 await page.goto(denied.url);await blocked;
 assert.equal(await page.frameLocator('iframe').locator('#art').count(),0);
 console.log('Blocked unlisted origin as expected');
 const reduced=await browser.newPage();await reduced.addInitScript(()=>{HTMLCanvasElement.prototype.getContext=new Proxy(HTMLCanvasElement.prototype.getContext,{apply(fn,obj,args){return args[0]==='webgl2'?null:Reflect.apply(fn,obj,args)}})});
 await reduced.goto(child.url);assert.ok(await reduced.locator('#notice').isVisible());assert.ok(await reduced.locator('#go').isDisabled());
 console.log('WebGL disabled notice OK');
}finally{
 await browser?.close();for(const endpoint of [parent,child,denied])endpoint.s.close();
}
