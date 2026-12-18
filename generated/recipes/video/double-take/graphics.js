// One orthographic WebGL 2 batch for the 1080 × 1920 poster. Only immutable
// outlines and lettering use an atlas. Pose, depth order, curves and meter are
// evaluated for the current audio time, with no frame textures or video input.
const vertex = `#version 300 es
layout(location=0) in vec2 point;
layout(location=1) in vec2 coord;
layout(location=2) in vec3 tint;
layout(location=3) in float type;
out vec2 uv;
flat out vec3 color;
flat out float kind;
void main(){
  uv=coord;
  color=tint;
  kind=type;
  gl_Position=vec4(point/vec2(540.,-960.)+vec2(-1.,1.),0.,1.);
}`;
const fragment = `#version 300 es
precision highp float;
in vec2 uv;
flat in vec3 color;
flat in float kind;
uniform sampler2D atlas;
uniform float slide;
out vec4 result;

vec3 backdrop(vec2 p) {
  float h=p.y/1490.;
  vec3 c=mix(vec3(39,33,222),vec3(81,66,255),min(h/.64,1.));
  c=mix(c,vec3(119,103,255),clamp((h-.64)/.36,0.,1.));
  float j=floor(p.y/18.+.5);
  float y=18.*j;
  float x=p.x-mod(p.x-9.*mod(j,2.)+9.,18.)+9.;
  float d=length(vec2(x,y)-p);
  float a=clamp(pow(abs(x-540.)/540.,2.)+.25+.27*sin(y/120.),0.,1.);
  float aa=max(.5,fwidth(p.y)*.55);
  c=mix(c,vec3(13,0,167),.43*(1.-smoothstep(4.6*a-aa,4.6*a+aa,d)));
  // Project exactly the ten trapezoidal rows of the checkerboard.
  float v=max(0.,p.y-1280.);
  float row=floor(8.*(sqrt(65.*65.+1920.*v)-65.)/960.);
  float y0=8.125*row+7.5*row*row;
  float r=row+(v-y0)/(15.625+15.*row);
  float col=(p.x-540.)/(57.+19.25*r)-slide;
  float parity=sin(3.14159265*col)*sin(3.14159265*r);
  float w=max(.00001,.55*fwidth(parity));
  vec3 tiles=mix(vec3(53,43,234),vec3(35,28,191),smoothstep(-w,w,parity));
  c=mix(c,tiles,smoothstep(1280.-aa,1280.+aa,p.y));
  return mix(c,vec3(129,119,255),1.-smoothstep(3.-aa,3.+aa,abs(p.y-1279.)))/255.;
}
void main(){
  if(kind==3.) result=vec4(backdrop(uv),1.);
  else if(kind==2.) result=texture(atlas,uv)*vec4(color,1.);
  else if(kind==1.){
    float d=length(uv*2.-1.);
    float w=max(.00001,.5*fwidth(d));
    float a=1.-smoothstep(1.-2.*w,1.,d);
    result=vec4(color*a,a);
  } else result=vec4(color,1.);
}`;

function program(gl) {
  const id = gl.createProgram();
  for (const [type, source] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]]) {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(shader));
    gl.attachShader(id, shader);
    gl.deleteShader(shader);
  }
  gl.linkProgram(id);
  if (!gl.getProgramParameter(id, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(id));
  return id;
}

