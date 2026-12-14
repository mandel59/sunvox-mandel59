#version 330
in vec2 uv;
out vec4 result;
uniform sampler2D img;
uniform vec4 stage,clockwork,sky,fx,finish,view;
#define t clockwork.x
#define bass clockwork.y
#define pluck clockwork.z
#define hiss clockwork.w
#define day sky.x
#define sun sky.yz
#define radius sky.w
#define horizon fx.x
#define rays fx.y
#define glass fx.z
#define drift fx.w
#define fade finish.x
#define paper finish.y
#define blur finish.z
#define spin finish.w
const vec2 res=vec2(1920,1080);
const float pi=3.14159265;
const vec3 ink=vec3(26,12,50)/255.,dark=vec3(48,16,68)/255.,plum=vec3(80,20,95)/255.,
violet=vec3(122,39,135)/255.,rose=vec3(238,101,158)/255.,pink=vec3(255,153,201)/255.,
peach=vec3(255,188,174)/255.,gold=vec3(255,231,147)/255.,cream=vec3(255,243,204)/255.;
float sat(float v){return clamp(v,0.,1.);}
float s(float a,float b,float z){float v=sat((z-a)/(b-a));return v*v*(3.-2.*v);}
float hash(vec2 p){
 vec3 p3=fract(p.xyx*vec3(.1031,.1030,.0973));
 p3+=dot(p3,p3.yzx+33.33);return fract((p3.x+p3.y)*p3.z);
}
float n(vec2 p){
 vec2 a=floor(p),f=fract(p);f=f*f*(3.-2.*f);
 return mix(mix(hash(a),hash(a+vec2(1,0)),f.x),mix(hash(a+vec2(0,1)),hash(a+1.),f.x),f.y);
}
float fb(vec2 p){return n(p)*.51+n(p*2.13+17.)*.26+n(p*4.31+31.)*.15+n(p*8.7)*.08;}
vec3 skyPrint(vec2 p){
 vec2 d=p-sun;float r=length(d);float a=atan(d.y,d.x)+spin;
 float h=sat(p.y/max(550.,horizon));
 vec3 night=mix(ink,violet,h*.94);
 night=mix(night,rose,s(.52,1.15,h));
 vec3 dawn=mix(mix(violet,pink,s(-.22,.65,h)),gold,s(.50,1.08,h));
 vec3 col=mix(night,dawn,day);
 float section=mod(a*7./pi,2.);
 float wedge=s(.007,.013,fract(section))*s(.802,.795,fract(section));
 vec3 pigment=mix(violet,gold,step(1.,section));
 float l=max(1.,radius);
 float scale=r/l;
 // Soften the printed rays at the tunnel mouth without dimming the sun.
 float fan=1.-.84*s(62.,64.,t)*s(74.,70.,t);
 col=mix(col,pigment,(.055+.18*day)*fan*rays*wedge*exp(-.12*scale));
 col+=vec3(.18,.08,.03)*exp(-scale*.90)*rays;
 // Etched rings and the sleeve's alternating purple and yellow blades.
 float rim=s(2.2,0.,abs(r-l*1.13))+s(1.25,0.,abs(r-l*1.16));
 col=mix(col,gold,rim*.68*fan*rays);
 float corona=s(1.53,1.,scale);
 float thin=s(1.,.0,abs(fract(a*56./pi)-.5)*r*.10);
 col=mix(col,gold,.57*fan*rays*thin*corona*s(1.15,1.18,scale));
 vec3 disc=mix(gold,cream,s(1.,0.,scale)*.65);
 disc=mix(disc,mix(pink,pigment,wedge),s(.58,1.0,scale)*(.27+.38*day));
 col=mix(col,disc,s(l+1.,l-1.,r)*rays);
 col=mix(col,cream,.94*rays*s(2.3,0.,abs(r-l)));
 // Ragged, stretched clouds with sharp screen-printed edges.
 vec2 v=vec2((p.x+drift)*.00265,p.y*.019);
 v.y+=.24*sin(v.x*2.2+t*.12)+.15*n(v);
 float fog=fb(v+vec2(t*.039,2.7));
 float m=s(.11,.48,h)*s(1.12,.74,h);
 col=mix(col,mix(violet,rose,day),m*(.24*s(.49,.76,fog)+.32*s(.625,.638,fog)));
 col=mix(col,mix(pink,cream,day),m*.6*s(.723,.736,fog));
 col+=vec3(.07,.05,.02)*m*s(.63,.64,fog)*s(.67,.65,fog);
 return col;
}
vec3 ocean(vec2 p){
 float depth=p.y-horizon, z=sat(depth/(1080.-horizon));
 vec2 w=vec2((p.x+drift*.45)/(62.+175.*z),46.*log(1.+depth/87.));
 float b=n(w*vec2(.86,1.7)+vec2(.26,-.95)*t);
 float a=fb(w+vec2(.012,-.49)*t);
 float c=n(w*vec2(3.,6.)+vec2(.64,-1.5)*t);
 float wave=a*.51+b*.28+c*.21;
 vec2 mirror=vec2(p.x+(wave-.5)*(90.+380.*z),
                   horizon-depth*(.77+.8*wave)+(b-.5)*(8.+95.*z));
 mirror.y=min(horizon-1.,mirror.y);
 vec3 refl=textureLod(img,mirror/res,0.85+z).rgb;
 vec3 water=mix(mix(violet,ink,z),mix(rose,violet,z),day);
 vec3 col=mix(water,refl,.69-.23*z);
 col=mix(col,mix(ink,plum,day),.28*s(.5,.34,wave));
 float path=abs(mirror.x-sun.x)/(radius+z*280.);
 float glint=s(1.25,.16,path)*rays;
 float shine=s(.50,.66,wave)*glint;
 col=mix(col,gold,shine*.87);
 col=mix(col,cream,s(.70-.086*glint,.724-.086*glint,wave)*(.46+.5*glint));
 col=mix(col,peach,s(.5,.517,wave)*s(.541,.52,wave)*(.12+.22*glint));
 return mix(col,cream,s(2.,0.,depth)*.75);
}
vec3 glassLayer(vec3 base,vec2 p,vec2 grid,float seed,float at){
 vec2 tile=floor(p/grid+seed);
 vec2 local=fract(p/grid+seed);
 float id=hash(tile+seed);
 float j=hash(tile+seed+31.);
 float speed=.11+.14*id;
 float phase=at*speed+j;
 float slide=.06*at-.17+.095*s(2.*id,2.*id+1.3,at)+.02*sin(phase*6.283);
 vec2 pos=vec2(.18+.64*id,.29+.42*j+slide);
 vec2 q=(local-pos)*grid;
 q.x+=sin(13.*j+slide*7.)*2.;
 float size=grid.x*(.019+.113*id*id)*(.95+.055*sin(10.*at+j*65.));
 q.y*=.95+.18*sin(phase*6.283);
 float d=length(q);
 float trail=s(1.9,.1,abs(q.x+sin(q.y*.08)*.88))*s(-size*.5,-size,q.y)*s(-size*5.6,-size,q.y);
 base=mix(base,peach,.32*trail*glass*s(3.,8.,size));
 float bell=t-106.-.27*j;
 if(bell>0.&&id>.37){
   float h=fract(bell*1.5);
   float scale=grid.x*.17;
   float spark=length(q*vec2(1.3,.83))+.37*abs(q.x*q.y);
   float flare=s(scale,0.,spark)*(.74+.26*cos(h*6.28))*(1.+.35*hiss);
   float echo=.67*s(1.4,0.,abs(d-h*scale))*s(1.,.0,h);
   return mix(base,cream,glass*sat(flare*1.75+echo));
 }
 if(d>size+4.) return base;
 vec2 norm=q/size;
 vec3 col=textureLod(img,(p-q*4.+vec2(0.,-55.))/res,1.).rgb;
 col=mix(col,ink,.48*s(-.9,.65,-norm.y));
 col=mix(col,pink,.6*s(.48,1.,norm.y));
 float edge=s(1.6,.0,abs(d-size+.7));
 col=mix(col,gold,edge*(.56-.33*norm.y));
 col=mix(col,cream,s(.25,.095,length(norm-vec2(-.31,-.55))));
 col+=vec3(.44,.28,.17)*s(.2,.03,abs(length(norm)-.81))*s(.14,.8,norm.y);
 return mix(base,col,glass*s(size+1.,size-.2,d));
}
vec3 waterPass(vec2 p){
 vec3 col=textureLod(img,uv,blur).rgb;
 if(p.y>horizon&&horizon>0.)col=ocean(p);
 if(glass>0.){
    float at=view.x;
    col=glassLayer(col,p,vec2(90.,163.),.15,at);
    col=glassLayer(col,p,vec2(43.,77.),.63,at);
    col=glassLayer(col,p,vec2(258.,402.),.44,at);
    float glare=s(.89,1.,sin(p.x*.011+p.y*.005+1.7));
    col+=vec3(.065,.034,.054)*glare*glass;
 }
 return col;
}
// A single blink from the viewer's point of view. The upper lid travels
// farther, with soft peripheral occlusion before the centre goes dark.
vec3 blink(vec3 col,vec3 soft){
 float dt=t-104.;
 float closed=s(-.13,-.013,dt)*s(.19,.013,dt);
 float x=2.*uv.x-1.;
 float meet=.60-.077*x*x+.012*x;
 float pinch=closed*(1.-closed)*x*x;
 float upper=mix(-.16,meet,closed)+.66*pinch;
 float lower=mix(1.16,meet,closed)-.41*pinch;
 float gap=min(uv.y-upper,lower-uv.y);
 float sight=s(-.115,.135,gap)*s(1.,.79,closed);
 // Let the sun go out of focus along the moving edge. The same layer
 // masks both shots, including their highlights, before the print grain.
 col=mix(col,soft,closed*(1.-.86*sight));
 return mix(ink*.38,col,sight);
}
vec3 press(vec2 p){
 float lod=view.y;
 vec3 col=textureLod(img,uv,lod).rgb;
 vec3 glow=textureLod(img,uv,4.+lod).rgb;
 vec3 dust=textureLod(img,uv,6.+lod).rgb;
 col+=max(vec3(0),glow-.48)*.134+max(dust-.34,vec3(0))*.105;
 if(t>103.87&&t<104.19)col=blink(col,mix(glow,dust,.16));
 // A fine, stable paper tooth under a moving layer of film grain.
 float fiber=hash(floor(p*.82))*.61+hash(floor(p*.356))*.39;
 float grain=hash(floor(p)+fract(t*17.)*54.)-.5;
 float spots=sin((p.x+p.y)*.77)*sin((p.y-p.x)*.77);
 col+=paper*((fiber-.5)*.088+grain*.039+spots*.017+(n(p*.033)-.5)*.022);
 col*=1.-.105*dot((uv-.5)*1.56,(uv-.5)*1.56);
 return mix(ink*.24,col,fade);
}
void main(){
 vec2 p=uv*res;
 if(stage.x<.5)result=vec4(skyPrint(p),1);
 else if(stage.x<1.5)result=vec4(waterPass(p),1);
 else result=vec4(press(p),stage.y);
}
