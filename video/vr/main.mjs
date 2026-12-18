import {defaults,nudge,ranges,label,preset,presets,sizes,setSize,measurements} from "./geometry.mjs";
import {loadFilms,Transport} from "./audio.mjs";
import {graphics} from "./graphics.mjs";
import {diagram,clock} from "./panel.mjs";
import {theater} from "./xr.mjs";
import {playbackPath,startTime,takeSessionMode} from "../routes.js";
import {keepScreenAwake} from "../screen-wake-lock.js";

const $=id=>document.getElementById(id);
const settings={...defaults};
const look={yaw:0,pitch:0};
const sessionMode=takeSessionMode(location,history);
const query=new URLSearchParams(location.search);
const side=query.get("quality")==="1080"?1080:720;
const stage=$("stage"),canvas=$("view");
const gl=canvas.getContext("webgl2",{alpha:false,antialias:false,depth:true,powerPreference:"high-performance"});
let player,vr,display,drawn="",savedLevel=.65,probe=0;
let releaseScreen;
const actions={toggle:"play",rewind:"back",forward:"next",repeat:"loop",mute:"mute",tap:"play",resetAll:"reset"};
const sliderKeys=["height","distance","pitch","yaw","roll","scale"];
const icon=(node,id)=>node.querySelector("use").setAttribute("href","#"+id);
function slider(el,value) {
  el.value=value;
  el.style.setProperty("--fill",100*(el.valueAsNumber-Number(el.min))/(Number(el.max)-Number(el.min))+"%");
}
function notice(message){
  vr?.warn(message);
  $("notice").textContent=message || (player?.wanted && !player.source ? "音声を準備中…" : "");
}
function changed(){
  for(const k of sliderKeys){
    slider($(k),settings[k]);
    $(k+"Val").value=label(settings,k);
    $(k).setAttribute("aria-valuetext",label(settings,k));
  }
  $("heightName").textContent=settings.pitch===90?"前後位置":"上下位置";
  for(const [k,[,angle]] of Object.entries(presets)){
    $(k).setAttribute("aria-pressed",settings.pitch===angle&&!settings.yaw&&!settings.roll&&!settings.height);
  }
  for(const [key,{scale,distance}] of Object.entries(sizes)){
    $(key).setAttribute("aria-pressed",settings.scale===scale && settings.distance===distance);
  }
  const {dimensions,angle}=measurements(settings,player.film.portrait);
  $("dimensions").textContent=dimensions;
  $("angle").textContent=angle;
  diagram($("map"),settings,player.film.portrait);
}
function progress(time){
  slider($("seek"),time);
  $("now").textContent=clock(time);
  $("seek").setAttribute("aria-valuetext",clock(time));
  const chapters=player.film.controls.ui.chapterSet?.items;
  if(chapters){
    const index=chapters.findLastIndex(c=>time>=c.at);
    for(const [i,item] of [...$("chapters").children].entries()){
      if(item.getAttribute("aria-current")!==String(i===index))item.setAttribute("aria-current",i===index);
    }
  }
}
function returnLink(){
  const m=player.film;
  $("regular").href=playbackPath(m,{view:m.view.id,time:player.time,controls:m.controls.ui});
}

// Update the address on a committed selection or seek, never on a draw tick.
function syncLinks(){
  returnLink();
  const m=player.film;
  const url=new URL(playbackPath(m,{
    theater:true,view:m.view.id,time:player.time,controls:m.controls.ui,
  }),location.origin);
  for(const key of ["quality","yaw"])if(query.has(key))url.searchParams.set(key,query.get(key));
  url.hash=location.hash;
  if(url.href!==location.href)history.replaceState(history.state,"",url);
}

