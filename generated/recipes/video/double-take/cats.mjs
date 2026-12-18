import {mesh} from "./mesh.mjs";
// The screen is a window into a miniature stage. Poster units run right/up,
// with the origin at the screen centre and +Z towards the audience.
import {makeAtlas} from "./atlas.js";
import {dance} from "./dance.mjs";
import {stageCamera,stageToWorld} from "./stage.mjs";

const vertex=`#version 300 es
layout(location=0) in vec3 position;
layout(location=1) in vec3 normal;
layout(location=2) in mat4 model;
layout(location=6) in vec4 surface;
layout(location=7) in vec4 region;
uniform vec3 lens;
uniform mat4 stageToClip;
uniform bool spatial;
out vec3 p,n;
out vec2 uv;
flat out vec4 material;
void main(){
  p=(model*vec4(position,1.)).xyz;
  n=normalize(transpose(inverse(mat3(model)))*normal);
  uv=region.xy+(position.xy*vec2(.5,-.5)+.5)*region.zw;
  material=surface;
  if(spatial)gl_Position=stageToClip*vec4(p,1.);
  else gl_Position=vec4(p.xy/vec2(540.,960.),-p.z/8000.,1.-p.z*lens.z);
}`;
const fragment=`#version 300 es
precision highp float;
in vec3 p,n;
in vec2 uv;
flat in vec4 material;
uniform sampler2D lettering;
uniform vec3 lens;
uniform bool spatial;
uniform float beat;
uniform vec4 dancers;
out vec4 result;
float spot(vec2 q){return exp(-dot(q,q));}
vec3 wall(){
  vec2 q=p.xy/vec2(900.,1560.);
  vec3 c=mix(vec3(.29,.29,1.),vec3(.09,.06,.53),smoothstep(0.,1.,abs(q.y-.02)));
  c+=vec3(.22,.19,.15)*spot((q-vec2(0.,-.34))*vec2(1.,2.2));
  vec2 a=p.xy/31.;
  a.x+=mod(floor(a.y),2.)*.5;
  float d=length(fract(a)-.5);
  float w=max(.035,fwidth(a.y)*.46);
  float radius=.09+.14*smoothstep(.08,.86,abs(q.x))+.045*sin(q.y*11.+beat*.19634954);
  c*=.71+.29*smoothstep(radius-w,radius+w,d);
  return c;
}
vec3 floorColor(){
  vec2 q=vec2(p.x/159.-.65*sin(beat*.785398),p.z/193.);
  vec2 f=sin(q*3.141593);
  float v=f.x*f.y,aa=max(.001,.5*fwidth(v));
  vec3 c=mix(vec3(.125,.08,.63),vec3(.31,.245,.98),smoothstep(-aa,aa,v));
  c+=.085*pow(1.-abs(f.x*f.y),36.);
  c+=vec3(.23,.12,.22)*(1.-smoothstep(-1300.,200.,p.z));
  c+=vec3(.37,.42,.68)*(1.-smoothstep(4.,21.,abs(p.z+1450.)));
  for(int i=0;i<2;i++){
    vec2 a=i==0?dancers.xy:dancers.zw;
    vec2 d=p.xz-vec2(a.x,0.);
    c+=(i==0?vec3(.07,.17,.025):vec3(.28,.05,.13))*spot((d-vec2(0,340))/vec2(110.,360.));
    c*=1.-.72*spot(d/vec2(175.,100.))*(1.-a.y*.003);
  }
  return c*(1.-.62*smoothstep(400.,1550.,p.z));
}
void main(){
  float mode=material.w;
  // Intersect the ray from this eye with the screen plane. Keep the painted
  // set inside the aperture. Moving geometry in front is free to cross it.
  if(spatial && (p.z<=0. || mode==3. || mode==4.)){
    vec2 edge=vec2(540.,960.)*(1.-p.z*lens.z);
    if(any(greaterThan(abs(p.xy-p.z*lens.xy),edge)))discard;
  }
  vec3 c=material.rgb;
  if(mode==3.)c=wall();
  else if(mode==4.)c=floorColor();
  else if(mode==5.){
    vec4 t=texture(lettering,uv);
    if(t.a<.46)discard;
    c*=t.rgb/t.a;
  }else if(mode<2.){
    vec3 N=normalize(n),V=normalize(vec3(lens.xy,1.)-p*lens.z);
    vec3 L=normalize(vec3(-.46,.74,.62));
    float light=dot(N,L),edge=pow(1.-max(0.,dot(N,V)),3.);
    float glint=pow(max(dot(normalize(L+V),N),0.),mode==1.?80.:38.);
    float gloss=mode==1.?.46:.16;
    c*=mix(vec3(.53,.48,.75),vec3(1.09,1.04,1.),smoothstep(-.62,.65,light));
    c+=glint*gloss+vec3(.052,.04,.12)*max(light,0.);
    c+=edge*mix(vec3(.26,.24,.64),vec3(.96,.38,.56),max(0.,N.x))*.75;
    c+=vec3(.11,.16,.18)*pow(max(0.,dot(N,normalize(vec3(-1,1,-.5)))),4.);
    c=mix(c,vec3(.055,.042,.14),smoothstep(.56,1.,edge)*.77);
  }
  result=vec4(c,1.);
}`;

