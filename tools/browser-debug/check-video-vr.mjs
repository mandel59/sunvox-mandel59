import assert from "node:assert/strict";
import { resolve } from "node:path";
import { existsSync } from "node:fs";
import { mkdir, writeFile } from "node:fs/promises";
import { chromium } from "playwright";
import { preview } from "vite";

// Serve the same dist as the other video checks. Only the XR runtime is mocked.
const out = resolve("var/vr-player");
await mkdir(out, { recursive: true });
const server = await preview({
  configFile: "tools/vite.config.mjs",
  preview: { host: "127.0.0.1", port: 0, strictPort: true },
});
const site = "http://127.0.0.1:" + server.httpServer.address().port;
const url = site + "/video/vr/";
const edgePath = "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe";
let browser;

async function checkNavigation(browser) {
  const page = await browser.newPage({ viewport: { width: 1366, height: 860 } });
  const errors = [];
  page.on("pageerror", error => errors.push(error.message));
  page.on("response", response => {
    if (response.status() >= 400) errors.push([response.status(), response.url()]);
  });
  await page.addInitScript(() => {
    Object.defineProperty(navigator, "xr", { value: undefined });
    window.screenLocks = 0;
    Object.defineProperty(navigator, "wakeLock", { value: { async request(kind) {
      if (kind !== "screen") throw Error("Wrong wake lock");
      window.screenLocks++;
      return { release() { window.screenLocks--; } };
    } } });
  });
  const view = id => page.waitForSelector("#views button[value=" + id + "][aria-pressed=true]");
  const at = async (id, time) => {
    await view(id);
    assert.equal(Number(await page.inputValue("#seek")), time);
    assert.equal(await page.getAttribute("#tap", "aria-label"), "再生（映像）");
  };
  const from = async (width, name) => {
    await page.setViewportSize({ width, height: 844 });
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), name);
    await page.screenshot({ path: resolve(out, name + ".png") });
  };
  await page.goto(site + "/video/tidewire/?t=75.3");
  await page.waitForSelector('.view-picker button[aria-pressed="true"]');
  await from(1366, "regular-wide");
  await from(390, "regular-mobile");
  await page.click(".vr-link");
  await at("ride", 75.3);
  assert.equal(await page.textContent("#check span"), "WebXR 非対応");
  assert.ok(await page.isDisabled("#enter"));
  assert.equal(await page.locator("#options [data-action]").count(), 0);
  await from(390, "theater-mobile");
  await from(320, "theater-narrow");
  await from(1366, "theater-wide");
  await page.click("#options button[value=iris]");
  await page.waitForURL(u => u.searchParams.get("choice.transition") === "iris");
  await page.reload();
  await at("ride", 75.3);
  assert.equal(await page.getAttribute("#options .choices [aria-pressed=true]", "value"), "iris");
  await page.click("#about");
  const licenses = await page.locator("#licenses a").evaluateAll(links => links.map(a => a.href));
  assert.equal(licenses.length, 4);
  await Promise.all(licenses.map(async href => {
    assert.equal(new URL(href).origin, site);
    const response = await page.request.get(href);
    assert.equal(response.status(), 200);
    assert.match(response.headers()["content-type"], /^text\/plain/);
  }));
  await page.keyboard.press("Escape");
  await page.click("#regular");
  await page.waitForFunction(() => {
    const state = document.querySelector("iframe")?.contentWindow.movie?.read();
    return state?.view === "ride" && state.time === 75.3 && state.choices.transition === "iris";
  });
  assert.equal(new URL(page.url()).pathname, "/video/tidewire/");
  await page.goto(site + "/video/vr?film=tidewire&view=ride&t=68&review=1");
  await at("ride", 68);
  assert.equal(new URL(page.url()).searchParams.has("review"), false);
  assert.equal(await page.locator("#options [data-action]").count(), 1);
  assert.ok(!(await page.getAttribute("#regular", "href")).includes("review"));
  await page.reload();
  await at("ride", 68);
  assert.equal(await page.locator("#options [data-action]").count(), 0);
  await page.click("#films button:last-child");
  await at("cats", 0);
  await page.click("#views [value=flat]");
  await at("flat", 0);
  await page.reload();
  await at("flat", 0);
  assert.equal(new URL(page.url()).searchParams.get("film"), "double-take");
  await page.click("#toggle");
  await page.waitForFunction(() => document.querySelector("#seek").valueAsNumber > .25);
  assert.equal(await page.evaluate(() => window.screenLocks), 1);
  await page.click("#toggle");
  await page.waitForFunction(() => window.screenLocks === 0);
  await page.click("#toggle");
  await page.waitForFunction(() => window.screenLocks === 1);
  await page.click("#regular");
  await page.waitForURL(u => u.pathname === "/video/double-take/" && Number(u.searchParams.get("t")) > .25);
  assert.equal(new URL(page.url()).searchParams.get("view"), "flat");
  await page.close();
  assert.deepEqual(errors, []);
  console.log("Regular ↔ VR links, reload, review mode, licenses and desktop fallback OK");
}

