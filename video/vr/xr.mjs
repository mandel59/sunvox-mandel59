import {referenceSeat,screen,hit,panelPose,aim,nudge,sizes} from "./geometry.mjs";
import {Panel} from "./panel.mjs";
import {Remote} from "./remote/controls.mjs";

function stickInput(){
  const held=new Map();
  let waitForCenter=false;
  return (session,time,settings,locked)=>{
    if(locked){
      held.clear();
      waitForCenter=true;
      return false;
    }
    const moves=new Map();
    for(const {gamepad:g,handedness} of session.inputSources){
      if(g?.mapping!=="xr-standard" || g.axes.length<4)continue;
      const [x,y]=g.axes.slice(2,4);
      const left=handedness==="left";
      if(Math.max(Math.abs(x),Math.abs(y))<.55)continue;
      const vertical=Math.abs(y)>Math.abs(x);
      const key=vertical?(left?"height":"distance"):(left?"yaw":"pitch");
      moves.set(key,Math.sign(vertical?-y:x));
    }
    if(waitForCenter){
      waitForCenter=moves.size>0;
      return false;
    }
    let changed=false;
    for(const key of held.keys())if(!moves.has(key))held.delete(key);
    for(const [key,sign] of moves){
      const last=held.get(key);
      if(last?.sign===sign && time<last.until)continue;
      held.set(key,{sign,until:time+(last?.sign===sign?115:340)});
      nudge(settings,key,sign);
      changed=true;
    }
    return changed;
  };
}

