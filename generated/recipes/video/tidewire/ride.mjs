import {transitionAt,viewPose} from "./journey.mjs";
export {resolveAction} from "./journey.mjs";
import {lights} from "./tide-light.mjs";
import {scenery,lettering} from "./tide-mesh.mjs";
import {breachView,buildRoute,chaseView} from "./tide-route.mjs";

// Reuse a single eye's working surfaces. Resolve to the XR viewport before
// moving to the other eye so highlights never bleed across the stereo seam.
function surface(gl,depth=false,samples=0){
  const fb=gl.createFramebuffer(),tex=gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D,tex);
  for(const axis of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])
    gl.texParameteri(gl.TEXTURE_2D,axis,gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
  const target=samples?gl.createFramebuffer():fb;
  const color=samples?gl.createRenderbuffer():null;
  const z=depth?gl.createRenderbuffer():null;
  let w=0,h=0;
  function attach(rb,slot,format){
    gl.bindRenderbuffer(gl.RENDERBUFFER,rb);
    gl.renderbufferStorageMultisample(gl.RENDERBUFFER,samples,format,w,h);
    gl.framebufferRenderbuffer(gl.FRAMEBUFFER,slot,gl.RENDERBUFFER,rb);
  }
  function check(){
    if(gl.checkFramebufferStatus(gl.FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE)throw Error("TIDEWIRE render target");
  }
  return {
    tex,
    dispose(){
      if(samples){gl.deleteFramebuffer(target);gl.deleteRenderbuffer(color);}
      if(z)gl.deleteRenderbuffer(z);
      gl.deleteFramebuffer(fb);gl.deleteTexture(tex);
    },
    begin(width,height){
      if(width!==w||height!==h){
        w=width;h=height;
        gl.bindFramebuffer(gl.FRAMEBUFFER,fb);
        gl.bindTexture(gl.TEXTURE_2D,tex);
        gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA8,w,h,0,gl.RGBA,gl.UNSIGNED_BYTE,null);
        gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,tex,0);
        if(samples){
          check();
          gl.bindFramebuffer(gl.FRAMEBUFFER,target);
          attach(color,gl.COLOR_ATTACHMENT0,gl.RGBA8);
        }
        if(z)attach(z,gl.DEPTH_ATTACHMENT,gl.DEPTH_COMPONENT24);
        check();
      }else gl.bindFramebuffer(gl.FRAMEBUFFER,target);
      gl.viewport(0,0,w,h);
      if(depth)gl.clear(gl.DEPTH_BUFFER_BIT);
    },
    resolve(){
      if(!samples)return;
      gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER,fb);
      gl.blitFramebuffer(0,0,w,h,0,0,w,h,gl.COLOR_BUFFER_BIT,gl.NEAREST);
    }
  };
}

