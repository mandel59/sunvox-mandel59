// Small, windowless OpenGL print animation renderer. Framebuffer coordinates grow down.
#define NOMINMAX
#define WIN32_LEAN_AND_MEAN
#include <windows.h>
#include <GL/gl.h>
#include <GL/glext.h>
#include <algorithm>
#include <cmath>
#include <cstdlib>
#include <cstdio>
#include <cstdint>
#include <string>
#include <vector>
#include <array>
#include <fstream>
#include <iterator>
#include <stdexcept>
#include <chrono>
using namespace std;
using F=float;
const F pi=3.14159265f,tau=2*pi;
F sat(F x){return clamp(x,0.f,1.f);}
F mix(F a,F b,F s){return a+(b-a)*s;}
F ss(F a,F b,F t){F q=sat((t-a)/(b-a));return q*q*(3-2*q);}
F sq(F t){return t*t;}
F mod(F a,F b){return a-b*floorf(a/b);}
F rand1(int i){
  uint32_t x=uint32_t(i); x^=x>>16;x*=0x7feb352du;x^=x>>15;x*=0x846ca68bu;
  x^=x>>16;return (x&0xffffff)/16777216.f;
}
struct P{
  F x=0,y=0;
  P operator+(P a)const{return {x+a.x,y+a.y};}
  P operator-(P a)const{return {x-a.x,y-a.y};}
  P operator*(F a)const{return {x*a,y*a};}
  P perp()const{return {-y,x};}
  F len()const{return sqrtf(x*x+y*y);}
  P unit()const{return (*this)*(1.f/max(.0001f,len()));}
};
P polar(F a,F r=1){return {r*cosf(a),r*sinf(a)};}
P mix(P a,P b,F f){return a+(b-a)*f;}
P bez(P a,P b,P c,P d,F t){F j=1-t;return a*(j*j*j)+b*(3*j*j*t)+c*(3*j*t*t)+d*(t*t*t);}
struct C{
  F r,g,b,a;
  C(int h=0xffffff,F v=1):r((h>>16)/255.f),g(((h>>8)&255)/255.f),b((h&255)/255.f),a(v){}
  C(F R,F G,F B,F A):r(R),g(G),b(B),a(A){}
  C operator*(F v)const{return {r,g,b,a*v};}
};
C mix(C a,C b,F v){return {mix(a.r,b.r,v),mix(a.g,b.g,v),mix(a.b,b.b,v),mix(a.a,b.a,v)};}
const C ink=0x1a0c32, dark=0x301044, plum=0x50145f, violet=0x7a2787, iris=0xb34592,
  rose=0xee659e, pink=0xff99c9, peach=0xffbcae, gold=0xffe793, cream=0xfff3cc;