try {
  browser = await chromium.launch({ executablePath: process.env.TEST_BROWSER || (existsSync(edgePath) ? edgePath : undefined) });
  await checkNavigation(browser);
  const page=await browser.newPage({viewport:{width:1400,height:950}});
  page.setDefaultTimeout(30000);
  const requested=[];
  page.on("request",request=>requested.push(new URL(request.url()).pathname));
  const used=file=>requested.filter(path=>path==="/video-media/double-take/"+file).length;
  const selected=n=>page.waitForSelector("#films button:nth-child("+n+")[aria-pressed=true]");
  const selectedView=id=>page.waitForSelector("#views button[value="+id+"][aria-pressed=true]");
  const errors=[];
  page.on("pageerror",e=>{console.error(e);errors.push(e.message);});
  page.on("console",m=>{if(m.type()==="error")console.error(m.text());});
  await page.addInitScript(()=>{
    // No headset is requested. Only the WebXR session, poses and framebuffers are simulated.
    const api=new EventTarget();
    Object.defineProperty(navigator,"xr",{value:api});
    api.isSessionSupported=async mode=>mode==="immersive-vr";
    api.requestSession=async mode=>{
      if(mode!=="immersive-vr"||window.rejectVR)throw new DOMException("declined","NotAllowedError");
      const s=window.session=new EventTarget();
      s.space=new EventTarget();
      s.requestReferenceSpace=async()=>s.space;
      s.visibilityState="visible";
      s.inputSources=["left","right"].map(handedness=>({handedness,targetRaySpace:{},gamepad:{mapping:"xr-standard",axes:[0,0,0,0]}}));
      s.updateRenderState=state=>s.renderState=state;
      s.requestAnimationFrame=f=>s.callback=f;
      s.end=async()=>s.dispatchEvent(new Event("end"));
      return s;
    };
    WebGL2RenderingContext.prototype.makeXRCompatible=async()=>{};
    window.XRWebGLLayer=class {
      constructor(session,gl,options){
        this.framebuffer=gl.createFramebuffer();
        gl.bindFramebuffer(gl.FRAMEBUFFER,this.framebuffer);
        const t=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,t);
        gl.texStorage2D(gl.TEXTURE_2D,1,gl.RGBA8,1600,720);
        gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,t,0);
        if(options.depth){
          const depth=gl.createRenderbuffer();
          gl.bindRenderbuffer(gl.RENDERBUFFER,depth);
          gl.renderbufferStorage(gl.RENDERBUFFER,gl.DEPTH_COMPONENT24,1600,720);
          gl.framebufferRenderbuffer(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.RENDERBUFFER,depth);
        }
        const ident=new DOMMatrix();
        const up=new DOMMatrix().rotate(90,0,0);
        const left=new DOMMatrix().translate(-.2,0,.15).rotate(0,30,0);
        window.screenCenter=()=>{
          const program=gl.getParameter(gl.CURRENT_PROGRAM);
          return Array.from(gl.getUniform(program,gl.getUniformLocation(program,"center")));
        };
        window.quadWidth=()=>{
          const program=gl.getParameter(gl.CURRENT_PROGRAM);
          return Math.hypot(...gl.getUniform(program,gl.getUniformLocation(program,"across")));
        };
        window.grip=()=>session.dispatchEvent(new Event("squeeze"));
        const rays=new Map(),getPose=space=>rays.get(space)??null;
        window.step=(ceiling=false,tracked=true,lean=0,zoom=1)=>{
          const rotation=ceiling instanceof DOMMatrix?ceiling:ceiling==="down"?ident.rotate(-90,0,0):ceiling==="left"?left:
            typeof ceiling==="string"?ident.rotate(0,Number(ceiling),0):ceiling?up:ident;
          const m=rotation.translate(lean,0,0);
          const views=[0,1].map(i=>{
            const eye=m.translate(i?.032:-.032,0,0);
            return {i,projectionMatrix:new Float32Array([1.15*zoom,0,0,0,0,1.28*zoom,0,0,0,0,-1,-1,0,0,-.2,0]),
              transform:{matrix:eye.toFloat32Array(),inverse:{matrix:eye.inverse().toFloat32Array()}}};
          });
          session.callback(performance.now(),{getViewerPose:()=>tracked?{transform:{matrix:m.toFloat32Array()},views}:null,getPose});
          const error=gl.getError();
          if(error)throw Error("WebGL error "+error);
          const samples=[];
          for(const x of [400,1200]){
            const px=new Uint8Array(4);
            gl.readPixels(x,360,1,1,gl.RGBA,gl.UNSIGNED_BYTE,px);
            samples.push(px[0]+px[1]+px[2]);
          }
          return samples;
        };
        window.viewSamples=(eye=0)=>{
          const bytes=new Uint8Array(800*720*4);
          gl.readPixels(eye*800,0,800,720,gl.RGBA,gl.UNSIGNED_BYTE,bytes);
          const samples=[];
          for(let y=10;y<720;y+=35)for(let x=10;x<800;x+=35){
            const pos=(800*y+x)*4;
            samples.push(bytes[pos],bytes[pos+1],bytes[pos+2]);
          }
          return samples;
        };
        window.panelShot=(eye=0)=>{
          const c=document.createElement("canvas");
          c.width=800;c.height=720;
          const ctx=c.getContext("2d"), px=ctx.createImageData(800,720);
          const bytes=new Uint8Array(px.data.length);
          gl.readPixels(eye*800,0,800,720,gl.RGBA,gl.UNSIGNED_BYTE,bytes);
          for(let y=0;y<720;y++)px.data.set(bytes.subarray(y*3200,(y+1)*3200),(719-y)*3200);
          ctx.putImageData(px,0,0);return c.toDataURL();
        };
        // Look past each side of the frame. The meter is in front of the
        // window. At 3.52 s the black cat also kicks its shoe through the edge.
        window.edgeProbe=(ceiling,side=1)=>{
          const lean=.42*side,zoom=2;
          step(ceiling,true,lean,zoom);
          return [0,1].map(i=>{
            const pixels=new Uint8Array(800*720*4);
            gl.readPixels(i*800,0,800,720,gl.RGBA,gl.UNSIGNED_BYTE,pixels);
            const edge=400-(lean+(i?.032:-.032)+side*.7163/2)*460*zoom/2.5;
            let wall=0,foreground=0,inside=0,shoe=0;
            for(let y=0;y<720;y++)for(let x=0;x<800;x++){
              const k=(y*800+x)*4;
              const r=pixels[k],g=pixels[k+1],b=pixels[k+2];
              const delta=(x-edge)*side;
              const backdrop=y<155 || (y>230 && y<250) || y>430;
              if(delta < -2 && backdrop && r+g+b>25)wall++;
              if(delta < -8 && y>155 && y<230 && (side===1?g:r)>140)foreground++;
              if(delta < -2 && y>255 && y<300 && r>135 && g>130)shoe++;
              if(delta>2 && delta<10 && y>450 && y<580 && b>80)inside++;
            }
            return {wall,foreground,inside,shoe};
          });
        };
        // Measure foreground parallax relative to the frame itself. A single
        // flat texture viewed by two eyes cannot pass this check.
        window.meterOffsets=()=>[0,1].map(eye=>{
          const pixels=new Uint8Array(800*720*4);
          gl.readPixels(eye*800,0,800,720,gl.RGBA,gl.UNSIGNED_BYTE,pixels);
          const frame=[];
          for(let x=0;x<800;x++)if(pixels[(360*800+x)*4+2]>9)frame.push(x);
          const center=(frame[0]+frame.at(-1))/2;
          const height=frame.length*16/9;
          let sum=0,count=0;
          for(let y=Math.floor(360-.45*height);y<360-.27*height;y++)for(const x of frame){
            const k=(800*y+x)*4;
            const lime=Math.max(0,pixels[k+1]-pixels[k+2]);
            sum+=x*lime;count+=lime;
          }
          return sum/count-center;
        });
        function input(type,hand){
          session.dispatchEvent(Object.assign(new Event(type),{inputSource:session.inputSources[hand],frame:{getPose}}));
        }
        window.aimRay=(x=600,y=400,ceiling=false,hand=0,drop=.30)=>{
          const aim=(ceiling instanceof DOMMatrix?ceiling:ceiling?up:ident).translate((x/1200-.5)*1.08,(.5-y/800)*.72-drop,0);
          rays.set(session.inputSources[hand].targetRaySpace,{transform:{matrix:aim.toFloat32Array()}});
        };
        window.pull=(x,y,ceiling,hand=0,drop)=>{aimRay(x,y,ceiling,hand,drop);input("selectstart",hand);};
        window.release=(hand=0,cancel=false)=>{
          if(!cancel)input("select",hand);
          input("selectend",hand);
          rays.delete(session.inputSources[hand].targetRaySpace);
        };
        window.trigger=(x,y,ceiling,hand=0,drop)=>{pull(x,y,ceiling,hand,drop);release(hand);};
        // Sample both images above the remote, so moving a pointer or progress
        // indicator alone cannot count as rendering the preview.
        window.filmSamples=eye=>{
          const pixels=new Uint8Array(400*200*4);
          gl.readPixels(eye*800+200,275,400,200,gl.RGBA,gl.UNSIGNED_BYTE,pixels);
          return pixels;
        };
        window.scrubFrames=()=>{
          const film=()=>[filmSamples(0),filmSamples(1)];
          pull(331,526,false,1);step();
          const first=film();
          trigger(119,648); // The other hand must not mute or take over.
          aimRay(600,648,false,1);step(); // Cross the play button.
          const held=film();
          release(1);step();
          const final=film();
          return held.map((pixels,i)=>({
            changed:pixels.filter((x,k)=>x!==first[i][k]).length,
            mismatch:pixels.filter((x,k)=>x!==final[i][k]).length,
          }));
        };
        // Pull the trigger at real canvas coordinates, with a frame between pages.
        const buttons={
          layout:[1010,648],more:[251,648],play:[600,648],mute:[119,648],
          seekHalf:[600,526],back:[434,648],next:[766,648],close:[1096,442],
          movie:[235,616],switchView:[600,442],loop:[600,616],exit:[965,616],
          ceiling:[983,418],standard:[367,532],cinema:[675,532],frontRow:[983,532],
          fine:[924,661],height:[510,418],plus:[963,551],minus:[237,551],
          aim:[372,661],done:[1054,300]
        };
        window.tapRemote=(keys,ceiling=false)=>{
          for(const key of keys.split(" ")){
            if(key==="grip")grip();
            else trigger(...buttons[key],ceiling);
            step(ceiling);
          }
        };
      }
      getViewport(eye){return {x:eye.i*800,y:0,width:800,height:720};}
    };
    const start=AudioBufferSourceNode.prototype.start;
    window.lengths=[];
    window.workers=[];
    window.Worker=class extends Worker{
      constructor(url,options){super(url,options);workers.push(String(url));}
    };
    AudioBufferSourceNode.prototype.start=function(...args){
      lengths.push(this.buffer.duration);return start.apply(this,args);
    };
  });
  await page.goto(url);
  await page.waitForSelector("#enter:enabled");
  const click=id=>page.click("#"+id);
  const val=id=>page.inputValue("#"+id);
  const shot=name=>page.screenshot({path:resolve(out,name+".png"),fullPage:true});
  async function checkStandard(){
    assert.equal(await page.getAttribute("#standard","aria-pressed"),"true");
    assert.equal(await val("distance"),"2.5");
    assert.equal(await val("scale"),"100");
    assert.equal(await page.textContent("#dimensions"),"1.95 × 1.10 m");
    assert.equal(await page.textContent("#angle"),"約88型　水平 約43°");
  }
  await checkStandard();
  assert.deepEqual(requested.filter(p=>p.endsWith("/film.json")).sort(),[
    "/video-media/double-take/film.json", "/video-media/tidewire/film.json",
  ]);
  assert.ok(!requested.includes("/films.json"));
  assert.deepEqual(await page.locator("#films button").evaluateAll(rows=>rows.map(r=>r.querySelector("span").firstChild.data)),
    ["潮待ち線","二度見"]);
  assert.deepEqual(await page.locator("#views button").allTextContents(),["2D","3D"]);
  await selected(1);
  await selectedView("ride");
  assert.ok(await page.isVisible("#surround"));
  assert.ok(!requested.some(path=>path.endsWith("/scene.wasm")||path.endsWith("/flat.mjs")));
  await shot("default-3d");
  await page.click("#views [value=flat]");
  await selectedView("flat");
  assert.equal(used("film.json"),1);
  for(const file of ["flat.mjs","cats.mjs","audio.mjs"])assert.equal(used(file),0);
  await shot("desktop");
  await click("ceiling");
  assert.equal(await val("pitch"),"90");
  await click("cinema");
  assert.equal(await val("pitch"),"90");
  assert.equal(await val("scale"),"1000");
  assert.equal(await val("distance"),"9");
  assert.equal(await page.textContent("#dimensions"),"19.5 × 11.0 m");
  await shot("cinema");
  await page.locator("#distance").press("End");
  await page.locator("#scale").press("End");
  assert.equal(await val("distance"),"30");
  assert.equal(await val("scale"),"2000");
  assert.equal(await page.textContent("#dimensions"),"39.0 × 21.9 m");
  await click("standard");
  await checkStandard();
  assert.equal(await val("pitch"),"90");
  await page.locator("#distance").press("ArrowRight");
  assert.equal(await val("distance"),"2.6");
  await click("resetAll");
  await checkStandard();
  assert.equal(await val("pitch"),"0");
  await click("toggle");
  await page.waitForFunction(()=>document.querySelector("#seek").valueAsNumber>.25);
  const track=await page.locator("#seek").boundingBox();
  await page.mouse.move(track.x+10,track.y+10);
  await page.mouse.down();
  await page.mouse.move(track.x+.4*track.width,track.y+10,{steps:5});
  await page.waitForSelector("#stage.scrubbing:not(.playing)");
  assert.ok(!await page.isVisible("#tap span"),"no center icon while seeking during playback");
  await page.mouse.up();
  await page.waitForSelector("#stage.playing:not(.busy)");
  assert.ok(Number(await val("seek"))>40);
  await click("forward");
  await click("toggle");
  assert.ok(Number(await val("seek"))>5);
  assert.ok(await page.isVisible("#tap span"));
  await page.mouse.move(track.x+.4*track.width,track.y+10);
  await page.mouse.down();
  await page.mouse.move(track.x+.25*track.width,track.y+10,{steps:3});
  assert.ok(!await page.isVisible("#tap span"),"no center icon while seeking from pause");
  await page.mouse.up();
  assert.ok(await page.isVisible("#tap span"),"restore the center icon after a paused seek");
  assert.ok(Math.abs(Number(await val("seek"))-29)<1);
  await page.click("#films button:nth-child(2)");
  await selected(2);
  await selectedView("cats");
  assert.equal(used("flat.mjs"),0);
  assert.equal(used("cats.mjs"),1);
  await page.click("#views [value=flat]");
  await selectedView("flat");
  await click("repeat");
  await click("toggle");
  await page.waitForFunction(()=>document.querySelector("#seek").valueAsNumber>.1);
  await page.evaluate(()=>{
    const seek=document.querySelector("#seek");
    seek.value=14.7;
    seek.dispatchEvent(new Event("input"));
  });
  await page.waitForFunction(()=>document.querySelector("#seek").valueAsNumber<2);
  await click("toggle");
  const lengths=await page.evaluate(()=>lengths);
  assert.ok(lengths.some(n=>n>=1.28 && n<1.281)&&!lengths.includes(116)&&lengths.includes(15));
  console.log("Two local films, playback, pause, seek, loop, duration and switching OK",lengths);
  await page.click("#films button:first-child");
  await selected(1);
  await selectedView("flat");
  await page.evaluate(()=>window.rejectVR=true);
  await click("enter");
  await page.waitForFunction(()=>document.querySelector("#notice").textContent.includes("NotAllowedError"));
  await page.evaluate(()=>window.rejectVR=false);
  await click("enter");
  await page.waitForSelector("#recenter:visible");
  // Inspect the film quad in reference coordinates, not just the UI's yaw slider.
  const centers=await page.evaluate(()=>{
    step("left");
    const onEntry=screenCenter();
    step(); // The headset recenters, with no WebXR reset event.
    const poseOnly=screenCenter();
    session.space.dispatchEvent(new Event("reset"));
    step("left"); // Residual pose before tracking settles.
    step();
    const afterReset=screenCenter();
    step("left");
    const turned=screenCenter();
    return {onEntry,poseOnly,afterReset,turned};
  });
  console.log("Front screen centers (m)",centers);
  for(const center of Object.values(centers))assert.deepEqual(center,[0,0,-2.5]);
  await page.evaluate(()=>step("left"));
  await click("recenter");
  await page.evaluate(()=>step("left"));
  await click("confirm");
  await page.evaluate(()=>step());
  assert.ok(await page.evaluate(()=>Math.abs(screenCenter()[0]+1.45)<.001));
  assert.equal(await val("yaw"),"-30");
  assert.equal(await page.getAttribute("#front","aria-pressed"),"false");
  await click("front");
  assert.equal(await val("yaw"),"0");
  assert.deepEqual(await page.evaluate(()=>{step();return screenCenter();}),[0,0,-2.5]);
  await page.evaluate(()=>{step();trigger(-500,0);});
  await page.waitForSelector("#stage.playing:not(.busy)");
  await page.waitForFunction(()=>document.querySelector("#seek").valueAsNumber>.15);
  await page.evaluate(()=>{step();trigger(-500,0,false,1);});
  await page.waitForSelector("#stage:not(.playing)");
  const paused=await val("seek");
  assert.ok(Number(paused)>0);
  await page.evaluate(()=>{grip();step();trigger(-500,0);});
  assert.equal(await val("seek"),paused);
  assert.equal(await page.locator("#stage.playing").count(),0,"closing the remote must not play");
  await page.evaluate(()=>{trigger(0,0,false,1);});
  await page.waitForSelector("#stage.playing:not(.busy)");
  await page.waitForFunction(t=>document.querySelector("#seek").valueAsNumber>t+.1,Number(paused));
  await page.evaluate(()=>trigger());
  await page.waitForSelector("#stage:not(.playing)");
  assert.ok(Number(await val("seek"))>=Number(paused));
  console.log("Either trigger toggles playback off-screen and remote dismissal preserves pause");
  await page.evaluate(()=>{grip();step();});
  const data=await page.evaluate(()=>panelShot());
  await writeFile(resolve(out,"panel.png"),Buffer.from(data.split(",")[1],"base64"));
  const flatDrag=await page.evaluate(()=>scrubFrames());
  console.log("Flat XR scrub",flatDrag);
  assert.ok(flatDrag.every(eye=>eye.changed>1000&&!eye.mismatch));
  assert.equal(await val("seek"),"58");
  assert.equal(await val("level"),"0.65");
  assert.equal(await page.locator("#stage.playing,#stage.scrubbing").count(),0);
  await page.evaluate(()=>{
    pull(331,526);step();aimRay(1300,526);step();release(0,true);
  });
  assert.equal(await val("seek"),"58","cancelled drag must restore the original clock");
  await page.evaluate(()=>{
    pull(331,526);step();grip();step();release();step();grip();step();
  });
  assert.equal(await val("seek"),"58");
  assert.equal(await page.locator("#stage.playing,#stage.scrubbing").count(),0,"dismissed drag must not toggle play");
  await page.evaluate(()=>{pull(331,526);step();aimRay(1300,526);step();release();step();});
  assert.equal(await val("seek"),"116","capture clamps to the right end even outside the remote");
  await page.evaluate(()=>tapRemote("seekHalf next"));
  assert.equal(await val("seek"),"63");
  await page.evaluate(()=>tapRemote("back mute"));
  assert.equal(await val("seek"),"58");
  assert.equal(await val("level"),"0");
  await page.evaluate(()=>tapRemote("mute close"));
  assert.equal(await val("level"),"0.65");
  await page.evaluate(()=>{
    session.inputSources[1].gamepad.axes[3]=-1;
    step();tapRemote("grip layout");
  });
  assert.equal(await val("distance"),"2.5","a held stick must stay locked through menu entry");
  await page.evaluate(()=>{
    session.inputSources[1].gamepad.axes[3]=0;
    step();tapRemote("ceiling done");
  });
  assert.equal(await val("pitch"),"90");
  const front=await page.evaluate(()=>step(false));
  const up=await page.evaluate(()=>step(true));
  console.log("Center pixels, front and overhead",front,up);
  assert.ok(up.every((v,i)=>v>front[i]+20));
  const sizeInVR=key=>page.evaluate(key=>{
    tapRemote("grip layout "+key+" done",true);
    return [quadWidth(),screenCenter()[1]];
  },key);
  const [cinemaWidth,cinemaDistance]=await sizeInVR("cinema");
  assert.ok(Math.abs(cinemaWidth-19.4822)<.001);
  assert.equal(cinemaDistance,9);
  await page.evaluate(()=>tapRemote("grip layout fine plus",true));
  assert.equal(await val("scale"),"1050");
  await page.evaluate(()=>tapRemote("minus done",true));
  assert.equal(await val("scale"),"1000");
  await page.locator("#scale").press("ArrowRight");
  assert.equal(await val("scale"),"1005");
  assert.deepEqual(await sizeInVR("frontRow"),[cinemaWidth,6]);
  await page.locator("#scale").press("End");
  await page.locator("#distance").press("Home");
  await page.evaluate(()=>tapRemote("grip layout aim",true));
  const closeGuide=await page.evaluate(()=>({width:quadWidth(),image:panelShot()}));
  assert.ok(Math.abs(closeGuide.width-1.8)<.001,"guide text must stay readable at maximum magnification");
  await writeFile(resolve(out,"large-guide.png"),Buffer.from(closeGuide.image.split(",")[1],"base64"));
  await page.evaluate(()=>{grip();step(true);grip();step(true);});
  const [normalWidth,normalDistance]=await sizeInVR("standard");
  assert.equal(normalDistance,2.5);
  assert.ok(Math.abs(normalWidth-1.9482)<.001);
  await checkStandard();
  assert.equal(await val("pitch"),"90");
  console.log("PC and VR 88-inch TV at 2.5 m, cinema, front row, 20x zoom, 30 m distance and fixed guide size OK");
  await page.evaluate(()=>tapRemote("grip layout fine height plus",true));
  assert.equal(await val("height"),"0.05");
  await page.evaluate(()=>{session.inputSources[1].gamepad.axes[3]=-1; step(true);});
  assert.equal(await val("distance"),"2.6");
  const placement=()=>page.locator("#placement").isVisible();
  const position=()=>page.locator("#sliders input").evaluateAll(inputs=>inputs.map(el=>el.value));
  const previous=await position();
  // Look away from the overhead film. The grip only toggles the remote.
  await page.evaluate(()=>{session.inputSources[1].gamepad.axes[3]=0;tapRemote("done",true);step();tapRemote("grip grip");});
  assert.deepEqual(await position(),previous);
  assert.deepEqual(await page.evaluate(()=>step()),front);
  await page.evaluate(()=>{tapRemote("grip layout");trigger(372,661);trigger();});
  assert.ok(await placement(),"confirmation must wait for a visible preview");
  await page.evaluate(()=>{session.inputSources[1].gamepad.axes[3]=-1;step();});
  assert.deepEqual(await position(),previous);
  const guide=await page.evaluate(()=>panelShot());
  await writeFile(resolve(out,"placement.png"),Buffer.from(guide.split(",")[1],"base64"));
  await page.evaluate(()=>{grip();step();session.inputSources[1].gamepad.axes[3]=0;step();});
  assert.ok(!await placement());
  assert.deepEqual(await position(),previous,"cancel and held stick must preserve the old placement");
  // A cancellation reopens the remote. Confirm the preview with a separate pull.
  await page.evaluate(()=>{trigger(372,661);step(true);step();});
  assert.ok(await placement());
  assert.deepEqual(await position(),previous);
  await page.evaluate(()=>trigger());
  assert.ok(!await placement());
  assert.equal(await page.locator("#stage.playing").count(),0,"placement confirmation must not play");
  assert.equal(await val("pitch"),"0");
  assert.equal(await val("height"),"0");
  assert.equal(await val("distance"),"2.6");
  const placed=await position();
  assert.ok((await page.evaluate(()=>step())).every((v,i)=>v>front[i]+20));
  await page.evaluate(()=>step(true));
  await page.keyboard.press("c");
  await page.evaluate(()=>step(true));
  assert.ok(await placement());
  assert.deepEqual(await position(),placed);
  await page.keyboard.press("Escape");
  assert.deepEqual(await position(),placed);
  assert.ok(!await placement());
  await click("recenter");
  await page.evaluate(()=>{step(true);step(true,false);trigger();});
  assert.ok(!await placement());
  assert.deepEqual(await position(),placed);
  await page.evaluate(()=>step(true));
  await click("recenter");
  await page.evaluate(()=>{step(true);session.visibilityState="visible-blurred";session.dispatchEvent(new Event("visibilitychange"));});
  assert.ok(!await placement());
  assert.deepEqual(await position(),placed);
  await page.evaluate(()=>{session.visibilityState="visible";step(true);});
  await click("recenter");
  await page.evaluate(()=>step(true));
  await click("confirm");
  assert.equal(await val("pitch"),"90");
  assert.ok(!await placement());
  await click("front");
  await page.evaluate(()=>{session.visibilityState="visible";step();tapRemote("grip more loop");});
  assert.equal(await page.getAttribute("#repeat","aria-pressed"),"false");
  await page.evaluate(()=>tapRemote("movie"));
  await selected(2);
  console.log("Grip toggles remote, explicit preview and confirmation, cancellation, tracking and focus loss OK");
  assert.equal(await page.textContent("#title"),"二度見");
  await page.evaluate(()=>tapRemote("seekHalf play"));
  await page.waitForSelector("#stage.playing:not(.busy)");
  const starts=await page.evaluate(()=>lengths.length);
  await selectedView("flat");
  await page.evaluate(()=>tapRemote("grip more switchView close"));
  await selected(2);
  await selectedView("cats");
  assert.equal(used("cats.mjs"),1);
  assert.equal(used("sound-worker.js"),1);
  assert.equal(await page.textContent("#title"),"二度見");
  assert.equal(await page.evaluate(()=>lengths.length),starts,"stereo switch must keep the running audio node");
  assert.ok(Number(await val("seek"))>=7.5);
  await page.evaluate(()=>trigger());
  const frozen=await val("seek");
  await page.click("#films button:nth-child(2)");
  await selectedView("cats");
  await page.click("#views button[value=flat]");
  await selectedView("flat");
  await selected(2);
  assert.equal(await val("seek"),frozen);
  await page.click("#views button[value=cats]");
  await selected(2);
  await selectedView("cats");
  assert.equal(await val("seek"),frozen);
  const stereoDrag=await page.evaluate(()=>{step();grip();step();return scrubFrames();});
  console.log("Stage XR scrub",stereoDrag);
  assert.ok(stereoDrag.every(eye=>eye.changed>1000&&!eye.mismatch));
  assert.equal(await val("seek"),"7.5");
  assert.equal(await page.locator("#stage.playing").count(),0);
  await page.evaluate(()=>tapRemote("play"));
  await page.waitForSelector("#stage.playing:not(.busy)");
  const beforeDrag=await page.evaluate(()=>{
    const before=lengths.length;
    step();grip();step();pull(600,526);step();aimRay(869,526);step();
    return before;
  });
  await page.waitForSelector("#stage.scrubbing:not(.playing)");
  assert.equal(await page.evaluate(()=>lengths.length),beforeDrag,"preview cannot schedule audio");
  await page.evaluate(()=>{aimRay(331,526);release();step();});
  await page.waitForSelector("#stage.playing:not(.busy)");
  assert.equal(await page.evaluate(()=>lengths.length),beforeDrag+1,"only resume once on release");
  assert.ok(Math.abs(Number(await val("seek"))-3.75)<1);
  await page.evaluate(()=>{tapRemote("play");});
  await page.evaluate(()=>{
    const seek=document.querySelector("#seek");
    seek.value=3.52;
    seek.dispatchEvent(new Event("input"));
  });
  await click("cinema");
  const stereo=await page.evaluate(()=>{step();return {offsets:meterOffsets(),eyes:[panelShot(0),panelShot(1)]};});
  console.log("3D foreground x relative to screen (px)",stereo.offsets);
  assert.ok(stereo.offsets[0]>stereo.offsets[1]+.5);
  for(const [i,image] of stereo.eyes.entries()){
    await writeFile(resolve(out,"double-take-3d-eye-"+i+".png"),Buffer.from(image.split(",")[1],"base64"));
  }
  await click("ceiling");
  const above=await page.evaluate(()=>{step(true);return meterOffsets();});
  assert.ok(above[0]>above[1]+.5);
  await click("standard");
  const overheadEdge=await page.evaluate(()=>edgeProbe(true));
  await click("front");
  const edge=await page.evaluate(()=>({counts:edgeProbe(false),image:panelShot()}));
  await writeFile(resolve(out,"double-take-3d-edge.png"),Buffer.from(edge.image.split(",")[1],"base64"));
  const opposite=await page.evaluate(()=>edgeProbe(false,-1));
  console.log("Frame edges in both eyes",edge.counts,overheadEdge,opposite);
  for(const {shoe} of [...edge.counts,...overheadEdge])assert.ok(shoe>5,"raised shoe must cross the left edge");
  for(const {wall,foreground,inside} of [...edge.counts,...overheadEdge,...opposite]){
    assert.ok(foreground>20,"foreground should extend outside the frame");
    assert.equal(wall,0,"background and floor must remain inside the frame");
    assert.ok(inside>150,"the frame should still be filled");
  }
  await page.evaluate(()=>{step();trigger();});
  await page.waitForSelector("#stage.playing:not(.busy)");
  const interrupted=await page.evaluate(()=>{
    step();grip();step();pull(1000,526);step();
    const started=document.querySelector("#stage").classList.contains("scrubbing");
    session.visibilityState="hidden";
    session.dispatchEvent(new Event("visibilitychange"));
    release();
    return started;
  });
  assert.ok(interrupted);
  await page.waitForSelector("#stage:not(.playing):not(.scrubbing)");
  assert.ok(Number(await val("seek"))<10,"hiding XR cancels a drag without seeking or resuming");
  await click("enter");
  await page.waitForSelector("#recenter",{state:"hidden"});
  await click("enter");
  await page.waitForSelector("#recenter:visible");
  // From Double Take 3D, the next work wraps to Tidewire, never to a sibling view.
  await page.evaluate(()=>{step();tapRemote("grip more movie");});
  await selected(1);
  await selectedView("flat");
  await page.evaluate(()=>{step();tapRemote("more movie");});
  await selected(2);
  await selectedView("cats");
  await page.evaluate(()=>{step();tapRemote("more exit exit");});
  assert.ok(await page.isVisible("#recenter"),"a double pull on exit must cancel");
  await page.evaluate(()=>{tapRemote("exit");trigger(331,628);});
  await page.waitForSelector("#recenter",{state:"hidden"});
  await page.setViewportSize({width:390,height:820});
  await shot("portrait");
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  await page.evaluate(()=>{window.session=null; navigator.xr.isSessionSupported=async()=>false;});
  await click("check");
  await page.waitForSelector("#enter:disabled");
  await click("toggle");
  await page.waitForSelector("#stage.playing:not(.busy)");
  await click("toggle");
  assert.deepEqual(errors,[]);
  console.log("Denied entry, both eye views, overhead menu, ray input, sticks, recenter, interruption, exit and mobile OK");
  await page.click("#films button:first-child");
  await selected(1);
  await selectedView("flat");
  await page.click("#films button:last-child");
  await selected(2);
  await selectedView("cats");
  assert.equal(await val("seek"),"0");
  console.log("Two work cards, separate picture selection and per-work memory OK");
  requested.length=0;
  await page.goto(url+"?film=double-take-3d&t=3.52");
  await selected(2);
  await selectedView("cats");
  assert.equal(Number(await val("seek")),3.52);
  assert.equal(used("flat.mjs"),0);
  assert.equal(used("cats.mjs"),1);
  assert.equal(used("audio.mjs"),0);
  assert.equal(await page.textContent("#title"),"二度見");
  await click("toggle");
  await page.waitForFunction(()=>document.querySelector("#seek").valueAsNumber>3.7);
  await click("toggle");
  assert.deepEqual(await page.evaluate(()=>lengths),[15]);
  console.log("Double Take 3D direct link, audio sharing and per-eye stage rendering OK");
  await page.goto(url+"?film=tidewire&view=flat&t=70");
  await selectedView("flat");
  assert.equal(await val("seek"),"70");
  await page.goto(url+"?film=double-take");
  await selected(2);
  await selectedView("cats");
  await page.goto(url+"?film=tidewire&transition=wipe");
  await selectedView("ride");
  assert.equal(await page.getAttribute("#options .choices [aria-pressed=true]","value"),"wipe");
  console.log("3D defaults for world and stage, explicit flat override and track options OK");
  await page.goto(url+"?film=tidewire&view=ride&t=70");
  await selected(1);
  await selectedView("ride");
  assert.equal(await val("seek"),"70");
  assert.equal(await page.locator("#films button").count(),2);
  const single="**/video-media/double-take/film.json";
  await page.route(single,async route=>{
    const response=await route.fetch(),film=await response.json();
    film.views=film.views.slice(0,1);
    const group=film.controls.groups.find(g=>g.kind==="video"&&g.role==="main");
    group.tracks=group.tracks.slice(0,1);
    await route.fulfill({response,json:film});
  });
  try{
    await page.goto(url+"?film=double-take&view=unknown");
    await selected(2);
    assert.ok(await page.isHidden("#views"));
    assert.equal(await page.locator("#films button").count(),2);
    await page.click("#films button:first-child");
    await selectedView("ride");
  }finally{await page.unroute(single);}
  console.log("Work and view URL, remote wrap, single-view fallback OK");
  assert.deepEqual(errors,[]);
} finally {
  await browser?.close();
  await server.close();
}
