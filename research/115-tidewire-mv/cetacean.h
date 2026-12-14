// A night sky carried into the morning. Body stations are measured from the rostrum.
struct Voyager {
  P head;
  F size,pitch,phase;
  F spine(F x)const{
    F f=sat(x/1000);
    return -43*f+92*sinf(phase-5*f)*f*f+41*sinf(phase-3*f)*f;
  }
  P map(F x,F y)const{
    F v=y+spine(x);
    return head+P{x*cosf(pitch)-v*sinf(pitch),x*sinf(pitch)+v*cosf(pitch)}*size;
  }
  F thick(F x)const{
    F u=sat(x/1000);
    return 232*powf(max(.0f,1.f-u),1.42f)*powf(max(.0f,u*2.7f),.44f)+13*ss(720,980,x);
  }
  F roof(F x)const{return -thick(x)*.78f-19*sinf(sat(x/960)*pi);}
  F keel(F x)const{return thick(x)*1.06f+19*sinf(sat(x/985)*tau);}
  F mouth(F x)const{return mix(keel(x),thick(x)*(.16f+.32f*ss(40,274,x)),ss(624,161,x));}
  P skin(F x,F f)const{return map(x,mix(roof(x),keel(x),f));}
  // Cubic contours joined by a band of ruled triangles, including the moving flukes.
  void ribbon(array<P,4> a,array<P,4> b,C c,C d)const{
    auto at=[&](const array<P,4>& cp,F f){
      P p=bez(cp[0],cp[1],cp[2],cp[3],f);return map(p.x,p.y);
    };
    P p=at(a,0),q=at(b,0);
    for(int i=1;i<=72;i++){
      F f=i/72.f;
      P r=at(a,f),s=at(b,f);
      quad(p,r,s,q,c,d);p=r;q=s;
    }
  }
  void draw()const{
    F flap=sin(phase-1.25f),tip=190+75*flap;
    F f=sin(phase-4.2f);
    ribbon({P{207,67},{159,156},{213,258},{318,286+44*flap}},
           {P{260,77},{241,153},{298,247},{318,286+44*flap}},violet,plum);
    // Dorsal fin and the tail's two lobes.
    ribbon({P{556,-48},{646,-79},{646,-124},{713,-111}},
           {P{557,-14},{678,-32},{674,-79},{713,-111}},dark,ink);
    for(int i=0;i<320;i++){
      F a=i*3.125f,b=(i+1)*3.125f;
      quad(skin(a,0),skin(b,0),skin(b,.52),skin(a,.52),plum,ink);
      quad(skin(a,.52),skin(b,.52),skin(b,1),skin(a,1),ink,violet);
      quad(map(a,mouth(a)),map(b,mouth(b)),map(b,keel(b)),map(a,keel(a)),iris,peach);
      line(skin(a,0),skin(b,0),3.7f*size,ink);
      line(skin(a,.023),skin(b,.023),2*size,gold);
      line(skin(a,1),skin(b,1),2.7f*size,dark);
      if(a<578)line(map(a,mouth(a)),map(b,mouth(b)),3.4f*size,dark);
    }
    for(int k:{-1,1}){
      F endx=1059+65*k,endY=k*(161+16*f)+f*34-17;
      P start={923.f,0},end={endx,endY},root={1000,0};
      ribbon({start,{1004,73.f*k},{endx-42,endY-16.f*k},end},
             {root,{1071,33.f*k},{endx+21.f,endY-49.f*k},end},ink,k<0?plum:violet);
      ribbon({root,{1054,33.f*k},{endx+18.f,endY-53.f*k},end},
             {root,{1075,33.f*k},{endx+22.f,endY-47.f*k},end},rose,peach);
    }
    // Vented throat grooves turn with the belly.
    for(int j=0;j<=13;j++){
      F a=8+sq(j/13.f)*166;
      auto pos=[&](F v){
        F x=mix(a,584,v),m=mouth(x),w=(.16f+.063f*j)*sqrtf(v)*1.8f;
        return map(x,mix(m,keel(x),sat(w)));
      };
      for(int i=1;i<=116;i++)line(pos((i-1)/116.f),pos(i/116.f),1.58f*size,plum*.85f);
    }
    for(int j=1;j<17;j++){
      F x=8+rand1(j*21)*132,f=.15f+rand1(j*57)*.31f;
      dot(skin(x,f),size*(1+rand1(j*79)*3.5f),iris);
      dot(skin(x,f),size*1.1f,pink);
    }
    // Fine currents along the flank, in register with its own skin.
    for(int k=0;k<23;k++){
      F from=rand1(k+31)*400+69,to=865+rand1(32*k)*112;
      F v=k/22.f;
      auto point=[&](F u){
        F x=mix(from,to,u),wave=.052f*sinf(x*.021f+phase+v*5);
        F a=.061f+.055f*v+.34f*ss(127,721,x)*v;
        return skin(x,a+wave);
      };
      for(int i=1;i<=83;i++){
        F u=i/83.f;
        line(point(u-1/83.f),point(u),(.8f+v*.68f)*size,
             (k%4?iris:peach)*(.42f*sinf(u*pi)));
      }
    }
    for(int i=1;i<180;i++){
      F x=83+rand1(19*i)*826;
      P a=skin(x,.12f+.49f*rand1(37*i));
      F l=rand1(i*92);
      dot(a,(.49f+1.65f*l)*size,(i%3==0?gold:pink)*(.47f+.36f*sinf(i+phase)));
    }
    P previous;
    int j=0;
    for(P pin:{P{265,.29},{315,.24},{369,.33},{458,.26},{531,.46},{622,.31},{689,.42},{794,.38}}){
      P p=skin(pin.x,pin.y);
      if(j)line(previous,p,1.28f*size,peach*.8);
      F r=5+3*pluck+4*sinf(j*4+phase);
      star(p,r*size,gold,.15f,1.33f);dot(p,2.6*size,cream);
      previous=p;j++;
    }
    P eye=skin(229,.525);
    arc(eye,24*size,13*size,.21f,pi-.08f,3*size,rose);
    dot(eye,9*size,peach);dot(eye,6*size,ink);dot(eye+P{1.6f,-2.2f}*size,2.7f*size,gold);
    // Near pectoral fin, foreshortened at the top of its stroke.
    F endX=563-36*flap;
    ribbon({P{284,44},{384,36},{470,tip-6},{endX,tip}},
           {P{285,47},{316,165},{449,tip+32},{endX,tip}},ink,plum);
    ribbon({P{287,54},{353,160},{444,tip+8},{endX,tip}},
           {P{286,55},{325,167},{463,tip+33},{endX,tip}},iris,gold);
    for(int i=1;i<18;i++){
      F a=i/18.f;
      P v=bez({287,54},{353,160},{444,tip+8},{endX,tip},a);
      dot(map(v.x,v.y),size*(2+rand1(i*37)*2),peach);
    }
  }
  void stream()const{
    for(int k=0;k<14;k++){
      F change=rand1(k+74);
      auto pos=[&](F u){
        F x=609+u*1686, wave=sin(u*13-2*t+k*.33f);
        P p=map(min(1000.f,x),36*change-18);
        p.x+=max(0.f,x-1000)*size;
        p.y+=size*(45*wave+u*(k-6)*46)*ss(0,.4f,u);
        return p;
      };
      for(int j=1;j<=155;j++){
        F u=j/155.f;
        line(pos(u-1/155.f),pos(u),size*(1.4f+change*3),(k%3?pink:gold)*(.87f*(1-u)));
      }
      for(int j=0;j<10;j++){
        F u=mod(rand1(j*13+k*38)+.16f*t,1);
        P a=pos(u);
        F r=(4+8*change)*size*(1-u);
        if(k%3)star(a,r,cream,.28f,1.2);
        else ring(a,r,size,gold);
      }
    }
  }
};
void chimes(F u,F intensity){
  if(intensity<.001f)return;
  for(int i=0;i<7;i++){
    F f=mod(u*1.12f+.55f*i,4)*.25f;
    F x=272*i-185+f*519;
    F height=210+319*rand1(i+75);
    auto pos=[&](F v){return P{x+340*(v-f),horizon-4*height*v*(1-v)};};
    for(int j=0;j<=44;j++){
      F g=f-j/128.f;
      if(g>0)dot(pos(g),1+3*ss(45,1,j),gold*(intensity*ss(44,0,j)));
    }
    F r=(5+15*pluck)*intensity;
    star(pos(f),r*1.9,cream,.15,1.25);
    ring(pos(f),r*1.33f,1.7,peach*intensity);
  }
}
void openSea(){
  F u=t-64;
  bool last=t>=96;
  F a=last?t-96:u;
  clouds(a*.68,.37);islands(a*43,last?172:96);
  chimes(a,last?.72f:ss(0,2,a)*ss(10,5,a));
  if(!last){
    // A luminous trail precedes the crossing. The train runs in the opposite direction.
    F f=ss(2,16,a);
    for(int i=0;i<180;i++){
      F start=4.83f+rand1(i*66)*3.49f, q=(a-start)*.60f;
      if(q<0||q>=1)continue;
      F x=1270+(rand1(i*14)-.5f)*(675+554*q)-q*264;
      F y=horizon-(44+218*rand1(i*75))*4*q*(1-q);
      F r=(1+7*rand1(i*24))*(1-q);
      if(i%3==1)star({x,y},r*2,cream);
      else ring({x,y},r,2.1f,gold);
    }
    Voyager whale{{2144-171*a,867-f*498-197*sinf(.47f*a-2.76f)-102*ss(6,9,a)},1.24f+.17f*sinf(a*.33f),.20f-.26f*ss(8,14,a),1.91f*a};
    whale.stream();whale.draw();
    flock(a*.105f,282,46,17);
  }else{
    Voyager whale{{225-a*130,285+61*sinf(a*.83f)},1.62f,.038f,sinf(a)*.38f+1.73f*a};
    whale.stream();whale.draw();
    flock(.2f+a*.137f,285,33,14);
    viaduct(a*238,687,583,1.51,false);
    train(490+a*247,687,.67,4);
  }
}
void seaBridge(){
  // A foreground span enters below the frame during the turn out to sea.
  // Keep it in front of the water layer and fixed before the breach.
  F a=t-64;
  F level=860+269*(1-ss(3,5.83f,a));
  if(level>1100)return;
  viaduct(a*121,level,415,1.03f,false);
  train((a-8)*442,level,.39f,5);
}