const full=`
out vec2 uv;
void main(){
  uv=vec2(gl_VertexID==1?2.:0.,gl_VertexID==2?2.:0.);
  gl_Position=vec4(uv*2.-1.,0.,1.);
}`;
const reduce=`
in vec2 uv;
uniform sampler2D art;
out vec4 pixel;
void main(){
  vec2 d=1./vec2(textureSize(art,0));
  pixel=.25*(texture(art,uv+d)+texture(art,uv-d)+texture(art,uv+vec2(d.x,-d.y))+texture(art,uv+vec2(-d.x,d.y)));
}`;
// Adapt the original print.frag press pass. Paper is stationary per viewport,
// film grain follows playback, and black frames include neither grain nor glow.
const press=`
in vec2 uv;
uniform sampler2D art,halo;
uniform vec3 finish;
uniform vec2 change;
uniform mat4 unproject;
uniform vec3 origin;
out vec4 pixel;
float hash(vec2 p){
  vec3 q=fract(p.xyx*vec3(.1031,.103,.0973));
  q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);
}
// Project the print onto a fixed sphere three metres from the reference
// seat. Both eyes see the same edge even when the viewer turns or leans.
vec3 transition(vec3 scene){
  vec3 d=normalize((unproject*vec4(uv*2.-1.,1.,1.)).xyz);
  float h=dot(d,origin);
  vec3 v=normalize(origin+d*(sqrt(max(.001,h*h+9.-dot(origin,origin)))-h));
  float phase=change.y;
  float edge,etch;
  if(change.x<1.5){
    float radius=3.34*phase*phase-.065;
    float a=acos(clamp(-v.z,-1.,1.));
    edge=a-radius;
    // Concentric brass rings and the wheel's fourteen alternating facets.
    float angle=atan(v.y,v.x+.00001);
    etch=.46+.32*cos(14.*angle)+.22*cos(28.*angle+3.*a);
    etch*=smoothstep(.02,.18,length(v.xy));
  }else{
    // The trailing edge crosses the next scene in the same direction.
    float sweep=v.x+.12*v.y+.027*sin(13.*v.y+3.*v.z);
    float leading=phase<0.?1.:-1.;
    edge=1.21*(1.-2.*abs(phase))+leading*sweep;
    etch=.5+.5*cos(48.*v.y+8.*v.z);
  }
  vec3 ink=vec3(.104,.047,.196),pink=vec3(.96,.4,.62),gold=vec3(1.,.9,.58);
  float dial=length(v.xy);
  float star=abs(v.x)+abs(v.y)+26.*abs(v.x*v.y);
  vec3 plate=ink+vec3(.23,.038,.174)*(.36+.64*etch);
  plate+=pink*.25*exp(-6.*abs(edge));
  plate+=pink*.42*(1.-smoothstep(.003,.007,abs(dial-.175)));
  plate=mix(plate,gold,1.-smoothstep(.083,.099,star));
  float lines=min(abs(edge-.039),abs(edge-.059));
  plate=mix(plate,pink,1.-smoothstep(.002,.007,lines));
  plate=mix(plate,gold,1.-smoothstep(.006,.016,edge));
  return mix(scene,plate,smoothstep(-.004,.004,edge));
}
void main(){
  vec2 p=uv*vec2(textureSize(art,0)),d=1.35/vec2(textureSize(halo,0));
  vec3 c=texture(art,uv).rgb;
  vec3 bloom=texture(halo,uv).rgb;
  vec3 haze=(texture(halo,uv+d).rgb+texture(halo,uv-d).rgb+
    texture(halo,uv+vec2(-d.x,d.y)).rgb+texture(halo,uv+vec2(d.x,-d.y)).rgb)*.25;
  c+=max(vec3(0),bloom-.46)*.17+max(vec3(0),haze-.31)*.125;
  if(change.x>.5)c=transition(c);
  vec2 off=uv-.5;
  c*=1.-finish.z*dot(off,off);
  float fiber=.64*hash(floor(p*.82))+.36*hash(floor(p*.356));
  float film=hash(floor(p)+fract(finish.x*17.)*54.);
  float spot=sin((p.x+p.y)*.77)*sin((p.y-p.x)*.77);
  c+=(fiber-.5)*.094+(film-.5)*.031+spot*.013;
  pixel=vec4(clamp(c,0.,1.)*finish.y,1.);
}`;

// Lens shift moves the horizon inside the PC crop without pitching the
// camera or introducing converging verticals. Change lenses only at cuts.
function lens(fov,shift=0){
  const f=1/Math.tan(fov*Math.PI/360);
  return new DOMMatrix([f,0,0,0, 0,f*16/9,0,0, 0,shift,-1,-1, 0,0,-.08,0]);
}