function shaderProgram(gl){
  const program=gl.createProgram();
  for(const [type,src] of [[gl.VERTEX_SHADER,vertex],[gl.FRAGMENT_SHADER,fragment]]){
    const s=gl.createShader(type);
    gl.shaderSource(s,src);gl.compileShader(s);
    if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s));
    gl.attachShader(program,s);gl.deleteShader(s);
  }
  gl.linkProgram(program);
  if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program));
  return program;
}

const {sin,cos,abs,sign,PI}=Math;
const power=(x,e)=>sign(x)*abs(x)**e;
const polar=e=>(a,b)=>[power(sin(a)*cos(b),e),power(sin(b),e),power(cos(a)*cos(b),e)];
function ear(a,b){
  const t=(1+sin(b))/2,r=1.34*(1-t)**.73*Math.min(1,cos(b)*2.2);
  return [r*sin(a),2*t-1,r*cos(a)];
}
function spark(a,b){
  return [power(cos(a),2.65)*cos(b),power(sin(a),2.65)*cos(b),sin(b)];
}
function tube(a,b){return [sin(a),b*2/PI,cos(a)];}
function plane(a,b){return [a/PI-1,b*2/PI,0];}
export async function createRenderer({gl,signal}){
  signal.throwIfAborted();
  gl.activeTexture(gl.TEXTURE0);
  const id=shaderProgram(gl),atlas=makeAtlas(),tex=gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D,tex);
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,true);
  gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,atlas.canvas);
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,false);
  gl.generateMipmap(gl.TEXTURE_2D);
  const parts={
    plane:mesh(gl,plane,1,1,32),head:mesh(gl,polar(.88),48,32,6),
    ball:mesh(gl,polar(1),24,16,128),joint:mesh(gl,polar(1),12,8,256),
    block:mesh(gl,polar(.45),24,16,96),cone:mesh(gl,ear,24,20,16),
    tube:mesh(gl,tube,14,1,256),spark:mesh(gl,spark,40,10,48)
  };
  const batches=Object.values(parts);
  const at=k=>gl.getUniformLocation(id,k);
  const lens=at("lens"),beat=at("beat"),dancers=at("dancers");
  const spatial=at("spatial"),stageToClip=at("stageToClip");
  let previous=-1,available=-1,epoch=-1;
  return {
    prepare(frame){
      const time=Math.min(899,Math.floor(frame.time*60+.00001))/60;
      if(time===previous && frame.features.available===available && frame.epoch===epoch)return;
      for(const m of batches)m.reset();
      const b=time*32/15;
      const positions=dance(parts,atlas.regions,b,frame.features.values);
      gl.useProgram(id);
      gl.uniform4fv(dancers,positions);
      gl.uniform1f(beat,b);
      for(const m of batches)m.upload();
      previous=time;
      available=frame.features.available;
      epoch=frame.epoch;
    },
    draw(view,target){
      gl.bindFramebuffer(gl.FRAMEBUFFER,target.framebuffer);
      gl.viewport(...target.viewport);
      gl.useProgram(id);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D,tex);
      const xr=view.kind==="stage";
      gl.uniform1i(spatial,xr?1:0);
      if(xr){
        const eye=new DOMMatrix(view.viewFromWorld);
        const pose=eye.inverse();
        gl.uniform3fv(lens,stageCamera(view.screen,[pose.m41,pose.m42,pose.m43]));
        const m=new DOMMatrix(view.clipFromView).multiplySelf(eye)
          .multiplySelf(new DOMMatrix(stageToWorld(view.screen)));
        gl.uniformMatrix4fv(stageToClip,false,m.toFloat32Array());
      }else{
        gl.uniform3fv(lens,stageCamera());
        gl.enable(gl.SCISSOR_TEST);
        gl.scissor(...target.viewport);
        gl.clearColor(.1,.07,.54,1);
        gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
        gl.disable(gl.SCISSOR_TEST);
      }
      gl.disable(gl.BLEND);
      gl.enable(gl.DEPTH_TEST);gl.depthFunc(gl.LESS);
      for(const m of batches)m.draw();
      gl.disable(gl.DEPTH_TEST);
      gl.bindVertexArray(null);
    },
    dispose(){
      for(const m of batches)m.dispose();
      gl.deleteTexture(tex);
      gl.deleteProgram(id);
    }
  };
}
