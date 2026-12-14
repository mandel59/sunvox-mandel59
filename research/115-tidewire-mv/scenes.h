#include "coast.h"
#include "rail.h"
#include "crossing.h"
#include "echo.h"
#include "cetacean.h"
#include "catchlight.h"
#include "passage.h"
bool portal(){return t>=44&&t<68;}
bool rails(){return (t>=24&&t<32)||(t>=40&&t<44)||(t>=80&&t<96);}
void layout(){
  if(poster){
    day=.68;horizon=838;sun={1370,415};radius=374;spin=-.09;drift=91;return;
  }
  if(portal()){
    day=ss(53,61,t);
    // Keep the cab camera through both portals. Ease into the same
    // sun and horizon as the open water shot at 1:08.
    F sea=ss(64,68,t),u=t-64;
    horizon=mix(638,706+73*ss(2,8,u),sea);
    sun=mix(P{t<48?383.f:1031+93*ss(61,66,t),t<48?239.f:425-43*ss(61,66,t)},
            P{1160-49*u,568-216*ss(1,12,u)},sea);
    radius=mix(t<48?154:226,306+74*ss(0,9,u),sea);
    spin-=u*.055f*sea;
    drift=t>=56?u*59:t*33;
  }else if(t>=68&&t<80){
    F u=t-64;horizon=706+73*ss(2,8,u);
    sun={1160-49*u,568-216*ss(1,12,u)};
    radius=306+74*ss(0,9,u);spin-=u*.055f;drift=u*59;
  }else if(t>=96&&t<104){
    F u=t-96;horizon=836;sun={1400-37*u,409};radius=290;drift=u*77;
  }else if(rails()){
    Crossing p;
    // The horizon follows the cab pitch on the undulating morning bridge.
    horizon=(p.run?p.center((p.nearZ+p.farZ)*.5f).y:p.vanish)+47;
    sun=p.center(63)+P{0,-88};
    radius=p.chase?260:195;
    drift=p.u*84;
    if(p.twist){radius+=96*ss(4,8,p.u);spin+=p.roll;}
  }else if(t<8||t>=104){
    glass=1-ss(3.3,4.8,local);blur=glass*1.58;
    drift=26*local;sun={1395-10*local,374+12*cosf(local*.6f)};radius=206+3*pluck;
    if(t>=108){sun.x=mix(sun.x,960,ss(4,9,local));sun.y=mix(sun.y,520,ss(4,9,local));}
  }else if(t<16){
    sun={1400-(t-8)*16,355};radius=158;horizon=765;
  }else if(t<24){
    sun={561+(t-16)*27,355};radius=277;horizon=784;drift=(t-16)*31;
  }else if(t>=32&&t<40){
    horizon=1190;rays=0;
  }
}
void landscape(){
  if(poster){
    clouds(.45,.85);islands(680,168);
    Voyager whale{{741,367},.942f,-.018f,20.72f};
    whale.stream();whale.draw();
    flock(.245f,515,38,9);flock(.57f,97,24,7,-1);
    viaduct(65,747,463,1.56f,false);train(1305,747,.515f,4);
    return;
  }
  if(portal()){
    // The view through the tunnel mouth and the next shot share one moving sea.
    if(t>=56)openSea();
    else {
      clouds((t-44)*.41f,1-day*.6f);
      islands((t-44)*44,83);
    }
  }else if(rails()){
    Crossing p;clouds(p.u,1-day*.61f);islands(p.u*17,182);
    if(t<48){town(p.u*28,horizon,108,1);beacon(432-16*p.u,horizon,1.35);}
    else flock(p.u*.21f,269,33,12);
  }else if((t>=68&&t<80)||(t>=96&&t<104)){
    openSea();
  }else if(t<8||t>=104){
    F u=local;
    clouds(u*.29f,1-day*.63f);islands(u*28,181);town(u*45,horizon,93,1);
    beacon(1362-u*45,horizon,1.06);
    if(t>=106)flock((t-106)/6,414,46,12,-1);
    catenary(u*308+430,159,1540,1.02);
    rain(u,.84f*glass*(1-day*.75f));
  }else if(t<16){
    F u=t-8;
    clouds(u*.34,1);islands(u*29,242);town(u*47,horizon,154,1);
    beacon(854-u*47,horizon,1.56);
    stationWire(u);
    rain(u,.69);
  }else if(t<24){
    F u=t-16;
    clouds(u*.51,1);islands(u*57,271);town(u*68,horizon,133,1);
    beacon(1593-u*68,horizon,1.63);
    viaduct(u*172,591,696,1.44,true);
    train(614+u*161,588,.615,5);
    rain(u,.49);
  }
}
void foreground(){
  if(poster){
    glints(180,horizon,1.6);
    title({477,227},721,ink,1);return;
  }
  if(portal()){
    Passage().draw();
    if(t>=67)seaBridge();
  }else if(rails()){
    glints(t*15,horizon,1);Crossing().draw();
  }else if((t>=68&&t<80)||(t>=96&&t<104)){
    glints(t*17,horizon,seaGlints());
    if(t<80)seaBridge();
    else portrait(t-96);
  }else if(t<8||t>=104){
    F u=local;
    glints(u*26,742,1+1.3f*ss(106,106.12f,t));
    if(t<8)title({660,428},796,cream,ss(3.65,4.36,u)*ss(7.83,7.29,u));
    windowFrame(u);
    if(t>=108)closeTitle();
  }else if(t<16){
    F u=t-8;
    train(-257+u*311+u*u*52,commuterRail,commuterScale,5);
    station(u);
  }else if(t<24){
    F u=t-16;
    glints(u*33,800,1.5);
    catenary(u*485+603,19,1670,2.24,true);
  }else if(t>=32&&t<40)wheels(t-32);
  // Passing columns cut between the platform, track and exterior shots.
  for(F cut:{8.f,24.f,88.f,96.f}){
    if(abs(t-cut)>.238f)continue;
    F x=960-14300*(t-cut);
    rect(x-1040,0,2080,1080,ink);
    for(int k:{-1,1}){
      F side=x+1040*k;
      rect(side,0,18*k,1080,violet);rect(side+21*k,0,4*k,1080,pink);
      rect(side-66*k,0,17*k,1080,dark);
    }
  }
}