struct Vertex{P p; C c; P uv;};
vector<Vertex> vertices;
void tri(P a,P b,P c,C col){
  if(col.a<=0) return;
  vertices.insert(vertices.end(),{{a,col,{}},{b,col,{}},{c,col,{}}});
}
void quad(P a,P b,P c,P d,C s,C e){
  if(max(s.a,e.a)<=0) return;
  vertices.insert(vertices.end(),{{a,s,{}},{b,s,{}},{c,e,{}},{a,s,{}},{c,e,{}},{d,e,{}}});
}
void quad(P a,P b,P c,P d,C s){quad(a,b,c,d,s,s);}
void rect(F x,F y,F w,F h,C c){quad({x,y},{x+w,y},{x+w,y+h},{x,y+h},c);}
void grad(F x,F y,F w,F h,C c,C d){quad({x,y},{x+w,y},{x+w,y+h},{x,y+h},c,d);}
void line(P a,P b,F w,C c,F w2=-1){
  if(w<=0||c.a<=0) return;
  P n=(b-a).perp().unit()*.5f,p=n*w,q=n*(w2<0?w:w2);
  quad(a-p,a+p,b+q,b-q,c);
}
void path(initializer_list<P> ps,F w,C c){
  P a=*ps.begin();for(auto b:ps){line(a,b,w,c);a=b;}
}
void poly(initializer_list<P> ps,C c){
  P a=*ps.begin(),b=a;for(auto p:ps){tri(a,b,p,c);b=p;}
}
void ellipse(P p,F rx,F ry,C c,int n=0){
  if(rx<=0||ry<=0||c.a<=0||p.x+rx<0||p.x-rx>1920||p.y+ry<0||p.y-ry>1080)return;
  if(!n)n=clamp(int(sqrtf(max(rx,ry))*6),10,256);
  P a=p+P{rx,0};
  for(int i=1;i<=n;i++){F u=i*tau/n;P b=p+P{rx*cosf(u),ry*sinf(u)};tri(p,a,b,c);a=b;}
}
void dot(P p,F r,C c){ellipse(p,r,r,c);}
void arc(P p,F rx,F ry,F a,F b,F w,C c,int n=0){
  if(w<=0||c.a<=0)return;
  if(!n)n=clamp(int(abs(b-a)*sqrtf(max(rx,ry))*1.6f),8,420);
  auto edge=[&](F f,F side){return p+P{rx*cosf(f),ry*sinf(f)}+P{ry*cosf(f),rx*sinf(f)}.unit()*(side*w*.5f);};
  P x=edge(a,-1),y=edge(a,1);
  for(int i=1;i<=n;i++){F f=mix(a,b,F(i)/n);P z=edge(f,1),r=edge(f,-1);quad(x,y,z,r,c);x=r;y=z;}
}
void ring(P p,F r,F w,C c){arc(p,r,r,0,tau,w,c);}
void roundbox(F x,F y,F w,F h,F r,C c){
  r=min(r,min(w,h)*.5f);
  rect(x+r,y,w-2*r,h,c);rect(x,y+r,r,h-2*r,c);rect(x+w-r,y+r,r,h-2*r,c);
  for(int i=0;i<4;i++){
    P p={x+(i==0||i==3?w-r:r),y+(i<2?h-r:r)};
    for(int j=0;j<12;j++){F a=(i*12+j)*pi/24;tri(p,p+polar(a,r),p+polar(a+pi/24,r),c);}
  }
}
void curve(P a,P b,P c,P d,F w,C col,F w2=-1,int n=28){
  P x=a;
  for(int j=1;j<=n;j++){
    F f=F(j)/n;P y=bez(a,b,c,d,f);F end=w2<0?w:w2;
    line(x,y,mix(w,end,f-1.f/n),col,mix(w,end,f));x=y;
  }
}
void star(P p,F r,C c,F spin=0,F ratio=1){
  if(r<.3||c.a<=0)return;
  for(int i=0;i<4;i++){
    P u=polar(spin+i*pi/2,r*(i%2?ratio:1)),v=polar(spin+(i+1)*pi/2,r*(i%2?1:ratio));
    P a=p+u;
    for(int j=1;j<=8;j++){F f=j/8.f;P b=p+u*sq(1-f)+v*sq(f);tri(p,a,b,c);a=b;}
  }
}

// Derive three continuous animation controls from the supplied stereo master.
// 200 Hz envelope follower with 5 ms lookahead and a transient-sensitive release.
struct Hit{F bass=0,pluck=0,hiss=0;};
vector<Hit> env;
void analyze(string wav){
  ifstream f(wav,ios::binary);
  vector<unsigned char> pcm(istreambuf_iterator<char>(f),{});
  if(pcm.size()!=44+44100*6*116 || pcm[34]!=24 || pcm[22]!=2)throw runtime_error("Expected 116s, 24bit 44.1k stereo PCM");
  auto sample=[&](int i){auto b=pcm.data()+44+i*3;return ((int8_t)b[2]*65536+b[1]*256+b[0])/8388608.f;};
  F lo=0,lo2=0,hi=0;Hit prev;
  for(int k=0;k<116*200;k++){
    F a=0,b=0,c=0;
    for(int i=k*441/2;i<(k+1)*441/2;i++){
      F v=.5f*(sample(2*i)+sample(2*i+1));
      lo+=(v-lo)*.017f;lo2+=(lo-lo2)*.017f;hi+=(v-hi)*.38f;
      a+=sq(lo2);b+=sq(hi-lo);c+=sq(v-hi);
    }
    prev.bass=max(sat(sqrtf(a/220)*5.5f),prev.bass*.958f);
    prev.pluck=max(sat(sqrtf(b/220)*4.8f),prev.pluck*.952f);
    prev.hiss=max(sat(sqrtf(c/220)*14.f),prev.hiss*.939f);
    env.push_back(prev);
  }
}
Hit hit(F t){return env[clamp(int(t*200)+1,0,int(env.size())-1)];}