function refresh(error=""){
  const m=player.film;
  const playing=player.wanted,busy=playing&&!player.source;
  if(playing&&!busy)releaseScreen??=keepScreenAwake();
  else if(releaseScreen){
    releaseScreen();
    releaseScreen=undefined;
  }
  stage.classList.toggle("playing",playing);
  stage.classList.toggle("busy",busy);
  stage.classList.toggle("scrubbing",!!player.scrub);
  $("title").textContent=m.title;
  $("flat").hidden=!!m.immersive;
  $("surround").hidden=!m.immersive;
  stage.classList.toggle("immersive",!!m.immersive);
  $("recenter").textContent=m.immersive?"立ち位置リセット":"視線に合わせる";
  $("filmHint").textContent=m.immersive?"VR ではグリップで再生バーを開き、右の「立ち位置リセット」で今の頭の位置を中心にできます。正面はヘッドセット側で合わせます。":"トリガーで再生・一時停止。グリップで再生バーを開き、「画面配置」で位置や大きさを調整できます。";
  $("subtitle").textContent=m.subtitle+(sessionMode==="review"?" · 試写":"");
  $("artist").textContent=m.artist;
  $("length").textContent=clock(m.duration);
  $("seek").max=m.duration;
  document.title=m.title+" ｜ Ryusei VR Theater";
  for(const [i,item] of [...$("films").children].entries())item.setAttribute("aria-pressed",player.index===i);
  const w=m.portrait?side:side*16/9, h=m.portrait?side*16/9:side;
  if(canvas.width!==w){canvas.width=w;canvas.height=h;}
  const action=playing?"一時停止":player.time>=m.duration?"もう一度再生":"再生";
  $("toggle").title=action;
  $("tap").setAttribute("aria-label",action+"（映像）");
  $("toggle").setAttribute("aria-label",action);
  icon($("toggle"),playing?"pause":"play");
  slider($("level"),player.volume);
  $("mute").title=player.volume?"ミュート":"ミュート解除";
  $("mute").setAttribute("aria-label",$("mute").title);
  icon($("mute"),player.volume?"volume":"silent");
  $("repeat").setAttribute("aria-pressed",player.repeat);
  bindViews(m.controls);
  bindPanel(m);
  syncLinks();
  progress(player.displayTime);
  changed();
  notice(error);
  drawn="";
  wake();
}
function command(action){
  if(typeof action==="object"){player.control(action.command,action.revision);return;}
  const [key,param]=action.split(":");
  if(player.film.immersive && (Object.hasOwn(presets,key)||Object.hasOwn(sizes,key)||Object.hasOwn(ranges,key)||key==="reset"))return;
  if(vr.placing && (Object.hasOwn(presets,key)||Object.hasOwn(sizes,key)||Object.hasOwn(ranges,key)||key==="reset"))return;
  if (Object.hasOwn(presets,key)){
    vr.useReferenceSeat();
    preset(settings,key);
    changed();
  } else if (Object.hasOwn(sizes,key)){
    setSize(settings,key);
    changed();
  } else if (Object.hasOwn(ranges,key)){
    nudge(settings,key,Number(param));changed();
  } else switch(key){
    case "play":player.wanted?player.pause():player.play();break;
    case "back":player.seek(player.time-5);break;
    case "next":player.seek(player.time+5);break;
    case "seek":player.seek(Number(param)*player.film.duration);break;
    case "loop":player.toggleLoop();break;
    case "movie":player.nextWork();break;
    case "mute":
      if(player.volume){savedLevel=player.volume;player.setVolume(0);}
      else player.setVolume(savedLevel);
      break;
    case "reset":vr.useReferenceSeat();Object.assign(settings,defaults);changed();break;
    case "aim":player.film.immersive?vr.resetPosition():vr.beginPlacement();break;
  }
}
let idle;
function wake(){
  clearTimeout(idle);
  stage.classList.remove("idle");
  if(player?.wanted)idle=setTimeout(()=>stage.classList.add("idle"),3200);
}

// Track selection stays on this work. Keep keyboard focus when the renderer changes.
let viewPort;
function bindViews(port){
  const host=$("views");
  if(viewPort!==port){
    viewPort=port;
    const group=port.picture;
    host.replaceChildren();
    host.hidden=group.tracks.length<2;
    host.setAttribute("aria-label",group.label+"の切り替え");
    for(const track of group.tracks){
      const button=document.createElement("button");
      button.textContent=track.label;
      button.value=track.id;
      button.title=track.actionLabel??track.label;
      button.onclick=()=>player.control({type:"select",group:group.id,tracks:[track.id]});
      host.append(button);
    }
  }
  for(const button of host.children)button.setAttribute("aria-pressed",button.value===port.track.id);
}

