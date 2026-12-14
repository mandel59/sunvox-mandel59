#include "engine.h"
F t,day,radius,horizon,rays,glass,drift,fade,blur,spin,local;
P sun;
F bass,pluck,hiss;
int scale=2;
bool poster=false;
#include "scenes.h"
void render(F at,F opacity=1){
  t=at;local=t>=104?t-104:t;
  auto beat=hit(t);bass=beat.bass;pluck=beat.pluck;hiss=beat.hiss;
  day=ss(55,65,t);sun={1340,390};radius=215;horizon=732;rays=1;glass=0;drift=t*40;
  fade=ss(116,113,t);blur=0;spin=-t*pi/56;
  layout();
  UseProgram(shader);
  uniform("clockwork",t,bass,pluck,hiss);
  uniform("sky",day,sun.x,sun.y,radius);
  uniform("fx",horizon,rays,glass,drift);
  uniform("finish",fade,1,blur,spin);
  uniform("view",local,scale==2?1:0);
  base.bind();screen(0);landscape();flush();base.mip();
  water.bind();screen(1,base.tex);foreground();flush();water.mip();
  output.bind();screen(2,water.tex,opacity);
}
int main(int argc,char**argv)try{
  if(argc<5)throw runtime_error("film source.wav outdir proof|test|film width [sample times ...]");
  string out=argv[2];
  for(int i:{1,2}) if(string(argv[i]).find_first_of("\"%\r\n")!=string::npos)throw runtime_error("Invalid path");
  int w=atoi(argv[4]),h=w*9/16;
  if(w<320||w%32)throw runtime_error("Frame width must be a multiple of 32");
  bool proof=string(argv[3])=="proof",test=string(argv[3])=="test";
  int fps=test?30:60;
  if(!proof&&!test&&string(argv[3])!="film")throw runtime_error("Unknown mode");
  analyze(argv[1]);initGL();makeAtlas();
  base.init(w*scale,h*scale);water.init(w*scale,h*scale);output.init(w,h);
  shader=program(readfile("print.frag"));
  flat=program(R"(#version 330
  uniform sampler2D img;uniform vec4 lens;
  in vec2 uv;in vec4 col;in vec2 glyph;out vec4 result;
  void main(){
    if(lens.z>0. && distance(uv*vec2(1920,1080),lens.xy)>lens.z)discard;
    result=col;if(glyph.x>0.)result.a*=texture(img,glyph).r;
  })");
  vector<unsigned char> pixels(w*h*4);
  string size=to_string(w)+"x"+to_string(h);
  string cmd="ffmpeg -hide_banner -loglevel error -y -f rawvideo -pixel_format bgra -video_size "+size+
   " -framerate "+to_string(fps)+" -i pipe:0 -i \""+argv[1]+"\" -map 0:v:0 -map 1:a:0 -vf scale=out_color_matrix=bt709:out_range=tv,format=yuv420p -c:v h264_nvenc -preset p6 -tune hq -rc vbr -cq 17 -b:v 0 -maxrate 60M -bufsize 90M -multipass fullres -spatial-aq 1 -aq-strength 6 -bf 3 -g "+to_string(2*fps)+
   " -colorspace bt709 -color_primaries bt709 -color_trc bt709 -c:a aac -b:a 320k -movflags +faststart -metadata title=TIDEWIRE-Portal \""+out+(test?"/check.mp4":"/TIDEWIRE-Portal.mp4")+"\"";
  FILE* pipe=proof?nullptr:_popen(cmd.c_str(),"wb");
  if(!pipe&&!proof)throw runtime_error("ffmpeg failed to launch");
  auto start=chrono::steady_clock::now();
  int frames=proof?argc-5:116*fps;
  for(int i=0;i<frames;i++){
    // Keep exact frame boundaries even under fast-math reciprocal folding.
    const int sec=i/fps;
    F at=proof?atof(argv[5+i]):F(sec)+F(i%fps)/fps;
    poster=proof&&at<0;
    if(poster)at=75.35f;
    bool fast=(sec>=8&&sec<68)||(sec>=72&&sec<104);
    // Never accumulate samples across a cut. Test the integer frame, not time in floats.
    bool cut=i%fps==0 && (sec==8||sec==16||sec==24||sec==32||sec==40||
                          sec==44||sec==68||sec==72||sec==80||sec==88||sec==96);
    if(!test&&!proof&&fast&&!cut){
      F shutter=(at>=32&&at<40?.192f:.144f)/fps;
      render(at-shutter);render(at,.5f);render(at+shutter,1.f/3);
    }else render(at);
    glReadPixels(0,0,w,h,GL_BGRA,GL_UNSIGNED_BYTE,pixels.data());
    if(auto err=glGetError())throw runtime_error("GL error "+to_string(err));
    if(proof){
      BITMAPFILEHEADER head={};head.bfType=0x4d42;head.bfOffBits=54;head.bfSize=54+pixels.size();
      BITMAPINFOHEADER b={};b.biSize=40;b.biWidth=w;b.biHeight=-h;b.biPlanes=1;b.biBitCount=32;b.biSizeImage=pixels.size();
      ofstream file(out+"/at"+argv[5+i]+".bmp",ios::binary);
      file.write((char*)&head,14);file.write((char*)&b,40);file.write((char*)pixels.data(),pixels.size());
      if(!file)throw runtime_error("saving proof");
    }else if(fwrite(pixels.data(),1,pixels.size(),pipe)!=pixels.size())throw runtime_error("ffmpeg stopped");
    if(i%240==0||i==frames-1)fprintf(stderr,"%d/%d, %.2fs\n",i+1,frames,chrono::duration<double>(chrono::steady_clock::now()-start).count());
  }
  if(pipe&&_pclose(pipe))throw runtime_error("encoding");
  return 0;
}catch(const exception& e){fprintf(stderr,"ERROR %s\n",e.what());return 1;}
