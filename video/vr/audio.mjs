import { SceneControls } from "../scene-controls.ts";
import { loadScene } from "../scene-runtime.mjs";
import { SceneAudio } from "../scene-audio.mjs";
import { SceneSources } from "../scene-sources.mjs";

export async function loadFilms(works) {
  if (!works.length) throw Error("上映できる作品がありません。");
  return Promise.all(works.map(async work => {
    const scene = await loadScene(work.sceneURL);
    const { id, duration, thumbnail } = scene.film;
    if (id !== work.slug || duration !== work.duration || !/^[\w-]+\.webp$/.test(thumbnail)) {
      throw Error("上映作品と映像の情報が一致しません。");
    }
    return { ...work, scene, thumbnail: new URL(thumbnail, scene.url).pathname };
  }));
}

// Prefer a real work ID. Older links name a presentation instead of its owner.
function initialSelection(works,query){
  const film=query.get("film");
  const index=works.findIndex(work=>work.slug===film);
  if(index>=0||!film)return {index:Math.max(0,index),source:query.get("view")};
  for(const [i,work] of works.entries()){
    const view=work.scene.film.views.find((v,n)=>v.aliases?.includes(film)||
      (v.route??(n?work.slug+"-"+v.id:null))===film);
    if(view)return {index:i,source:view.id};
  }
  return {index:0};
}

function presentation(work,source){
  const view=work.scene.film.views.find(v=>v.id===source);
  if(!view)throw Error("Unknown presentation");
  return {...work,view,portrait:view.aspect[0]<view.aspect[1],
    stereo:view.mode==="stage",immersive:view.mode==="world"};
}

export class Transport extends SceneAudio {
  constructor(works,change,activate,{query=new URLSearchParams(),prefer3D=false,sessionMode="view"}={}) {
    const {index,source}=initialSelection(works,query);
    super(works[index].scene,change,.65);
    this.sources=new SceneSources();
    this.open=this.sources.open;
    this.activate=activate;
    this.sessionMode=sessionMode;
    this.selection=0;
    this.index=index;
    this.works=works.map((work,i)=>{
      // Resolve the initial track once per work, before applying track-specific link options.
      const film=work.scene.film;
      const requested=i===index&&film.views.find(view=>view.id===source);
      const initial=requested||(prefer3D&&film.views.find(view=>view.mode==="world"||view.mode==="stage"));
      const controls=new SceneControls(film,this,
        id=>this.switchTo(i,id),i===index?query:undefined,initial?.id,sessionMode);
      controls.subscribe(()=>{if(i===this.index)this.change();});
      return {...work,controls};
    });
    const work=this.works[index];
    this.film=presentation(work,work.controls.track.source);
  }
  // Keep a single preview for the desktop slider or one XR controller.
  // Stop audio once and leave its cursor intact until the gesture commits.
  get displayTime(){return this.scrub?.time??this.time;}
  // An explicit seek to zero shows frame zero. Only a newly opened film
  // may substitute its poster before playback.
  use(scene){
    if(scene!==this.scene)this.poster=true;
    super.use(scene);
  }
  seek(time){this.poster=false;super.seek(time);}
  frameTime(time=this.displayTime){
    return time===0&&this.poster&&!this.scrub&&!this.buffered?this.scene.film.posterTime??0:time;
  }
  beginScrub(){
    if(this.scrub)return null;
    const resume=this.wanted;
    this.stop();
    this.epoch++;
    this.scrub={resume,time:this.time};
    this.change();
    return this.scrub;
  }
  moveScrub(drag,time){
    if(!drag||drag!==this.scrub||!Number.isFinite(time))return;
    const at=Math.max(0,Math.min(time,this.film.duration));
    if(drag.time!==at){
      drag.time=at;
      this.epoch++;
    }
  }
  endScrub(drag,commit=true,allowResume=true){
    if(!drag||drag!==this.scrub)return;
    this.scrub=null;
    if(commit)this.seek(drag.time);
    else {this.epoch++;this.change();}
    if(allowResume&&drag.resume&&this.time<this.film.duration)this.play();
  }
  // A direct play, pause or seek supersedes a pending release.
  stop(){this.scrub=null;super.stop();}
  pause(){this.sources.cancel();super.pause();}
  play(){this.scrub=null;return super.play();}
  nextWork(){
    return this.select((this.index+1)%this.works.length);
  }
  dispose(){
    this.selection++;
    super.dispose();
    this.sources.clear();
  }
  select(index){
    // Return to the last successfully selected track of this work.
    return this.switchTo(index,this.works[index].controls.track.source);
  }
  async control(command,revision){
    const movie=this.film;
    const result=await movie.controls.dispatch(command,revision);
    if(movie===this.film&&command.type==="invoke"&&result.status==="rejected")
      this.change("操作を実行できませんでした。");
    return result;
  }
  async switchTo(index,source){
    const generation=++this.selection;
    const same=index===this.index&&source===this.film.view.id;
    const next=same?this.film:presentation(this.works[index],source);
    this.sources.cancel();
    if(this.wanted&&next.scene!==this.scene&&!this.cache.has(next.scene))this.sources.prepare(next.scene);
    let activated=false;
    try{
      activated=await this.activate(next);
      if(!activated)return false;
    }catch(error){
      if(generation===this.selection)this.change("映像を切り替えられませんでした。");
      return false;
    }finally{
      if(generation===this.selection&&(!activated||!this.wanted))this.sources.cancel();
    }
    if(generation!==this.selection)return false;
    if(same)return true;
    this.endScrub(this.scrub,false);
    this.index=index;
    this.film=next;
    if(next.scene!==this.scene){
      this.use(next.scene);
      this.change();
    }else{
      // Keep the running clock and audio nodes. Publish only after the renderer is ready.
      next.controls.show(source);
    }
    return true;
  }
}