// Build the side panel only when a view changes. Keep focus and ray/PC
// selection in sync by updating pressed states on the existing buttons.
let panelFilm, panelIndex, updateChoices=[];
function bindPanel(movie){
  const port=movie.controls;
  const {settings,actions,navigation,chapterSet:nav}=port.ui;
  const changedView=panelFilm!==movie;
  if(changedView||panelIndex!==nav?.id){
    panelIndex=nav?.id;
    bindChapters(movie,navigation,nav,changedView);
  }
  if(!changedView){
    for(const update of updateChoices)update();
    return;
  }
  panelFilm=movie;
  updateChoices=[];
  const host=$("options");
  host.replaceChildren();
  function actionButton(action){
    const b=document.createElement("button");
    b.textContent=action.label;
    b.dataset.action=action.id;
    b.onclick=()=>player.control(action.command);
    return b;
  }
  for(const option of settings){
    const row=document.createElement("div"),title=document.createElement("h2");
    row.className="row";
    title.textContent=option.label;
    row.append(title);
    row.append(...option.actions.map(actionButton));
    const group=document.createElement("div");
    group.className="choices";
    group.setAttribute("role","group");
    group.setAttribute("aria-label",option.label);
    for(const value of option.values){
      const b=document.createElement("button");
      b.value=value.id;
      b.textContent=value.label;
      b.onclick=()=>port.dispatch({type:"set",track:option.track,choice:option.id,value:value.id});
      const update=()=>b.setAttribute("aria-pressed",port.values[option.id]===value.id);
      updateChoices.push(update);
      update();
      group.append(b);
    }
    host.append(row,group);
  }
  host.append(...actions.filter(a=>!a.relatedTo).map(actionButton));
}