export function theater({gl,player,settings,graphics,changed,command,mode,notice,classic=false}){
  // Only the comparison viewer opts into the previous all-in-one panel.
  const panel=classic?new Panel():new Remote();
  let current=null;
  function endDrag(run,commit=false,allowResume=true){
    const drag=run.drag;
    if(!drag)return;
    run.drag=null;
    player.endScrub(drag.preview,commit,allowResume);
  }
  function finish(run,error){
    if(current!==run)return;
    current=null;
    run.events.abort();
    panel.position=null;
    endDrag(run,false,!!run.requested);
    if(!run.requested && run.live)player.pause();
    mode("page");
    if(error){
      console.warn(error);
      notice("VR を開始・継続できませんでした。"+error.name);
      run.session?.end().catch(()=>{});
    }
  }
  function exit(){
    const r=current;
    if(!r?.session)return;
    r.requested=true;
    r.session.end().catch(e=>finish(r,e));
  }
  // Only translate the world. The runtime owns forward and up, even
  // if the viewer is looking down or rolling their head at this instant.
  function seatOffset(m){
    return new DOMMatrix().translateSelf(-m[12],-m[13],-m[14]);
  }
  function resetPosition(){
    const r=current;
    if(!player.film.immersive||!r?.live||!r.pose||r.placing||r.session.visibilityState!=="visible")return;
    r.offset=seatOffset(r.pose);
    panel.position=null;
  }
  function beginPlacement(){
    const r=current;
    if(player.film.immersive || !r?.live || !r.pose || r.placing || r.session.visibilityState!=="visible")return;
    endDrag(r);
    r.placing=true;
    r.preview=null;
    panel.position=null;
    mode("placing");
  }
  function cancelPlacement(){
    if(!current?.placing)return;
    current.placing=false;
    current.preview=null;
    panel.position=null;
    mode("live");
  }
  function confirmPlacement(){
    const r=current;
    // Only accept a separate action after at least one preview frame was drawn.
    if(!r?.preview || !r.placing || !r.pose || r.session.visibilityState!=="visible")return;
    if(player.film.immersive)return cancelPlacement();
    r.base=r.preview.base;
    Object.assign(settings,r.preview.settings);
    cancelPlacement();
    changed();
  }
  async function enter(){
    if(current)return;
    const r=current={events:new AbortController(),pose:null,base:null,live:false};
    const opt={signal:r.events.signal};
    const sticks=stickInput();
    mode("starting");
    try {
      // Both APIs need the original desktop interaction, before the first await.
      player.unlock().catch(()=>notice("PC で再生ボタンを押してください。"));
      const session=r.session=await navigator.xr.requestSession("immersive-vr");
      session.addEventListener("end",()=>finish(r),opt);
      const [space]=await Promise.all([session.requestReferenceSpace("local"),gl.makeXRCompatible()]);
      if(r!==current)return;
      const layer=new XRWebGLLayer(session,gl,{depth:true,stencil:false,ignoreDepthValues:true});
      session.updateRenderState({baseLayer:layer});
      const point=(frame,src,captured=false)=>{
        const ray=frame.getPose(src.targetRaySpace,space);
        if(!ray || !panel.position)return null;
        return hit(panel.position,ray.transform.matrix,captured);
      };
      const show=(cancelled=false)=>{
        panel.open?.(cancelled && !player.film.immersive);
        panel.position=panelPose(r.pose,panel.drop);
        panel.pointers=[];
        panel.paint(player,settings,r.error);
        r.lastInput=performance.now();
      };
      // Capture only a press that starts on the timeline. A drag never
      // activates the button under the release, even after dismissal.
      const captured=new Set();
      const moveDrag=frame=>{
        const {source,bar,preview}=r.drag;
        const pt=point(frame,source,true);
        if(pt)player.moveScrub(preview,panel.seekFraction(pt,bar)*player.film.duration);
      };
      session.addEventListener("selectstart",event=>{
        const source=event.inputSource;
        captured.delete(source);
        if(player.scrub){captured.add(source);return;}
        if(!r.pose||session.visibilityState!=="visible"||r.placing||!panel.position||player.film.immersive)return;
        const pt=point(event.frame,source),bar=panel.target(pt);
        if(bar?.key!=="seek")return;
        captured.add(source);
        r.drag={source,bar,preview:player.beginScrub()};
        moveDrag(event.frame);
      },opt);
      // WebXR sends select followed by selectend on success, only selectend
      // on cancellation. Keep the original time when the gesture is aborted.
      session.addEventListener("selectend",event=>{
        captured.delete(event.inputSource);
        if(r.drag?.source===event.inputSource)endDrag(r);
      },opt);
      session.addEventListener("inputsourceschange",event=>{
        for(const source of event.removed){
          captured.delete(source);
          if(r.drag?.source===source)endDrag(r);
        }
      },opt);
      session.addEventListener("squeeze",()=>{
        if(!r.pose || session.visibilityState!=="visible")return;
        endDrag(r);
        const cancelled=r.placing;
        if(cancelled)cancelPlacement();
        else if(panel.position){panel.position=null;return;}
        show(cancelled);
      },opt);
      session.addEventListener("select",event=>{
        if(!r.pose || session.visibilityState!=="visible")return;
        if(captured.has(event.inputSource)){
          if(r.drag?.source===event.inputSource){
            moveDrag(event.frame);
            endDrag(r,true);
          }
          return;
        }
        if(player.scrub)return;
        if(r.placing)return confirmPlacement();
        if(!panel.position)return command("play");
        const action=panel.action(point(event.frame,event.inputSource));
        r.lastInput=performance.now();
        if(!action){panel.paint(player,settings,r.error);return;}
        if(action==="exit")return exit();
        if(action==="resetPosition")return resetPosition();
        if(action==="aim")return beginPlacement();
        if(action==="hide"){panel.position=null;return;}
        command(action);
        const preset=Object.hasOwn(sizes,action)||["front","lounge","ceiling","reset"].includes(action);
        if(action==="play" || (classic && preset))panel.position=null;
      },opt);
      function dismiss(){
        endDrag(r,false,session.visibilityState!=="hidden");
        cancelPlacement();
        panel.position=null;
        r.pose=null;
      }
      session.addEventListener("visibilitychange",()=>{
        if(session.visibilityState!=="visible")dismiss();
        if(session.visibilityState==="hidden")player.pause();
      },opt);
      space.addEventListener("reset",()=>{dismiss();r.base=null;r.offset=null;},opt);
      function frame(time,xrFrame){
        if(current!==r)return;
        try{
          const pose=xrFrame.getViewerPose(space);
          if(!pose) dismiss();
          else {
            r.pose=pose.transform.matrix;
            if(session.visibilityState==="visible"){
              r.base??=referenceSeat(r.pose);
              if(player.film.immersive)r.offset??=seatOffset(r.pose);
            }
            if(r.drag&&r.drag.preview!==player.scrub)endDrag(r);
            if(r.placing && player.film.immersive)cancelPlacement();
            const lockSticks=!!r.drag || player.film.immersive || r.placing || (!classic && !(panel.position && panel.editing));
            if(session.visibilityState==="visible" && sticks(session,time,settings,lockSticks)){
              changed();
              if(classic)panel.position=null;
            }
            if(r.pendingError && session.visibilityState==="visible"){
              endDrag(r);
              cancelPlacement();
              if(!panel.position || (!classic && panel.page!=="playback"))show();
              r.pendingError=false;
            }
            if(r.placing){
              // Aim on a copy. Keep rendering the film with its committed pose underneath.
              const candidate={...settings};
              const base=aim(candidate,r.pose);
              r.preview={settings:candidate,base};
              panel.paintGuide(screen(candidate,player.film.portrait,base),candidate.distance);
            } else if(panel.position){
              if(r.drag){
                moveDrag(xrFrame);
                const {bar,preview}=r.drag;
                panel.pointers=[{x:(bar.x+bar.w*preview.time/player.film.duration)/panel.canvas.width,
                  y:(bar.y+bar.h/2)/panel.canvas.height}];
              }else{
                panel.pointers=Array.from(session.inputSources,s=>point(xrFrame,s)).filter(Boolean);
                if(!classic)panel.pointers=panel.pointers.filter(p=>panel.inside(p));
              }
              if(panel.pointers.length)r.lastInput=performance.now();
              if(classic && !r.error && performance.now()-r.lastInput>6500)panel.position=null;
              else panel.paint(player,settings,r.error);
            }
          }
          const p=screen(settings,player.film.portrait,r.base??undefined);
          graphics().headset(player.frameTime(),layer,pose,p,panel.position?panel:null,r.offset,player.epoch);
          session.requestAnimationFrame(frame);
        } catch(e){finish(r,e);}
      }
      r.live=true;
      mode("live");
      session.requestAnimationFrame(frame);
    }catch(e){finish(r,e);}
  }
  return {
    enter,exit,resetPosition,beginPlacement,confirmPlacement,cancelPlacement,
    useReferenceSeat(){if(current)current.base=null;},
    get placing(){return !!current?.placing;},
    warn(error){if(current){current.error=error;current.pendingError=!!error;}},
    get live(){return !!current?.live;},
    get busy(){return !!current;},
  };
}
