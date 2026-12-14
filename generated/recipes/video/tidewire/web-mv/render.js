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
function link(vertex,fragment){
  const p=gl.createProgram();
  for(const [kind,src] of [[gl.VERTEX_SHADER,vertex],[gl.FRAGMENT_SHADER,fragment]]){
    const shader=gl.createShader(kind);
    gl.shaderSource(shader,src);gl.compileShader(shader);
    if(!gl.getShaderParameter(shader,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(shader));
    gl.attachShader(p,shader);gl.deleteShader(shader);
  }
  gl.linkProgram(p);
  if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(p));
  return p;
}
function texture(){
  const tex=gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D,tex);
  for(const axis of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(gl.TEXTURE_2D,axis,gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
  return tex;
}
function initRenderer(){
  const screen=link(`#version 300 es
    precision highp float;out vec2 uv;uniform vec4 stage;
    void main(){
      vec2 xy=vec2((gl_VertexID<<1)&2,gl_VertexID&2);
      uv=xy;
      if(stage.x>1.5)uv.y=1.-uv.y;
      gl_Position=vec4(xy*2.-1.,0.,1.);
    }`,$('film').textContent.trim());
  // Keep edge samples inside the glyph quad under MSAA. Otherwise the left
  // edge of cell zero can interpolate a negative UV and bypass the mask.
  const flat=link(`#version 300 es
    layout(location=0)in vec2 p;layout(location=1)in vec4 c;layout(location=2)in vec2 st;
    out vec2 uv;out vec4 col;centroid out vec2 glyph;
    void main(){uv=p/vec2(1920,1080);gl_Position=vec4(uv*2.-1.,0.,1.);col=c;glyph=st;}`,
    `#version 300 es
    precision highp float;uniform sampler2D img;uniform vec4 lens;
    in vec2 uv;in vec4 col;centroid in vec2 glyph;out vec4 result;
    void main(){
      if(lens.z>0. && distance(uv*vec2(1920,1080),lens.xy)>lens.z)discard;
      result=col;if(glyph.x>0.)result.a*=texture(img,glyph).r;
    }`);
  const geometry=gl.createVertexArray(),vbo=gl.createBuffer();
  gl.bindVertexArray(geometry);gl.bindBuffer(gl.ARRAY_BUFFER,vbo);
  for(const [slot,count,offset] of [[0,2,0],[1,4,8],[2,2,24]]){
    gl.enableVertexAttribArray(slot);
    gl.vertexAttribPointer(slot,count,gl.FLOAT,false,32,offset);
  }
  gl.bindVertexArray(null);gl.disable(gl.DITHER);
  gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA);
  const atlas=document.createElement('canvas');
  atlas.width=2048;atlas.height=512;
  const g=atlas.getContext('2d',{alpha:false});
  g.fillStyle='black';g.fillRect(0,0,atlas.width,atlas.height);
  // build.mjs embeds just the used cells. Match the UV indices in glyphs().
  g.fillStyle='white';
  for(const [i,d] of Object.entries(titleCells)){
    // 1000 units per em, with the baseline 80 pixels below the cell center.
    g.setTransform(.21,0,0,-.21,(i%8)*256+23,(i>>3)*256+208);
    g.fill(new Path2D(d));
  }
  const letters=texture();
  gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,atlas);
  gl.generateMipmap(gl.TEXTURE_2D);
  const slots=['clockwork','sky','fx','finish','view','stage'].map(k=>gl.getUniformLocation(screen,k));
  const layers=[0,1].map(()=>({fb:gl.createFramebuffer(),tex:texture()}));
  const samples=gl.getInternalformatParameter(gl.RENDERBUFFER,gl.RGBA8,gl.SAMPLES).find(n=>n<=4&&n>=2)||0;
  return {screen,flat,geometry,vbo,letters,slots,layers,samples,ms:null,lens:gl.getUniformLocation(flat,'lens'),w:0,h:0};
}
function batch(ptr,count,cx,cy,r){
  const {flat,geometry,vbo,letters,lens}=visual;
  gl.useProgram(flat);gl.bindVertexArray(geometry);
  gl.bindTexture(gl.TEXTURE_2D,letters);gl.enable(gl.BLEND);
  gl.uniform4f(lens,cx,cy,r,0);gl.bindBuffer(gl.ARRAY_BUFFER,vbo);
  gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(api.memory.buffer,ptr,count*8),gl.STREAM_DRAW);
  gl.drawArrays(gl.TRIANGLES,0,count);
}
function paint(seconds){
  displayTime=seconds;
  if(!visual||!api||gl.isContextLost())return;
  const {screen,layers,slots,letters,w,h,ms}=visual;
  const k=Math.min(total*200-1,Math.floor(seconds*200)+1)*3;
  const ptr=api.frame(seconds,envelope[k]/255,envelope[k+1]/255,envelope[k+2]/255);
  const u=new Float32Array(api.memory.buffer,ptr,20);
  const bias=Math.log2(w/3840);
  gl.useProgram(screen);
  for(let i=0;i<3;i++)gl.uniform4fv(slots[i],u,i*4,4);
  gl.uniform4f(slots[3],u[12],1,Math.max(0,u[14]+bias),u[15]);
  gl.uniform4f(slots[4],u[16],0,bias,0);
  for(let pass=0;pass<3;pass++){
    gl.useProgram(screen);gl.bindVertexArray(null);gl.disable(gl.BLEND);
    gl.bindFramebuffer(gl.FRAMEBUFFER,pass<2?(ms?.fb??layers[pass].fb):null);
    gl.bindTexture(gl.TEXTURE_2D,pass?layers[pass-1].tex:letters);
    gl.uniform4f(slots[5],pass,1,0,0);gl.drawArrays(gl.TRIANGLES,0,3);
    if(pass===0)api.back();
    if(pass===1)api.front();
    if(pass<2){
      if(ms){
        gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER,layers[pass].fb);
        gl.blitFramebuffer(0,0,w,h,0,0,w,h,gl.COLOR_BUFFER_BIT,gl.NEAREST);
      }
      gl.bindFramebuffer(gl.FRAMEBUFFER,null);
      gl.bindTexture(gl.TEXTURE_2D,layers[pass].tex);
      gl.generateMipmap(gl.TEXTURE_2D);
    }
  }
}
function allocate(w,h){
  const limit=gl.getParameter(gl.MAX_TEXTURE_SIZE);
  const [mx,my]=gl.getParameter(gl.MAX_VIEWPORT_DIMS);
  if(w>Math.min(limit,mx)||h>Math.min(limit,my))throw Error('Texture too large');
  art.width=w;art.height=h;
  if(gl.drawingBufferWidth!==w||gl.drawingBufferHeight!==h)throw Error('Drawing buffer size');
  gl.viewport(0,0,w,h);
  for(const {fb,tex} of visual.layers){
    gl.bindTexture(gl.TEXTURE_2D,tex);
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA8,w,h,0,gl.RGBA,gl.UNSIGNED_BYTE,null);
    gl.bindFramebuffer(gl.FRAMEBUFFER,fb);
    gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,tex,0);
    if(gl.checkFramebufferStatus(gl.FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE)throw Error('Incomplete framebuffer');
  }
  // Keep the railings, type and stars antialiased. Both passes share one
  // transient target. Avoid the extra memory at larger than full HD.
  if(visual.ms){
    gl.deleteFramebuffer(visual.ms.fb);gl.deleteRenderbuffer(visual.ms.buffer);visual.ms=null;
  }
  if(visual.samples && w*h<=1920*1080){
    const fb=gl.createFramebuffer(),buffer=gl.createRenderbuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER,fb);gl.bindRenderbuffer(gl.RENDERBUFFER,buffer);
    gl.renderbufferStorageMultisample(gl.RENDERBUFFER,visual.samples,gl.RGBA8,w,h);
    gl.framebufferRenderbuffer(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.RENDERBUFFER,buffer);
    if(gl.checkFramebufferStatus(gl.FRAMEBUFFER)===gl.FRAMEBUFFER_COMPLETE)visual.ms={fb,buffer};
    else{gl.deleteFramebuffer(fb);gl.deleteRenderbuffer(buffer);gl.getError()}
  }
  visual.w=w;visual.h=h;
  paint(displayTime);
  if(gl.getError()!==gl.NO_ERROR)throw Error('WebGL allocation');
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
  const loaded=await WebAssembly.instantiate(bytes,{env:{sin:Math.sin,cos:Math.cos,pow:Math.pow,exp:Math.exp,batch}});
  api=loaded.instance.exports;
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