function bindChapters(movie,sets,nav,changedView){
  const port=movie.controls;
  const picker=$("chapterSet");
  if(changedView){
    picker.hidden=sets.length<2;
    picker.replaceChildren(...sets.map(n=>new Option(n.label,n.id)));
    picker.onchange=()=>port.dispatch({type:"selectChapterSet",set:picker.value});
  }
  picker.value=nav?.id??"";
  $("chapterHeading").hidden=!nav;
  $("direction").hidden=!movie.immersive;
  $("chapterTitle").textContent=nav?.label??"";
  const toggle=$("chapterToggle");
  toggle.hidden=movie.immersive;
  function expand(visible){
    $("chapters").hidden=!visible;
    toggle.setAttribute("aria-expanded",visible);
    toggle.textContent=visible?"閉じる":"一覧を開く";
  }
  toggle.onclick=()=>expand($("chapters").hidden);
  expand(!!nav&&(movie.immersive||!changedView));
  $("chapterMarks").replaceChildren();
  $("chapters").replaceChildren();
  if(!nav)return;
  for(const item of nav.items){
    const b=document.createElement("button"),time=document.createElement("time");
    time.textContent=clock(item.at);
    b.append(time,item.label);
    b.onclick=()=>port.dispatch({type:"chapter",set:nav.id,id:item.id});
    $("chapters").append(b);
    if(item.at>0){
      const mark=document.createElement("i");
      mark.style.left=100*item.at/movie.duration+"%";
      $("chapterMarks").append(mark);
    }
  }
}
function immersiveControls(){
  const tap=$("tap");
  function turn(yaw,pitch){
    look.yaw=((yaw+180)%360+360)%360-180;
    look.pitch=Math.max(-89.9,Math.min(89.9,pitch));
    $("direction").textContent=Math.round(look.yaw)+"°  /  "+Math.round(look.pitch)+"°";
    for(const [i,b] of [...$("bearings").children].entries()){
      b.setAttribute("aria-pressed",((Math.round(look.yaw/90)+4)%4)===i);
    }
    drawn="";
  }
  for(const [i,title] of ["正面","右","後ろ","左"].entries()){
    const b=document.createElement("button");
    b.textContent=title;
    b.onclick=()=>turn(i*90,0);
    $("bearings").append(b);
  }
  $("forwardView").onclick=()=>turn(0,0);
  // Links to a specific shot initialise the desktop view only. A new
  // XR session still uses the viewer's own seated reference and pose.
  const angle=Number(query.get("yaw"));
  turn(player.film.immersive&&Number.isFinite(angle)?angle:0,0);
  let start,dragged=false;
  tap.onpointerdown=e=>{
    dragged=false;
    if(!player.film.immersive||vr.busy||e.button!==0||!e.isPrimary)return;
    start={x:e.clientX,y:e.clientY,...look};
    tap.setPointerCapture(e.pointerId);
  };
  tap.onpointermove=e=>{
    if(!start||!tap.hasPointerCapture(e.pointerId))return;
    const dx=e.clientX-start.x,dy=e.clientY-start.y;
    if(!dragged&&Math.hypot(dx,dy)<5)return;
    dragged=true;
    turn(start.yaw-dx*133/tap.clientWidth,start.pitch+dy*87/tap.clientHeight);
  };
  tap.onlostpointercapture=()=>{start=null;};
  tap.onclick=e=>{if(!dragged||e.detail===0)command("play");dragged=false;};
}
function controls(){
  // Read the live audio clock even when the user opens a playing film in a new tab.
  for(const event of ["focus","pointerdown","click","contextmenu"])$("regular").addEventListener(event,returnLink);
  for(const [index,m] of player.works.entries()){
    const item=document.createElement("button");
    const thumb=new Image();
    thumb.alt="";
    thumb.src=m.thumbnail;
    const label=document.createElement("span"),sub=document.createElement("small");
    sub.textContent=m.subtitle+"　"+clock(m.duration);
    label.append(m.title,sub);
    item.append(thumb,label);
    item.onclick=()=>player.select(index);
    $("films").append(item);
  }
  for(const [key,[name,angle]] of Object.entries(presets)){
    const b=document.createElement("button");
    b.id=key;
    b.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><g transform="rotate('+(-angle)+' 12 12)"><path d="M19 4v16" stroke-width="3"/><path d="M5 12 16 6M5 12l11 6" opacity=".5"/><circle cx="5" cy="12" r="2"/></g></svg>'+name;
    b.onclick=()=>command(key);
    $("presets").append(b);
  }
  for(const [key,{name,scale,distance}] of Object.entries(sizes)){
    const b=document.createElement("button");
    b.id=key;
    b.textContent=name;
    b.title=name+"　"+scale+"% / "+distance+" m";
    b.onclick=()=>command(key);
    $("sizes").append(b);
  }
  for(const k of sliderKeys){
    const [name,min,max,step]=ranges[k];
    const el=document.createElement("label");
    el.htmlFor=k;
    el.innerHTML='<span class="row"><span id="'+k+'Name">'+name+'</span><output id="'+k+'Val" for="'+k+'"></output></span><input type="range" id="'+k+'" min="'+min+'" max="'+max+'" step="'+step+'" aria-labelledby="'+k+'Name">';
    $("sliders").append(el);
    if(k==="pitch" || k==="yaw" || k==="roll")$(k).step=.1;
    $(k).oninput=()=>{settings[k]=$(k).valueAsNumber;changed();};
    $(k).ondblclick=()=>{settings[k]=defaults[k];changed();};
  }
  for(const [id,action] of Object.entries(actions))$(id).onclick=()=>command(action);
  immersiveControls();
  $("level").oninput=()=>player.setVolume($("level").valueAsNumber);
  const seek=$("seek");
  let drag,pointer;
  seek.onpointerdown=e=>{
    if(e.button!==0||!e.isPrimary||player.scrub){e.preventDefault();return;}
    pointer=e.pointerId;
    seek.setPointerCapture(pointer);
    drag=player.beginScrub();
  };
  seek.oninput=()=>{
    if(drag)player.moveScrub(drag,seek.valueAsNumber);
    else player.seek(seek.valueAsNumber);
  };
  seek.onpointercancel=seek.onlostpointercapture=e=>{
    if(e.pointerId!==pointer)return;
    player.endScrub(drag,e.type!=="pointercancel");
    drag=pointer=null;
  };
  stage.onpointermove=stage.onfocusin=wake;
  stage.onpointerdown=wake;
  $("help").onclick=()=>$("guide").showModal();
  for(const m of player.works){
    $("works").append(m.title+" / "+m.subtitle+"　"+m.artist,document.createElement("br"));
  }
  $("about").onclick=()=>$("credits").showModal();
  for (const file of ["LICENSE","sundog","libflac","tremor"]) {
    const a=document.createElement("a");
    a.href="/sunvox_lib/sunvox_lib/docs/license/"+file+".txt";
    a.textContent=file==="LICENSE"?"SunVox Lib":file;
    a.target="_blank";
    $("licenses").append(a);
  }
  $("expand").hidden=!document.fullscreenEnabled;
  $("expand").onclick=async()=>{
    try{if(document.fullscreenElement)await document.exitFullscreen();else await stage.requestFullscreen();}
    catch{notice("全画面を利用できません。");}
  };
  window.addEventListener("keydown",e=>{
    if(e.key==="Escape" && vr.placing && !document.querySelector("dialog[open]")){
      vr.cancelPlacement();
      return;
    }
    if(e.altKey||e.ctrlKey||e.metaKey||e.target.closest("dialog,input,select")||e.code==="Space"&&e.target.closest("button"))return;
    if(e.code==="KeyC"&&e.repeat)return;
    const action={Space:"play",KeyK:"play",KeyC:"aim",KeyM:"mute",ArrowUp:"height:1",ArrowDown:"height:-1",ArrowLeft:"back",ArrowRight:"next"}[e.code];
    if(action){e.preventDefault();command(action);wake();}
  });
  $("check").onclick=detect;
  $("enter").onclick=()=>vr.live?vr.exit():vr.enter();
  $("recenter").onclick=()=>command("aim");
  $("confirm").onclick=()=>vr.confirmPlacement();
  $("cancel").onclick=()=>vr.cancelPlacement();
  navigator.xr?.addEventListener("devicechange",detect);
  window.addEventListener("pagehide",()=>{player.pause();vr.exit();});
}