#define GLPROCS(X) \
 X(CREATESHADER,CreateShader) X(SHADERSOURCE,ShaderSource) X(COMPILESHADER,CompileShader) \
 X(GETSHADERIV,GetShaderiv) X(GETSHADERINFOLOG,GetShaderInfoLog) X(CREATEPROGRAM,CreateProgram) \
 X(ATTACHSHADER,AttachShader) X(LINKPROGRAM,LinkProgram) X(GETPROGRAMIV,GetProgramiv) \
 X(GETPROGRAMINFOLOG,GetProgramInfoLog) X(USEPROGRAM,UseProgram) X(GENBUFFERS,GenBuffers) \
 X(BINDBUFFER,BindBuffer) X(BUFFERDATA,BufferData) X(ENABLEVERTEXATTRIBARRAY,EnableVertexAttribArray) \
 X(VERTEXATTRIBPOINTER,VertexAttribPointer) X(GETUNIFORMLOCATION,GetUniformLocation) X(UNIFORM4F,Uniform4f) \
 X(GENFRAMEBUFFERS,GenFramebuffers) X(BINDFRAMEBUFFER,BindFramebuffer) X(FRAMEBUFFERTEXTURE2D,FramebufferTexture2D) \
 X(GENERATEMIPMAP,GenerateMipmap) X(CHECKFRAMEBUFFERSTATUS,CheckFramebufferStatus)
