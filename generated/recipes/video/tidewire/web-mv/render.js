const $=id=>document.getElementById(id);
const total=116,rate=44100;
const art=$('art'),quality=$('quality');
const envelope=new Uint8Array(total*200*3);
const gl=art.getContext('webgl2',{alpha:false,antialias:false,depth:false,stencil:false});
let visual=null,api=null,displayTime=5.1;
let measured=null,resizeJob=0;

// The single-file version has no network dependencies. The split build uses
// the same code and reads the three binaries from the player directory.
async function asset(name){
  const el=$(name);
  if(el){
    const b=atob(el.textContent.trim()),bytes=new Uint8Array(b.length);
    for(let i=0;i<b.length;i++)bytes[i]=b.charCodeAt(i);
    el.remove();
    return bytes;
  }
  const response=await fetch(new URL(name,location.href));
  if(!response.ok)throw Error(name+' '+response.status);
  return new Uint8Array(await response.arrayBuffer());
}
function initRenderer(){
  return createPicture(gl,api,titleCells,$('film').textContent.trim());
}
function paint(seconds){
  displayTime=seconds;
  visual?.paint(seconds,envelope,{framebuffer:null,viewport:[0,0,art.width,art.height]},255);
}
function allocate(w,h){
  art.width=w;art.height=h;
  if(gl.drawingBufferWidth!==w||gl.drawingBufferHeight!==h)throw Error('Drawing buffer size');
  paint(displayTime);
  visual.w=w;visual.h=h;
}
function resize(){
  if(!api||!visual||gl.isContextLost())return;
  const box=art.getBoundingClientRect();
  const ratio=window.devicePixelRatio||1;
  const scaled=[box.width*ratio,box.height*ratio];
  if(!box.width||!box.height)return;
  const fixed=Number(quality.value);
  const actual=measured?.every((p,i)=>Math.abs(p-scaled[i])<=1)?measured:scaled.map(n=>Math.max(1,Math.round(n)));
  const [w,h]=fixed?[fixed*16/9,fixed]:actual;
  try{if(visual.w!==w||visual.h!==h)allocate(w,h)}
  catch(err){
    if(gl.isContextLost())return;
    if(w<=960)return problem('画面を描画できません。',err);
    quality.value='540';
    try{allocate(960,540)}catch(e){return problem('画面を描画できません。',e)}
    transient('負荷を抑えるため540pに切り替えました');
  }
  $('mode').textContent=quality.value==='auto'?'自動':quality.value+'p';
  $('dims').textContent=visual.w+'×'+visual.h;
  quality.title='画質　'+$('mode').textContent+'　'+$('dims').textContent;
}
function changed(){
  if(!resizeJob)resizeJob=requestAnimationFrame(()=>{resizeJob=0;resize()});
}
function watchDpr(){
  const mq=matchMedia('(resolution: '+devicePixelRatio+'dppx)');
  mq.addEventListener('change',()=>{watchDpr();changed()},{once:true});
}
async function bootFilm(){
  if(!gl)throw Error('WebGL 2 unavailable');
  const bytes=await asset('scene.wasm');
  api=await WebAssembly.compile(bytes);
  visual=initRenderer();
  resize();
  const ro=new ResizeObserver(([entry])=>{
    const px=entry.devicePixelContentBoxSize?.[0];
    measured=px&&px.inlineSize&&px.blockSize?[px.inlineSize,px.blockSize]:null;changed();
  });
  try{ro.observe(art,{box:'device-pixel-content-box'})}catch{ro.observe(art)}
  watchDpr();window.addEventListener('resize',changed);
  quality.addEventListener('change',resize);
  art.addEventListener('webglcontextlost',e=>{
    e.preventDefault();pause();visual=null;statusText('描画の復帰を待っています');
  });
  art.addEventListener('webglcontextrestored',()=>{
    try{visual=initRenderer();resize();statusText('')}
    catch(err){problem('描画の復帰に失敗しました。',err)}
  });
}
