const player=$('player'),timeline=$('seek'),play=$('play'),cover=$('cover');
const embedded=window.self!==window.top||new URLSearchParams(location.search).has('embed');
document.body.classList.toggle('embed',embedded);
const cues=[[0,'雨の車窓'],[10,'潮待ち駅'],[25,'夜の鉄橋'],[44,'潮待隧道'],[72,'朝の海'],[81,'追走'],[97,'クジラの瞳'],[104.2,'帰りの窓']];
const clock=s=>Math.floor(s/60)+':'+String(Math.floor(s%60)).padStart(2,'0');
const clamp=t=>Math.max(0,Math.min(total,t));
const initial=Number(new URLSearchParams(location.search).get('t'));
let position=Number.isFinite(initial)?clamp(initial):0;
let context,master,worker,workerURL,initialized=false,primed=false,ready=false,failed=false;
let active=false,wanted=false,scrubbing=false,resumeSeek=false;
let generated=0,requestEnd=0,startFrame=0,origin=0,nextIndex=0,raf=0,lastFrame=-1;
let savedVolume=.8,idle,toast;
const buffers=[],live=new Set(),span=128*441;
const chapters=cues.map(([t,name])=>{
  const b=document.createElement('button');
  b.innerHTML='<time>'+clock(t)+'</time><span>'+name+'</span>';
  b.onclick=()=>seek(t);
  $('chapters').append(b);
  if(t>0){
    const mark=document.createElement('i');mark.style.left=(t/total*100)+'%';$('marks').append(mark);
  }
  return b;
});
const waitDelay=700;
let waitTimer=null,waitText='';
function statusText(text){
  clearTimeout(waitTimer);
  waitTimer=null;
  waitText='';
  $('status').textContent=text;$('status').hidden=!text;
}
// Only delay the notice. Progress updates share the original deadline.
function buffering(text){
  if(!$('status').hidden){
    if($('status').textContent!==text)statusText(text);
    return;
  }
  waitText=text;
  waitTimer??=setTimeout(()=>statusText(waitText),waitDelay);
}
function transient(text){
  clearTimeout(toast);$('toast').textContent=text;$('toast').hidden=false;
  toast=setTimeout(()=>{$('toast').hidden=true},2500);
}
function stopSources(){
  for(const s of live){s.onended=null;s.stop();s.disconnect()}
  live.clear();active=false;
}
function problem(message,e){
  console.error(e);failed=true;wanted=false;stopSources();cancelAnimationFrame(raf);
  worker?.terminate();worker=null;
  if(workerURL)URL.revokeObjectURL(workerURL);
  statusText(message+' ページを開き直してください。');
  for(const el of document.querySelectorAll('#transport button,#transport input,#chapters button,#cover'))el.disabled=true;
  cover.hidden=true;player.classList.remove('idle');
}
function wake(){
  player.classList.remove('idle');clearTimeout(idle);
  if(active&&!scrubbing)idle=setTimeout(()=>{
    if(active&&!scrubbing&&!$('transport').matches(':focus-within:has(:focus-visible)'))player.classList.add('idle');
  },2200);
}
function controls(){
  const label=wanted?'一時停止':position>=total?'もう一度再生':'再生';
  play.setAttribute('aria-label',label);play.title=label+'（Space）';
  $('playIcon').setAttribute('href',wanted?'#pauseIcon':position>=total?'#repeatIcon':'#startIcon');
  cover.hidden=failed||wanted||scrubbing||(position>0&&position<total);
  $('headline').textContent=position>=total?'もう一度再生':'MVを再生';
  player.classList.toggle('playing',active);
  wake();
}
let cueIndex=-1;
function showPosition(t,force=false){
  const f=Math.min(6959,Math.floor(t*60+.000001));
  if(force||lastFrame!==f){paint(f/60);lastFrame=f}
  timeline.value=t;
  timeline.style.setProperty('--at',t/total*100+'%');
  $('time').textContent=clock(t);
  timeline.setAttribute('aria-valuetext',clock(t)+' / 1:56');
  const n=cues.findLastIndex(([at])=>t>=at);
  if(n!==cueIndex){
    cueIndex=n;chapters.forEach((b,i)=>b.setAttribute('aria-current',String(i===n)));
    $('scene').textContent=cues[n][1];
  }
}
function volume(v){
  v=Math.min(1,Math.max(0,v));
  $('level').value=v;$('level').style.setProperty('--at',v*100+'%');
  if(v>0)savedVolume=v;
  if(master)master.gain.setTargetAtTime(v,context.currentTime,.008);
  $('soundIcon').setAttribute('href',v===0?'#muteIcon':'#volumeIcon');
  $('mute').setAttribute('aria-label',v===0?'ミュート解除':'ミュート');
}
function mute(){volume(Number($('level').value)===0?savedVolume:0)}
// Each buffer begins on an exact project-frame boundary. Schedule against
// a common epoch, independent of DOM timers, render duration and display fps.
function queueBuffers(){
  while(nextIndex<buffers.length){
    const buffer=buffers[nextIndex],at=nextIndex*span;
    const skip=Math.max(0,startFrame-at);
    const s=context.createBufferSource();s.buffer=buffer;s.connect(master);
    live.add(s);
    // The right edge is exclusive. Leave the extra interpolation samples
    // in the buffer, but never mix them with the next source.
    const end=Math.min(at+span,total*rate);
    // A background tab may receive no animation frames. Refill the queue
    // from completed audio slices, keeping the same sample-accurate clock.
    s.onended=()=>{
      live.delete(s);s.disconnect();
      if(end===total*rate)finish();
      else requestAudio();
    };
    s.start(origin+(at+skip-startFrame)/rate,skip/rate);
    s.stop(origin+(end-startFrame)/rate);
    nextIndex++;
  }
}
function requestAudio(force=false){
  if(!worker)return;
  const target=Math.min(total*rate,Math.ceil((audiblePosition()+6)*rate));
  if(force||target>requestEnd+rate*2||target===total*rate&&target>requestEnd){
    requestEnd=target;worker.postMessage({kind:'until',frame:target});
  }
}
function beginWhenReady(){
  if(!wanted||failed||active||!ready||scrubbing)return;
  if(!primed)return buffering('SunVox を準備中…');
  if(generated<Math.min(total*rate,Math.ceil((position+.7)*rate))){
    const progress=position>=1&&generated/rate<position?'　'+clock(generated/rate)+' / '+clock(position):'…';
    buffering('SunVox で音を準備中'+progress);
    return;
  }
  statusText('');
  startFrame=Math.min(total*rate-1,Math.round(position*rate));
  nextIndex=Math.floor(startFrame/span);
  origin=Math.ceil((context.currentTime+.048)*context.sampleRate)/context.sampleRate;
  queueBuffers();active=true;controls();showPosition(position,true);
  cancelAnimationFrame(raf);
  if(!document.hidden)raf=requestAnimationFrame(tick);
}
function receive({data:m}){
  if(failed)return;
  if(m.kind==='error')return problem('楽曲を読み込めません。',m.message);
  if(m.kind==='ready'){
    initialized=true;
    if(workerURL){URL.revokeObjectURL(workerURL);workerURL=null}
    return;
  }
  if(m.kind!=='block')return;
  if(m.start!==generated||!initialized)return problem('音声の順序が一致しません。',m.start);
  const buffer=context.createBuffer(2,m.left.length,rate);
  buffer.copyToChannel(m.left,0);buffer.copyToChannel(m.right,1);
  envelope.set(m.control,Math.round(m.start*200/rate)*3);
  const exhausted=active&&context.currentTime>=origin+(generated-startFrame)/rate;
  buffers.push(buffer);generated+=m.frames;
  if(exhausted){
    position=m.start/rate;stopSources();
  }
  if(active)queueBuffers();else beginWhenReady();
  if(generated===rate*total){worker?.terminate();worker=null}
}
let starting;
async function loadSound(){
  const [binary,project]=await Promise.all([asset('sunvox.wasm'),asset('portal.sunvox')]);
  if($('sound-worker.js')){
    const script=await asset('sound-worker.js');
    workerURL=URL.createObjectURL(new Blob([script],{type:'text/javascript'}));
  }
  worker=new Worker(workerURL||new URL('sound-worker.js',location.href));
  worker.onerror=e=>problem('SunVox を起動できません。',e.message);
  worker.onmessage=receive;
  worker.postMessage({kind:'init',binary,project},[binary.buffer,project.buffer]);
  requestAudio(true);
}
function outputClock(){
  const stamp=context.getOutputTimestamp?.();
  const now=performance.now();
  if(stamp&&stamp.performanceTime>0&&now-stamp.performanceTime<250)
    return Math.min(context.currentTime,stamp.contextTime+(now-stamp.performanceTime)*.001);
  return context.currentTime-(context.outputLatency||0)-(context.baseLatency||0);
}
function audiblePosition(){
  if(!active)return position;
  return Math.min(generated/rate,Math.max(position,startFrame/rate+Math.max(0,outputClock()-origin)));
}
function finish(){
  cancelAnimationFrame(raf);
  stopSources();wanted=false;position=total;
  if(!document.hidden)showPosition(total);
  controls();
}
function tick(){
  if(!active)return;
  position=audiblePosition();
  if(position>=total)return finish();
  if(position>=generated/rate){
    stopSources();controls();beginWhenReady();return;
  }
  showPosition(position);raf=requestAnimationFrame(tick);
}
async function start(){
  if(!ready||failed)return;
  if(position>=total)position=0;
  wanted=true;controls();buffering('SunVox を準備中…');
  try{
    if(!context){
      context=new AudioContext({latencyHint:'interactive'});
      master=context.createGain();master.gain.value=Number($('level').value);
      master.connect(context.destination);
    }
    const resumed=context.resume();
    starting??=loadSound();
    await Promise.all([resumed,starting]);
    primed=context.state==='running';
    if(!primed){pause();transient('もう一度、再生を押してください');return}
    if(wanted){requestAudio(true);beginWhenReady()}
  }catch(e){problem('音声を開始できません。',e)}
}
function pause(){
  position=audiblePosition();wanted=false;resumeSeek=false;
  stopSources();cancelAnimationFrame(raf);statusText('');controls();
}
function toggle(){if(wanted)pause();else start()}
function seek(t,keep=wanted){
  if(!ready||failed)return;
  stopSources();cancelAnimationFrame(raf);statusText('');
  position=clamp(t);wanted=keep&&position<total;
  showPosition(position,true);controls();
  if(wanted){requestAudio(true);beginWhenReady()}
}
function scrub(){
  if(scrubbing||failed||!ready)return;
  resumeSeek=wanted;scrubbing=true;wanted=false;stopSources();cancelAnimationFrame(raf);
  controls();statusText('');
}
function completeSeek(){
  if(!scrubbing)return;
  scrubbing=false;
  seek(Number(timeline.value),resumeSeek);
}
function updateFull(){
  $('bigIcon').setAttribute('href',document.fullscreenElement?'#contractIcon':'#expandIcon');
  $('full').setAttribute('aria-label',document.fullscreenElement?'全画面を終了':'全画面');
  changed();wake();
}
async function fullscreen(){
  try{
    if(document.fullscreenElement)await document.exitFullscreen();
    else await player.requestFullscreen();
  }catch{transient('この表示では全画面を利用できません')}
}
timeline.addEventListener('pointerdown',scrub);
timeline.addEventListener('input',()=>{scrub();showPosition(Number(timeline.value),true)});
for(const event of ['pointerup','pointercancel','change','blur'])timeline.addEventListener(event,completeSeek);
$('level').oninput=e=>volume(Number(e.target.value));$('mute').onclick=mute;
art.onclick=()=>{if(player.classList.contains('idle')&&matchMedia('(pointer:coarse)').matches)wake();else toggle()};
play.onclick=cover.onclick=toggle;
$('full').hidden=!document.fullscreenEnabled;$('full').onclick=fullscreen;
document.addEventListener('fullscreenchange',updateFull);
player.addEventListener('pointermove',wake);
player.addEventListener('focusin',wake);
document.addEventListener('keydown',e=>{
  if(e.altKey||e.ctrlKey||e.metaKey||$('credits').open||e.target.matches('input,select,summary'))return;
  if(e.code==='Space'&&!e.target.matches('button')){e.preventDefault();toggle()}
  if(e.code==='ArrowRight'||e.code==='ArrowLeft'){e.preventDefault();seek(position+(e.code==='ArrowLeft'?-5:5))}
  if(e.code==='KeyM')mute();
  if(e.code==='KeyF'&&document.fullscreenEnabled)fullscreen();
});
document.addEventListener('visibilitychange',()=>{
  cancelAnimationFrame(raf);
  if(document.hidden||!ready||failed)return;
  if(active)tick();
  else showPosition(position,true);
});
$('info').onclick=()=>$('credits').showModal();
$('close').onclick=()=>$('credits').close();
volume(.8);
buffering('映像を準備中…');
bootFilm().then(()=>{
  ready=true;statusText('');controls();
  if(position>0)showPosition(position,true);
  else{chapters[0].setAttribute('aria-current','true');$('scene').textContent=cues[0][1]}
  $('play').disabled=false;timeline.disabled=false;cover.disabled=false;
}).catch(e=>problem('WebGL 2 で映像を開けません。',e));
