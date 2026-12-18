import {sceneViews} from "../scene-runtime.mjs";
import {add,mul} from "./geometry.mjs";

const vertex=`#version 300 es
uniform mat4 projection, view;
uniform vec3 center, across, up;
out vec2 uv;
void main(){
  uv=vec2(gl_VertexID & 1,gl_VertexID >> 1);
  vec3 p=center+(uv.x-.5)*across+(uv.y-.5)*up;
  gl_Position=projection*view*vec4(p,1.);
}`;
const fragment=`#version 300 es
precision highp float;
uniform sampler2D picture;
uniform int shape;
in vec2 uv;
out vec4 color;
void main(){
  if(shape==2){
    vec2 edge=min(uv,1.-uv)/max(fwidth(uv),vec2(.000001));
    color=mix(vec4(.57,.94,.83,1.),vec4(.06,.14,.19,.33),smoothstep(2.,3.,min(edge.x,edge.y)));
  }else if(shape==1){
    float r=length(uv-.5);
    if(r>.5)discard;
    color=r>.36?vec4(.04,.07,.1,1.):vec4(.59,1.,.89,1.);
  }else color=texture(picture,uv);
}`;

function program(gl) {
  const id=gl.createProgram();
  for(const [type,src] of [[gl.VERTEX_SHADER,vertex],[gl.FRAGMENT_SHADER,fragment]]){
    const shader=gl.createShader(type);
    gl.shaderSource(shader,src);
    gl.compileShader(shader);
    if(!gl.getShaderParameter(shader,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(shader));
    gl.attachShader(id,shader);
    gl.deleteShader(shader);
  }
  gl.linkProgram(id);
  if(!gl.getProgramParameter(id,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(id));
  return id;
}
function texture(gl) {
  const tex=gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D,tex);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
  return tex;
}
function attachment(gl) {
  const fb=gl.createFramebuffer();
  gl.bindFramebuffer(gl.FRAMEBUFFER,fb);
  return fb;
}
function complete(gl) {
  if(gl.checkFramebufferStatus(gl.FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE)throw Error("Framebuffer incomplete");
}

function filmTarget(gl,movie,shortSide){
  const w=movie.portrait?shortSide:shortSide*16/9;
  const h=movie.portrait?shortSide*16/9:shortSide;
  const tex=texture(gl);
  gl.texStorage2D(gl.TEXTURE_2D,1,gl.RGBA8,w,h);
  const output=attachment(gl);
  gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,tex,0);
  complete(gl);
  let target=output;
  const depthSamples=movie.stereo && gl.getInternalformatParameter(gl.RENDERBUFFER,gl.DEPTH_COMPONENT24,gl.SAMPLES);
  const samples=movie.portrait && gl.getInternalformatParameter(gl.RENDERBUFFER,gl.RGBA8,gl.SAMPLES)
    .find(n=>n<=4 && n>=2 && (!depthSamples || depthSamples.includes(n)));
  if(samples){
    target=attachment(gl);
    const rb=gl.createRenderbuffer();
    gl.bindRenderbuffer(gl.RENDERBUFFER,rb);
    gl.renderbufferStorageMultisample(gl.RENDERBUFFER,samples,gl.RGBA8,w,h);
    gl.framebufferRenderbuffer(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.RENDERBUFFER,rb);
    complete(gl);
  }
  if(movie.stereo){
    const depth=gl.createRenderbuffer();
    gl.bindRenderbuffer(gl.RENDERBUFFER,depth);
    if(samples)gl.renderbufferStorageMultisample(gl.RENDERBUFFER,samples,gl.DEPTH_COMPONENT24,w,h);
    else gl.renderbufferStorage(gl.RENDERBUFFER,gl.DEPTH_COMPONENT24,w,h);
    gl.framebufferRenderbuffer(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.RENDERBUFFER,depth);
    complete(gl);
  }
  const destination={framebuffer:target,viewport:[0,0,w,h]};
  const preview=movie.stereo?{kind:"preview",yaw:0,pitch:0}:{kind:"flat"};
  let last=-1,active,features,values;
  return (time,views,epoch)=>{
    const frame=Math.min(movie.duration*60-1,Math.floor(time*60+.00001));
    const available=movie.scene?.features?.available;
    if(frame!==last || views!==active || features!==available || values!==movie.controls.values){
      gl.bindFramebuffer(gl.FRAMEBUFFER,target);
      gl.bindVertexArray(null);
      gl.disable(gl.BLEND);
      gl.viewport(0,0,w,h);
      values=movie.controls.values;
      views.prepare(time,epoch,values);
      views.draw(preview,destination);
      active=views;
      features=available;
      if(samples){
        gl.bindFramebuffer(gl.READ_FRAMEBUFFER,target);
        gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER,output);
        gl.blitFramebuffer(0,0,w,h,0,0,w,h,gl.COLOR_BUFFER_BIT,gl.NEAREST);
      }
      last=frame;
    }
    return tex;
  };
}
const identity=new Float32Array([1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1]);
export function graphics(gl,shortSide){
  const id=program(gl);
  const ui=texture(gl);
  const at=name=>gl.getUniformLocation(id,name);
  const center=at("center"),up=at("up"),across=at("across"),shape=at("shape");
  const projection=at("projection"),view=at("view");
  const sources=new WeakMap();
  let views,active,pending;
  async function activate(movie){
    pending?.dispose();
    pending=null;
    if(active===movie)return true;
    const next=pending=sceneViews(gl,movie.scene,movie.controls);
    try{
      if(!await next.select(movie.view.id)||pending!==next)return false;
      views?.dispose();
      views=next;
      active=movie;
      return true;
    }finally{
      if(pending===next)pending=null;
      if(views!==next)next.dispose();
    }
  }
  function prepare(time,epoch,headset=false){
    const movie=active;
    if(movie.immersive||(headset&&movie.stereo)){
      // Prepare once for both eyes, even when head motion continues while paused.
      views.prepare(time,epoch,movie.controls.values);
      return movie.immersive?{immersive:views}:{stage:views};
    }
    if(!sources.has(movie.view))sources.set(movie.view,filmTarget(gl,movie,shortSide));
    const render=sources.get(movie.view);
    return {tex:render(time,views,epoch)};
  }
  let uiVersion=-1,uiCanvas;

  function begin(fb){
    gl.useProgram(id);
    gl.bindVertexArray(null);
    gl.disable(gl.BLEND);
    gl.bindFramebuffer(gl.FRAMEBUFFER,fb);
    gl.clearColor(.009,.012,.02,1);
    gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
  }
  function quad(tex,p,kind=0) {
    gl.bindTexture(gl.TEXTURE_2D,tex);
    gl.uniform3fv(center,p.center);
    gl.uniform3fv(up,mul(p.up,p.height));
    gl.uniform3fv(across,mul(p.right,p.width));
    gl.uniform1i(shape,kind);
    gl.drawArrays(gl.TRIANGLE_STRIP,0,4);
  }
  return {
    activate,
    dispose(){pending?.dispose();views?.dispose();},
    desktop(time,look,epoch) {
      const {tex,immersive}=prepare(time,epoch);
      begin(null);
      gl.viewport(0,0,gl.drawingBufferWidth,gl.drawingBufferHeight);
      if(immersive)return immersive.draw({kind:"preview",yaw:look.yaw??0,pitch:look.pitch??0},
        {framebuffer:null,viewport:[0,0,gl.drawingBufferWidth,gl.drawingBufferHeight]});
      gl.uniformMatrix4fv(projection,false,identity);
      gl.uniformMatrix4fv(view,false,identity);
      quad(tex,{center:[0,0,0],right:[1,0,0],up:[0,1,0],width:2,height:2});
    },
    headset(time,layer,pose,screen,panel,offset,epoch) {
      if(!pose){begin(layer.framebuffer);return;}
      const {stage,tex,immersive}=prepare(time,epoch,true);
      begin(layer.framebuffer);
      if(panel && (panel.canvas!==uiCanvas || panel.version!==uiVersion)){
        gl.bindTexture(gl.TEXTURE_2D,ui);
        gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,true);
        gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,panel.canvas);
        gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,false);
        uiVersion=panel.version;
        uiCanvas=panel.canvas;
      }
      for(const eye of pose.views){
        const vp=layer.getViewport(eye);
        gl.viewport(vp.x,vp.y,vp.width,vp.height);
        if(!tex){
          const viewFromWorld=immersive&&offset
            ? new DOMMatrix(eye.transform.matrix).preMultiplySelf(offset).inverse().toFloat32Array()
            : eye.transform.inverse.matrix;
          const matrices={eye:eye.eye??"none",viewFromWorld,clipFromView:eye.projectionMatrix};
          const target={framebuffer:layer.framebuffer,viewport:[vp.x,vp.y,vp.width,vp.height]};
          if(immersive)immersive.draw({kind:"world",...matrices},target);
          else stage.draw({kind:"stage",screen,...matrices},target);
          if(!panel)continue;
          gl.useProgram(id);
        }
        gl.uniformMatrix4fv(projection,false,eye.projectionMatrix);
        gl.uniformMatrix4fv(view,false,eye.transform.inverse.matrix);
        if(tex)quad(tex,screen);
        if(!panel)continue;
        const p=panel.position;
        gl.enable(gl.BLEND);
        gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA);
        if(p.outline)quad(ui,p.outline,2);
        quad(ui,p);
        for(const point of panel.pointers){
          const xy=add(add(p.center,p.right,(point.x-.5)*p.width),p.up,(.5-point.y)*p.height);
          quad(ui,{...p,center:xy,width:.022,height:.022},1);
        }
        gl.disable(gl.BLEND);
      }
    },
  };
}