function mode(value){
  const placing=value==="placing", live=value==="live"||placing;
  if(value==="starting")notice("");
  $("check").hidden=value!=="page";
  $("enter").disabled=value==="starting";
  $("enter").querySelector("span").textContent=live?"VR を終了":value==="starting"?"準備中…":"VR で見る";
  $("recenter").hidden=!live||placing;
  for(const control of document.querySelectorAll("#forwardView,#bearings button"))control.disabled=live;
  $("placement").hidden=!placing;
  for(const control of document.querySelectorAll("#resetAll,#presets button,#sizes button,#sliders input"))control.disabled=placing;
  if(value==="page"){drawn="";detect();}
}
async function detect(){
  if(vr?.busy)return;
  const n=++probe;
  $("enter").disabled=true;
  const status=$("check").querySelector("span");
  status.textContent="接続を確認中";
  const timer=setTimeout(()=>{
    if(n===probe&&!vr?.busy)status.textContent="VR の応答待ち";
  },5000);
  let supported=false;
  try{supported=await navigator.xr?.isSessionSupported("immersive-vr");} catch{}
  clearTimeout(timer);
  if(n!==probe||vr?.busy)return;
  status.textContent=supported?"VR 接続可能":navigator.xr?"VR 未接続":"WebXR 非対応";
  $("check").classList.toggle("ready",!!supported);
  $("enter").disabled=!supported || !display || gl.isContextLost();
}

function desktop(){
  if(display && !gl.isContextLost()){
    const t=player.displayTime;
    const key=player.index+"/"+Math.floor(t*60);
    if(key!==drawn){
      if(!vr.live)display.desktop(player.frameTime(t),look,player.epoch);
      progress(t);
      drawn=key;
    }
  }
  requestAnimationFrame(desktop);
}

async function start(){
  if(!gl)throw Error("WebGL 2 が必要です。");
  const works=await loadFilms(__VR_FILMS__);
  display=graphics(gl,side);
  player=new Transport(works,refresh,movie=>display.activate(movie),{query,prefer3D:true,sessionMode});
  vr=theater({gl,player,settings,graphics:()=>display,changed,command,mode,notice});
  canvas.addEventListener("webglcontextlost",e=>{
    e.preventDefault();
    display?.dispose();
    display=null;
    if(vr.live)vr.exit();
    player.pause();
    notice("描画を復元中…");
  });
  canvas.addEventListener("webglcontextrestored",async()=>{
    try{
      const restored=graphics(gl,side);
      await restored.activate(player.film);
      if(gl.isContextLost()){restored.dispose();return;}
      display=restored;
      refresh();
      detect();
    }catch{notice("描画を復元できませんでした。");}
  });
  await display.activate(player.film);
  controls();
  const time=startTime(query,player.film.duration);
  if(time>0)player.seek(time);
  else refresh();
  desktop();
  detect();
}
start().catch(e=>{console.error(e);notice("準備できませんでした。"+e.message);});