export function renderer(gl, atlas) {
  const id = program(gl);
  const vao = gl.createVertexArray(), texture = gl.createTexture(), buffer = gl.createBuffer();
  gl.bindVertexArray(vao);
  gl.useProgram(id);
  const slide = gl.getUniformLocation(id, "slide");
  gl.enable(gl.BLEND);
  gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  gl.activeTexture(gl.TEXTURE0);
  gl.bindTexture(gl.TEXTURE_2D, texture);
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, atlas.canvas);
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
  gl.generateMipmap(gl.TEXTURE_2D);
  const data = new Float32Array(8 * 6 * 1024);
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
  gl.bufferData(gl.ARRAY_BUFFER, data.byteLength, gl.DYNAMIC_DRAW);
  for (const [index, width, offset] of [[0,2,0],[1,2,2],[2,3,4],[3,1,7]]) {
    gl.enableVertexAttribArray(index);
    gl.vertexAttribPointer(index, width, gl.FLOAT, false, 32, offset * 4);
  }
  let matrix = [1,0,0,1,0,0], count = 0;
  const stack = [];

  function origin(x, y, angle = 0, sx = 1, sy = sx, shear = 0) {
    stack.push(matrix);
    const [a,b,c,d,e,f] = matrix;
    const co = Math.cos(angle), si = Math.sin(angle);
    const u = (a*co+c*si)*sx, v = (b*co+d*si)*sx;
    matrix = [u,v,(c*co-a*si)*sy+shear*u,(d*co-b*si)*sy+shear*v,a*x+c*y+e,b*x+d*y+f];
  }
  function done() { matrix = stack.pop(); }
  function quad(x,y,w,h,color,type=0,u=0,v=0,du=1,dv=1) {
    const [a,b,c,d,e,f] = matrix;
    const px = a*x+c*y+e, py = b*x+d*y+f;
    const r = (color>>16)/255, g = ((color>>8)&255)/255, blue = (color&255)/255;
    function corner(i,j) {
      data[count++] = px+i*w*a+j*h*c;
      data[count++] = py+i*w*b+j*h*d;
      data[count++] = u+i*du;
      data[count++] = v+j*dv;
      data[count++] = r;
      data[count++] = g;
      data[count++] = blue;
      data[count++] = type;
    }
    corner(0,0); corner(1,0); corner(1,1);
    corner(0,0); corner(1,1); corner(0,1);
  }
  function sprite(key, tint=0xffffff) {
    const { x,y,w,h,u,v,du,dv } = atlas.regions.get(key);
    quad(x,y,w,h,tint,2,u,v,du,dv);
  }
  function oval(x,y,w,h,fill,edge,width=0,angle=0) {
    if (angle) { origin(x,y,angle); x=0; y=0; }
    if (edge) {
      quad(x-w-width/2,y-h-width/2,2*w+width,2*h+width,edge,1);
      w-=width/2; h-=width/2;
    }
    quad(x-w,y-h,2*w,2*h,fill,1);
    if (angle) done();
  }
  function stroke(points, color, width) {
    const r = width/2;
    for (let i=0; i<points.length; i++) {
      const [x,y] = points[i];
      oval(x,y,r,r,color);
      if (i === 0) continue;
      const dx=points[i-1][0]-x, dy=points[i-1][1]-y;
      origin(x,y,Math.atan2(dy,dx));
      quad(0,-r,Math.hypot(dx,dy),width,color);
      done();
    }
  }
  let offset;
  function begin(beat) {
    count = 0;
    offset = .65*Math.sin(beat*Math.PI/4);
    quad(0,0,1080,1920,0,3,0,0,1080,1920);
  }
  function end() {
    if (stack.length || count>data.length) throw Error("Invalid drawing batch");
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferSubData(gl.ARRAY_BUFFER,0,data,0,count);
  }
  function draw() {
    gl.disable(gl.DEPTH_TEST);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);
    gl.useProgram(id);
    gl.uniform1f(slide,offset);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D,texture);
    gl.bindVertexArray(vao);
    gl.drawArrays(gl.TRIANGLES,0,count/8);
    gl.bindVertexArray(null);
    gl.disable(gl.BLEND);
  }
  function dispose() {
    gl.deleteVertexArray(vao);
    gl.deleteBuffer(buffer);
    gl.deleteTexture(texture);
    gl.deleteProgram(id);
  }
  return { origin,done,sprite,oval,stroke,begin,end,draw,dispose };
}