#define DECLARE(T,N) PFNGL##T##PROC N;
GLPROCS(DECLARE)
void initGL(){
  HWND hwnd=CreateWindowA("STATIC","",WS_POPUP,0,0,32,32,nullptr,0,GetModuleHandle(0),nullptr);
  HDC dc=GetDC(hwnd);
  PIXELFORMATDESCRIPTOR fmt={};fmt.nSize=sizeof(fmt);fmt.nVersion=1;
  fmt.dwFlags=PFD_DRAW_TO_WINDOW|PFD_SUPPORT_OPENGL|PFD_DOUBLEBUFFER;
  fmt.iPixelType=PFD_TYPE_RGBA;fmt.cColorBits=32;
  SetPixelFormat(dc,ChoosePixelFormat(dc,&fmt),&fmt);
  if(!wglMakeCurrent(dc,wglCreateContext(dc)))throw runtime_error("OpenGL context");
  fprintf(stderr,"%s | %s\n",glGetString(GL_RENDERER),glGetString(GL_VERSION));
  #define FETCH(T,N) N=(PFNGL##T##PROC)wglGetProcAddress("gl"#N);if(!N)throw runtime_error(#N);
  GLPROCS(FETCH)
  glDisable(GL_DITHER);glBlendFunc(GL_SRC_ALPHA,GL_ONE_MINUS_SRC_ALPHA);
  GLuint vbo;GenBuffers(1,&vbo);BindBuffer(GL_ARRAY_BUFFER,vbo);
  for(int i=0;i<3;i++)EnableVertexAttribArray(i);
  VertexAttribPointer(0,2,GL_FLOAT,false,sizeof(Vertex),0);
  VertexAttribPointer(1,4,GL_FLOAT,false,sizeof(Vertex),(void*)sizeof(P));
  VertexAttribPointer(2,2,GL_FLOAT,false,sizeof(Vertex),(void*)(sizeof(P)+sizeof(C)));
  vertices.reserve(450000);
}
string readfile(const char* f){ifstream fp(f);if(!fp) throw runtime_error(f);return string(istreambuf_iterator<char>(fp),{});}
GLuint program(string frag){
  GLuint prog=CreateProgram();
  string vert=R"(#version 330
  layout(location=0)in vec2 p;layout(location=1)in vec4 c;layout(location=2)in vec2 st;
  out vec2 uv; out vec4 col;out vec2 glyph;
  void main(){uv=p/vec2(1920,1080);gl_Position=vec4(uv*2.-1.,0.,1.);col=c;glyph=st;})";
  for(int i=0;i<=1;i++){
    auto s=CreateShader(i?GL_FRAGMENT_SHADER:GL_VERTEX_SHADER);
    auto txt=i?frag.c_str():vert.c_str();ShaderSource(s,1,&txt,0);CompileShader(s);
    int ok;GetShaderiv(s,GL_COMPILE_STATUS,&ok);
    if(!ok){char buf[4096];GetShaderInfoLog(s,sizeof buf,0,buf);throw runtime_error(buf);}
    AttachShader(prog,s);
  }
  LinkProgram(prog);int ok;GetProgramiv(prog,GL_LINK_STATUS,&ok);
  if(!ok){char buf[4096];GetProgramInfoLog(prog,sizeof buf,0,buf);throw runtime_error(buf);}
  return prog;
}
GLuint shader,flat,letters;
GLuint texture(int w,int h,void* bytes=nullptr){
  GLuint tex;glGenTextures(1,&tex);glBindTexture(GL_TEXTURE_2D,tex);
  glTexImage2D(GL_TEXTURE_2D,0,GL_RGBA8,w,h,0,GL_BGRA,GL_UNSIGNED_BYTE,bytes);
  glTexParameteri(GL_TEXTURE_2D,GL_TEXTURE_MIN_FILTER,GL_LINEAR);
  glTexParameteri(GL_TEXTURE_2D,GL_TEXTURE_MAG_FILTER,GL_LINEAR);
  glTexParameteri(GL_TEXTURE_2D,GL_TEXTURE_WRAP_S,GL_CLAMP_TO_EDGE);
  glTexParameteri(GL_TEXTURE_2D,GL_TEXTURE_WRAP_T,GL_CLAMP_TO_EDGE);
  return tex;
}
struct Canvas{
  int w,h;GLuint fbo,tex;
  void init(int width,int height){
    w=width;h=height;tex=texture(w,h);
    GenFramebuffers(1,&fbo);BindFramebuffer(GL_FRAMEBUFFER,fbo);
    FramebufferTexture2D(GL_FRAMEBUFFER,GL_COLOR_ATTACHMENT0,GL_TEXTURE_2D,tex,0);
    if(CheckFramebufferStatus(GL_FRAMEBUFFER)!=GL_FRAMEBUFFER_COMPLETE)throw runtime_error("FBO");
  }
  void bind(){BindFramebuffer(GL_FRAMEBUFFER,fbo);glViewport(0,0,w,h);}
  void mip(){glBindTexture(GL_TEXTURE_2D,tex);GenerateMipmap(GL_TEXTURE_2D);
    glTexParameteri(GL_TEXTURE_2D,GL_TEXTURE_MIN_FILTER,GL_LINEAR_MIPMAP_LINEAR);}
} base,water,output;
void flush(bool screen=false,bool accumulate=false){
  if(vertices.empty())return;
  if(!screen){UseProgram(flat);glEnable(GL_BLEND);glBindTexture(GL_TEXTURE_2D,letters);}
  else if(accumulate)glEnable(GL_BLEND);
  else glDisable(GL_BLEND);
  BufferData(GL_ARRAY_BUFFER,sizeof(Vertex)*vertices.size(),vertices.data(),GL_STREAM_DRAW);
  glDrawArrays(GL_TRIANGLES,0,(GLsizei)vertices.size());vertices.clear();
}
void uniform(const char* key,F a,F b=0,F c=0,F d=0){Uniform4f(GetUniformLocation(shader,key),a,b,c,d);}
void screen(int pass,GLuint tex=0,F opacity=1){
  UseProgram(shader);glBindTexture(GL_TEXTURE_2D,tex);uniform("stage",pass,opacity);
  rect(0,0,1920,1080,cream);flush(true,opacity<1);
}
// Single atlas for station signage and the Japanese title.
void makeAtlas(){
  int n=256,w=8*n,h=2*n;
  HDC dc=CreateCompatibleDC(0);BITMAPINFO bi={};bi.bmiHeader.biSize=sizeof(BITMAPINFOHEADER);
  bi.bmiHeader.biWidth=w;bi.bmiHeader.biHeight=-h;bi.bmiHeader.biPlanes=1;bi.bmiHeader.biBitCount=32;
  void* bits;auto bmp=CreateDIBSection(dc,&bi,DIB_RGB_COLORS,&bits,NULL,0);SelectObject(dc,bmp);
  SetBkMode(dc,TRANSPARENT);SetTextColor(dc,RGB(255,255,255));SetTextAlign(dc,TA_CENTER|TA_BASELINE);
  const wchar_t* chars=L"潮待ち線海行朝凪潮待しおまち隧道";
  for(int j=0;j<2;j++){
    auto font=CreateFontW(-210,0,0,0,700,FALSE,FALSE,0,SHIFTJIS_CHARSET,OUT_DEFAULT_PRECIS,0,ANTIALIASED_QUALITY,0,j?L"Yu Gothic":L"Yu Mincho");
    SelectObject(dc,font);for(int i=0;i<8;i++) TextOutW(dc,n*i+128,n*j+202,chars+j*8+i,1);
  }
  GdiFlush();letters=texture(w,h,bits);GenerateMipmap(GL_TEXTURE_2D);
  glTexParameteri(GL_TEXTURE_2D,GL_TEXTURE_MIN_FILTER,GL_LINEAR_MIPMAP_LINEAR);
  DeleteDC(dc);DeleteObject(bmp);
}
void glyphs(P center,F size,F spacing,C c,initializer_list<int> ids){
  F x=center.x-(ids.size()-1)*spacing*.5f;
  for(int k:ids){
    auto v=[&](F u,F v){return Vertex{{x+(u-.5f)*size,center.y+(v-.5f)*size},c,{(k%8+u)/8.f,(k/8+v)*.5f}};};
    vertices.insert(vertices.end(),{v(.001,.001),v(.999,.001),v(.999,.999),v(.001,.001),v(.999,.999),v(.001,.999)});
    x+=spacing;
  }
}
