using size_t=__SIZE_TYPE__;
using uint32_t=unsigned;
namespace std {
template<class T> class initializer_list {
  const T *elems;
  size_t n;
 public:
  const T* begin() const{return elems;}
  const T* end() const{return elems+n;}
  size_t size() const{return n;}
};
}
using namespace std;
template<class T,int N>struct array{
 T data[N];
 T& operator[](size_t n){return data[n];}
 const T& operator[](size_t n)const{return data[n];}
};
template<class T>T min(T a,T b){return a<b?a:b;}
template<class T>T max(T a,T b){return a>b?a:b;}
template<class T>T clamp(T v,T a,T b){return max(a,min(b,v));}
float abs(float x){return __builtin_fabsf(x);}
float sqrtf(float x){return __builtin_sqrtf(x);}
float floorf(float x){return __builtin_floorf(x);}
extern "C" {
__attribute__((import_module("env"),import_name("sin"))) float sinf(float);
__attribute__((import_module("env"),import_name("cos"))) float cosf(float);
__attribute__((import_module("env"),import_name("pow"))) float powf(float,float);
__attribute__((import_module("env"),import_name("exp"))) float expf(float);
__attribute__((import_module("env"),import_name("batch"))) void batch(void*,int,float,float,float);
}
float sin(float x){return sinf(x);}
float cos(float x){return cosf(x);}

#include "math.inc"
// Temporary freestanding vertex buffers. The wasm binary has no precomputed frames.
static_assert(sizeof(Vertex)==32);
alignas(Vertex) unsigned char storage[32*262144], scratch[32*65536];
template<class T>struct vector {
 T *data; size_t count,cap;
 vector():data((T*)storage),count(0),cap(262144){}
 vector(T* first,T* last):data((T*)scratch),count(last-first),cap(65536){
   if(count>cap)__builtin_trap();
   __builtin_memcpy(data,first,count*sizeof(T));
 }
 T *begin(){return data;}
 T *end(){return data+count;}
 T& operator[](size_t i){return data[i];}
 void resize(size_t i){if(i>cap)__builtin_trap();count=i;}
 size_t size()const{return count;}
 void insert(T*,initializer_list<T> list){
   if(count+list.size()>cap)__builtin_trap();
   __builtin_memcpy(end(),list.begin(),sizeof(T)*list.size());
   count+=list.size();
 }
};

#include "art.inc"
F t,day,radius,horizon,rays,glass,drift,fade,blur,spin,local;
P sun;
F bass,pluck,hiss;
constexpr bool poster=false;
using GLint=int;
constexpr int flat=0;
void UseProgram(int){}
int GetUniformLocation(int,const char*){return 0;}
F lens[3];
void Uniform4f(int,F x,F y,F r,F){lens[0]=x;lens[1]=y;lens[2]=r;}
void flush(){
 if(vertices.size())batch(vertices.begin(),vertices.size(),lens[0],lens[1],lens[2]);
 vertices.resize(0);
}
#include "scenes.h"
F values[20];
extern "C" __attribute__((export_name("frame"))) F* frame(F at,F b,F p,F h){
 t=at;local=t>=104?t-104:t;bass=b;pluck=p;hiss=h;
 day=ss(55,65,t);sun={1340,390};radius=215;horizon=732;rays=1;glass=0;drift=t*40;
 fade=ss(116,113,t);blur=0;spin=-t*pi/56;
 layout();
 F now[]={t,bass,pluck,hiss,day,sun.x,sun.y,radius,horizon,rays,glass,drift,fade,1,blur,spin,local,0,0,0};
 __builtin_memcpy(values,now,sizeof now);
 return values;
}
extern "C" __attribute__((export_name("back"))) void back(){landscape();flush();}
extern "C" __attribute__((export_name("front"))) void front(){foreground();flush();}