export async function createRenderer({gl,signal}){
  signal.throwIfAborted();
  const shader=await lights(gl,signal,{scale:[full,reduce],print:[full,press]});
  if(signal.aborted){shader.dispose();signal.throwIfAborted();}
  gl.activeTexture(gl.TEXTURE0);
  const scene=scenery(gl),signs=lettering(gl);
  const wide=lens(90),night=lens(86,.36),follow=lens(chaseView.fov,chaseView.shift);
  const whale=lens(breachView.fov,breachView.shift);
  const desktop=t=>t>=16&&t<24?night:t>=68&&t<80?whale:t>=80&&t<88?follow:wide;
  const samples=type=>gl.getInternalformatParameter(gl.RENDERBUFFER,type,gl.SAMPLES);
  const aa=samples(gl.RGBA8).find(n=>n<=4&&samples(gl.DEPTH_COMPONENT24).includes(n))??0;
  const mirror=surface(gl,true),picture=surface(gl,true,aa),quarter=surface(gl),halo=surface(gl);
  const cornea=surface(gl,true);
  const rearProjection=new DOMMatrix([1,0,0,0, 0,1,0,0, 0,0,-1,-1, 0,0,-.08,0]);
  const {scale,print}=shader;
  const uniform=name=>gl.getUniformLocation(print,name);
  const finish=uniform("finish"),change=uniform("change"),unproject=uniform("unproject"),eyeOrigin=uniform("origin");
  gl.useProgram(print);
  gl.uniform1i(gl.getUniformLocation(print,"halo"),1);
  function second(tex,unit=1){
    gl.activeTexture(gl.TEXTURE0+unit);
    gl.bindTexture(gl.TEXTURE_2D,tex);
    gl.activeTexture(gl.TEXTURE0);
  }
  function render(frame,pose,projection,w,h,reflected,rear=false){
    const clip=projection.multiply(pose.inverse());
    gl.enable(gl.DEPTH_TEST);
    gl.depthFunc(gl.LESS);
    gl.bindTexture(gl.TEXTURE_2D,signs);
    const origin=[pose.m41,pose.m42,pose.m43];
    scene.draw(reflected,material=>shader[material](frame,clip,origin,w,h,reflected,rear));
    gl.bindVertexArray(null);
    gl.depthFunc(gl.LEQUAL);
    pose.m41=pose.m42=pose.m43=0;
    const rays=pose.multiply(projection.inverse());
    shader.sky(frame,rays);
    gl.drawArrays(gl.TRIANGLES,0,3);
    gl.depthFunc(gl.LESS);
    // Transparent lettering and the shadow inside the portal need the
    // sky already in the target, including after an arbitrary seek.
    shader.stage(frame,clip,origin,w,h,reflected,rear);
    scene.signs(reflected);
    gl.bindVertexArray(null);
    gl.disable(gl.DEPTH_TEST);
    return {rays,origin};
  }
  let current,captured;
  return {
    dispose(){
      for(const pass of [mirror,picture,quarter,halo,cornea])pass.dispose();
      gl.deleteTexture(signs);
      shader.dispose();scene.dispose();
    },
    prepare({time,features,choices}){
      const levels=features.values,transition=choices.transition??"fade";
      const t=Math.min(116,Math.max(0,Math.floor(time*60+.00001)/60));
      const k=Math.min(23199,Math.floor(t*200)+1)*3;
      const clock=[t,levels[k],levels[k+1],levels[k+2]];
      if(current && current.transition===transition && clock.every((x,i)=>x===current.clock[i]))return;
      scene.reset();
      current={clock,transition,...transitionAt(t,transition),...buildRoute(scene,clock)};
      scene.upload();
    },
    draw(view,target){
      const frame=current,eye=view.kind==="world";
      const {framebuffer:output,viewport:[x,y,w,h]}=target;
      gl.activeTexture(gl.TEXTURE0);
      gl.disable(gl.BLEND);
      gl.disable(gl.SCISSOR_TEST);
      if(frame.gain===0){
        gl.bindFramebuffer(gl.FRAMEBUFFER,output);
        gl.enable(gl.SCISSOR_TEST);
        gl.scissor(x,y,w,h);
        gl.clearColor(0,0,0,1);
        gl.clear(gl.COLOR_BUFFER_BIT);
        gl.disable(gl.SCISSOR_TEST);
        return;
      }
      const pose=eye?new DOMMatrix(view.viewFromWorld).inverse():viewPose(view.yaw,view.pitch);
      const projection=eye?new DOMMatrix(view.clipFromView):desktop(frame.clock[0]);
      // This private colour pass owns its depth buffer. Extend its far
      // plane to infinity without touching either eye's asymmetric rays.
      if(eye)projection.m33=-1;
      // The reflected train and coastline move at film rate. Cache the rear
      // view, but evaluate the normal and sight line for every eye and pose.
      if(frame.eyeShot&&captured!==frame){
        cornea.begin(768,768);
        second(signs);
        second(signs,2);
        render(frame,new DOMMatrix().rotateSelf(0,180,0),rearProjection,768,768,false,true);
        captured=frame;
      }
      second(frame.eyeShot?cornea.tex:signs,2);
      // Reflect the whole camera basis about the water plane, including
      // its asymmetric eye frustum. Never sample a texture while drawing it.
      if(frame.reflect){
        const reflected=new DOMMatrix().translateSelf(0,2*frame.sea,0).scaleSelf(1,-1,1).multiplySelf(pose);
        mirror.begin(Math.ceil(w/3),Math.ceil(h/3));
        second(signs);
        render(frame,reflected,projection,w,h,true);
      }
      picture.begin(w,h);
      second(mirror.tex);
      const {rays,origin}=render(frame,pose,projection,w,h,false);
      picture.resolve();
      gl.useProgram(scale);
      quarter.begin(Math.ceil(w/4),Math.ceil(h/4));
      gl.bindTexture(gl.TEXTURE_2D,picture.tex);
      gl.drawArrays(gl.TRIANGLES,0,3);
      halo.begin(Math.ceil(w/16),Math.ceil(h/16));
      gl.bindTexture(gl.TEXTURE_2D,quarter.tex);
      gl.drawArrays(gl.TRIANGLES,0,3);
      gl.bindFramebuffer(gl.FRAMEBUFFER,output);
      gl.viewport(x,y,w,h);
      gl.useProgram(print);
      gl.uniform2f(change,frame.style,frame.phase);
      if(frame.style){
        gl.uniformMatrix4fv(unproject,false,rays.toFloat32Array());
        gl.uniform3fv(eyeOrigin,origin);
      }
      gl.uniform3f(finish,frame.clock[0],frame.gain,eye?.038:.235);
      gl.bindTexture(gl.TEXTURE_2D,picture.tex);
      second(halo.tex);
      gl.drawArrays(gl.TRIANGLES,0,3);
      second(null);
      second(null,2);
    }
  };
}
