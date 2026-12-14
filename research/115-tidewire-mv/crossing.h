// Project a curved guideway in metres. A 12 metre span passes on every quarter note.
struct Crossing {
  F u,speed=24,dist,eye=1.76f,roll=0,vanish,bend,lift=0;
  bool chase,inside,twist,run;
  Crossing(){
    chase=t>=80&&t<88;inside=t>=56&&t<64;twist=t>=40&&t<48;run=t>=88;
    u=mod(t,8);
    if(chase)eye=4.1f+3.2f*ss(0,8,u);
    if(inside)speed=18;
    dist=u*speed;
    vanish=(inside?525:chase?371:run?459:536)+3*bass;
    bend=inside?0:(chase?376:run?338:204)*sinf(.89f*u+(run?3:.25f));
    roll=inside?0:-bend*.00052f;
    if(twist){
      bend*=ss(7,3,u);
      roll=tau*ss(2.4,7.55,u)-.09*sinf(1.61*u);
      lift=157*sinf(u*.88)*ss(7,4,u);
    }
    if(run){roll*=1.46;lift=204*sinf(u*.96);}
  }
  P center(F z)const{
    F f=z/(z+30);
    return {960+bend*(f+.45f*sinf(z*.045f)*f)+44*sinf(z*.08f)*f,vanish+lift*f};
  }
  P point(F x,F y,F z)const{
    F a=roll*(1-.19f*ss(1,48,z)*sinf(u*1.35f));
    return center(z)+P{x*cosf(a)-(eye-y)*sinf(a),x*sinf(a)+(eye-y)*cosf(a)}*(1020.f/z);
  }
  void sleeper(F z,F w){
    F a=max(.48f,z-w);
    quad(point(-1.48,0,a),point(1.48,0,a),point(1.48,0,z),point(-1.48,0,z),plum);
    line(point(-1.48,0,z),point(1.48,0,z),1.2,iris);
  }
  void rail(F x,F h,F width,F z,F b,C c){
    quad(point(x-width/2,h,z),point(x+width/2,h,z),point(x+width/2,h,b),point(x-width/2,h,b),c);
  }
  void trainBack(){
    F d=5.6f+u*1.84f+2.3f*cosf(u*.83f);
    P p=point(0,1.92,d);
    F s=1020/d;
    auto q=[&](F x,F y){return p+P{x*cosf(roll)-y*sinf(roll),x*sinf(roll)+y*cosf(roll)}*s;};
    auto box=[&](F x,F y,F w,F h,C c){quad(q(x,y),q(x+w,y),q(x+w,y+h),q(x,y+h),c);};
    for(int j=28;j>=0;j--){
      F z=d+j*2,b=z+2;
      for(int k:{-1,1}){
        F x=k*1.42f;
        quad(point(x,.45,z),point(x,.45,b),point(x,3.42,b),point(x,3.42,z),violet);
        quad(point(x,1.92,z+.17),point(x,1.92,b-.14),point(x,2.96,b-.14),point(x,2.96,z+.17),gold);
        rail(x,3.43,.11,z,b,ink);
      }
      rail(0,3.49,2.81,z,b,peach);
      if(j%2==0)rail(0,3.66,1.41,z+.06,b-.04,plum);
      if(j%8==0)rail(0,3.7,2.84,z,z+.18,dark);
    }
    box(-1.44,-1.47,2.88,3.06,ink);
    box(-1.35,-1.61,2.70,3.32,ink);
    box(-1.36,-1.45,2.72,2.86,rose);
    box(-1.27,-1.52,2.54,1.7,cream);
    box(-1.34,-1.3,2.68,1.80,dark);
    box(-1.36,.65,2.72,.105,gold);
    box(-.43,-1.34,.86,2.75,ink);
    box(-.39,-1.27,.78,2.63,plum);
    box(-.31,-.89,.62,1.33,gold);
    box(-.29,-.86,.58,1.19,iris);
    for(int k:{-1,1}){
      F a=.88f*k;
      box(a-.35,-1.08,.70,1.34,peach);box(a-.31,-1.04,.62,1.24,plum);
      quad(q(a-.31,-.36),q(a+.31,-.94),q(a+.31,-.62),q(a-.31,-.04),rose);
      line(q(a,-.7),q(a-.29,.20),4,ink);
      dot(q(1.11*k,1.04),s*.178f,dark);dot(q(1.11*k,1.04),s*.11f,gold);
      star(q(1.11*k,1.04),s*(.15f+.22f*hiss),cream);
    }
    box(-.36,-1.51,.72,.24,ink);
    box(-.28,-1.44,.56,.084,pink);
    box(-.6,1.54,1.2,.26,ink);box(-.3,1.62,.6,.09,rose);
    star(q(0,.87),s*.21f,cream,spin);
  }
  void draw(){
    // Ground plane and the two railheads are continuous through the depth clips.
    for(int j=80;j>=0;j--){
      F z=j*1.5f+.56f,b=z+1.5f;
      rail(0,-.06,5.45,z,b,ink);
      rail(0,0,3.85,z,b,dark);
      for(int k:{-1,1}){
        rail(k*2.38,0,.57,z,b,plum);
        rail(k*2.58,.05,.045,z,b,peach);
      }
    }
    for(int j=158;j>0;j--){
      F z=j*.75f-mod(dist,.75f);
      if(z>1.01)sleeper(z,.28);
    }
    for(int j=80;j>=0;j--){
      F z=j*1.5f+.56f,b=z+1.5f;
      for(int k:{-1,1}){
        rail(k*.79,.053,.24,z,b,ink);rail(k*.79,.082,.138,z,b,rose);
        rail(k*.79,.112,.118,z,b,gold);rail(k*.72,.112,.022,z,b,cream);
        rail(k*1.74,.083,.051,z,b,violet);
        if(!inside){
          for(F a:{.49f,.91f})
            line(point(k*2.6,a,z),point(k*2.6,a,b),34/z,plum,34/b);
        }
      }
    }
    if(inside)return;
    for(int j=50;j>0;j--){
      F z=j*2.4f-mod(dist,2.4);
      if(z<.9f)continue;
      for(int k:{-1,1}){
        line(point(k*2.61,0,z),point(k*2.61,.97,z),46/z,plum);
        dot(point(k*2.58,.91,z),19/z,pink);
      }
    }
    C iron=day>.5?plum:ink,edge=day>.5?rose:iris;
    int pitch=chase?24:12;
    for(int i=6;i>=0;i--){
      F z=(i+1)*pitch-mod(dist,F(pitch)),a=max(1.06f,z-pitch),b=z;
      if(z<1.09f)continue;
      F s=1020/z,v=1020/a;
      bool bridge=!chase;
      F top=bridge?5.68f:8.8f;
      auto beam=[&](P p,P q,F w,F w2,C color){line(p,q,w,color,w2);};
      for(int k:{-1,1}){
        F x=k*3.36f;
        if(bridge){
          F f=(a-z+pitch)/pitch;
          for(int flip:{-1,1}){
            F y=flip<0?.0f:top,dy=top-y;
            P p=point(x,y,b),q=point(x,mix(dy,y,f),a);
            beam(p,q,.141f*s,.141f*v,iron);
            beam(p,q,.046f*s,.046f*v,edge);
          }
          beam(point(x,top,b),point(x,top,a),.33f*s,.33f*v,iron);
          beam(point(x,top-.07,b),point(x,top-.07,a),.038f*s,.038f*v,rose);
          P low=point(x,0,z),up=point(x,top,z);
          line(low,point(k*2.37f,0,z),.28f*s,iron);
          beam(low,point(x,0,a),.39f*s,.39f*v,iron);
          beam(up,low,.36f*s,.36f*s,iron);
          beam(point(x-k*.14f,0,z),point(x-k*.14f,top,z),.034f*s,.034f*s,edge);
          for(F y:{.4f,1.8f,4.3f,5.33f})dot(point(x,y,z),.038f*s,pink);
          beam(point(x,top-1.12f,z),point(x-k*1.21f,top,z),.18f*s,.18f*s,iron);
          beam(point(x,top,b),point(mix(-x,x,f),top,a),.118f*s,.118f*v,iron);
          beam(point(k*.21f,4.7,b),point(k*.21f,4.7,a),.018f*s,.018f*v,dark);
          beam(point(k*2.72f,2.08,b),point(k*2.72f,2.08,a),.028f*s,.028f*v,rose);
        }else{
          line(point(x,-12,z),point(x,top,z),.16*s,iron);
          line(point(x,top,z),point(k*1.91f,top,z),.12*s,iron);
          line(point(x,top-1,z),point(k*2.16f,top,z),.071*s,iron);
          beam(point(x,top,b),point(x,top,a),.022f*s,.022f*v,iron);
        }
        P lamp=point(k*3.11,bridge?3.83f:top-.35f,z);
        dot(lamp,.24f*s,iron);dot(lamp,.15f*s,gold);
        star(lamp,s*(.32f+.36f*bass),cream,roll,1.32);
      }
      if(bridge){
        line(point(-3.53,top,b),point(3.53,top,b),.43f*s,iron);
        line(point(-3.53,top+.065f,b),point(3.53,top+.065f,b),.047f*s,edge);
        line(point(0,top,b),point(0,4.7,b),.067f*s,dark);
        line(point(-.56,4.7,b),point(.56,4.7,b),.055f*s,dark);
      }
    }
    if(chase)trainBack();
    for(int i=1;i<66;i++){
      F phase=mod(rand1(i*39)+u*(.94f+.28f*rand1(i*83)),1);
      F a=rand1(i)*tau;P q=polar(a);
      F r=130+1150*phase*phase;
      line(center(60)+q*r,center(60)+q*(r+r*.19f),.76f+phase*3,
        (i%3?pink:gold)*((twist?.52f:.17f)*phase),0);
    }
  }
};

