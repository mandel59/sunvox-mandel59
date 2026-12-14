// Project a curved guideway in metres. Only the night bridge has overhead trusses.
struct Crossing {
  F u,speed=24,dist,eye=1.76f,roll=0,vanish,bend,lift=0;
  bool chase,twist,run;
  Crossing(){
    chase=t>=80&&t<88;twist=t>=40&&t<44;run=t>=88;
    u=mod(t,8);
    if(chase)eye=5.32f+1.98f*ss(0,8,u); // Keep the chase camera above the wire.
    dist=u*speed;
    vanish=(chase?371:run?459:536)+3*bass;
    bend=(chase?376:run?338:204)*sinf(.89f*u+(run?3:.25f));
    roll=-bend*.00052f;
    if(twist){
      bend*=ss(4,2,u);
      roll=tau*ss(.18,3.94,u)-.09*sinf(1.61*u);
      lift=157*sinf(u*.88)*ss(4,2,u);
    }
    if(chase)roll=-.105f*sinf(.034f*dist+.18f);
    if(run){roll*=1.46;lift=173*sinf(u*.96);}
  }
  P center(F z)const{
    if(chase)return project(track(z),eye);
    F f=z/(z+30);
    return {960+bend*(f+.45f*sinf(z*.045f)*f)+44*sinf(z*.08f)*f,vanish+lift*f};
  }
  // Beyond 60 m, ease the curve onto the distant shore. Its projected
  // cross section tapers to a point at the last segment of track.
  static constexpr F farZ=122, nearZ=60;
  F taper(F z)const{return chase?1.f:ss(farZ,nearZ,z);}
  P point(F x,F y,F z)const{
    if(chase){
      P p=project(track(z)+P{x,0},y);
      if(z<=104)return p;
      // Let the visible bridge tend to its tangent at the far end.
      return mix(p,project(track(119),1.28f),ss(104,122,z));
    }
    F a=roll*(1-.19f*ss(1,48,z)*sinf(u*1.35f));
    F depth=z-.5f*sq(max(0.f,z-nearZ))/(farZ-nearZ);
    return center(depth)+P{x*cosf(a)-(eye-y)*sinf(a),x*sinf(a)+(eye-y)*cosf(a)}*(1020.f/z*taper(z));
  }
  void sleeper(F z,F w){
    F a=max(.48f,z-w);
    quad(point(-1.48,0,a),point(1.48,0,a),point(1.48,0,z),point(-1.48,0,z),plum);
    line(point(-1.48,0,z),point(1.48,0,z),1.2*taper(z),iris);
  }
  void rail(F x,F h,F width,F z,F b,C c){
    quad(point(x-width/2,h,z),point(x+width/2,h,z),point(x+width/2,h,b),point(x-width/2,h,b),c);
  }
  // The plan of the chase is a fixed curve in world space. The camera
  // travels along it, using the tangent at its current location as forward.
  P track(F z)const{
    F theta=.034f*dist+.18f;
    return {-10.2f*(sinf(theta+.034f*z)-sinf(theta)-.034f*z*cosf(theta)),z};
  }
  P project(P p,F y)const{
    F c=cosf(roll),s=sinf(roll);
    return P{960,vanish}+P{p.x*c-(eye-y)*s,p.x*s+(eye-y)*c}*(1020/p.y);
  }
  // Find the next axle along the curve by chord length, not screen distance.
  P advance(P a,F length)const{
    F lo=a.y,hi=lo+length;
    for(int i=0;i<16;i++){
      F mid=.5f*(lo+hi);
      if((track(mid)-a).len()<length)lo=mid;
      else hi=mid;
    }
    return track((lo+hi)*.5f);
  }
  static constexpr F wireHeight=DawnBridge::wire,mastPitch=DawnBridge::span;
  void collector(P base,P forward)const{
    // Single-arm collector in the gap between the two roof ventilators.
    P across={forward.y,-forward.x};
    auto onCar=[&](F d,F x,F y){return project(base+forward*d+across*x,y);};
    F z=base.y+forward.y*7.7f,s=1020/z;
    P knee=onCar(6.1f,0,4.22f),contact=point(0,wireHeight,z);
    P bar=polar(roll,s),up=bar.perp();
    line(onCar(7.66f,-.51f,3.56f),onCar(7.66f,.51f,3.56f),.078f*s,plum);
    for(int k:{-1,1}){
      P foot=onCar(7.66f,k*.38f,3.59f);
      line(onCar(7.1f,k*.38f,3.53f),onCar(8.15f,k*.38f,3.53f),.105f*s,plum);
      dot(foot,.095f*s,ink);
      line(foot,knee,.067f*s,ink);
      line(knee,contact+bar*(k*.17f),.055f*s,dark);
      P tip=contact+bar*(k*.75f);
      line(tip,tip+bar*(k*.17f)+up*.115f,.046f*s,ink);
    }
    dot(knee,.078f*s,ink);dot(knee,.033f*s,peach);
    line(contact-bar*.76f,contact+bar*.76f,.076f*s,ink);
    line(contact-bar*.65f,contact+bar*.65f,.022f*s,gold);
  }
  void contactWire()const{
    // Hangers span the whole image after both masts have left the frame.
    // Project them until the lowest camera clears their crosswire.
    for(int i=int(farZ/mastPitch);i>=0;i--){
      F z=(i+1)*mastPitch-mod(dist,mastPitch);
      if(z<.15f||z>=farZ)continue;
      DawnBridge::hanger([&](F x,F y){return point(x,y,z);},1020/z*taper(z),ss(farZ,87,z));
    }
    // Use the same curve, height and camera as the shoes and their hangers.
    for(int i=243;i>=0;i--){
      F a=.32f+i*.5f,b=a+.5f;
      line(point(0,wireHeight,a),point(0,wireHeight,b),
           min(2.4f,15.f/a)*taper(a),plum*(.66f*ss(farZ,91,a)),min(2.4f,15.f/b)*taper(b));
    }
  }
  void lamp(int k,F z,F h,F s,C iron)const{
    P p=point(k*3.11f,h,z);
    dot(p,.24f*s,iron);dot(p,.15f*s,gold*iron.a);
    star(p,s*(.32f+.36f*bass),cream*iron.a,roll,1.32);
  }
  void mast(int k,F z)const{
    DawnBridge::mast([&](F x,F y){return point(x,y,z);},k,1020/z*taper(z),ss(farZ,87,z),1);
  }
  void openDeck()const{
    for(int i=int(farZ/mastPitch);i>=0;i--){
      F z=(i+1)*mastPitch-mod(dist,mastPitch);
      if(z<1.09f||z>=farZ)continue;
      for(int k:{-1,1})mast(k,z);
    }
  }
  void trainBack(){
    constexpr int count=5;
    constexpr F axleSpan=10.8f, overhang=1.73f, length=axleSpan+overhang*2;
    array<P,count> base,axis;
    P bogie=track(9.64f+2.24f*ss(4.6f,0,u)+1.68f*u+.75f*sinf(u*.93f));
    for(int i=0;i<count;i++){
      P next=advance(bogie,axleSpan);
      axis[i]=(next-bogie).unit();
      base[i]=bogie-axis[i]*overhang;
      bogie=advance(next,2*overhang+.51f);
    }
    // Merge the two rows of masts with the coaches in back-to-front order.
    // A mast alongside a coach is in front only on its camera-facing side.
    // The sign of the camera's lateral offset in coach space selects which
    // end of that coach each row must pass before we paint it.
    F limit[2]={farZ,farZ};
    auto drawMastsTo=[&](F left,F right){
      F stop[2]={left,right};
      for(int i=int(farZ/mastPitch);i>=0;i--){
        F z=(i+1)*mastPitch-mod(dist,mastPitch);
        for(int j=0;j<2;j++){
          if(z>=stop[j]&&z<limit[j])mast(2*j-1,z);
        }
      }
      limit[0]=left;limit[1]=right;
    };
    for(int i=count-1;i>=0;i--){
      P forward=axis[i],across={forward.y,-forward.x};
      F cameraSide=forward.x*base[i].y-forward.y*base[i].x;
      F back=base[i].y,front=back+forward.y*length;
      drawMastsTo(cameraSide<0?front:back,cameraSide>0?front:back);
      F scale=1020/base[i].y;
      auto q=[&](F x,F h,F d=0){return project(base[i]+across*x+forward*d,h);};
      auto deck=[&](F x,F w,F y,F a,F b,C c){
        quad(q(x-w*.5f,y,a),q(x+w*.5f,y,a),q(x+w*.5f,y,b),q(x-w*.5f,y,b),c);
      };
      auto rear=[&](F x,F y,F w,F h,C c){
        quad(q(x,y),q(x+w,y),q(x+w,y+h),q(x,y+h),c);
      };
      if(i+1<count){
        P dir=axis[i+1],side={dir.y,-dir.x};
        auto other=[&](F k,F y){return project(base[i+1]+side*k,y);};
        for(int k:{-1,1})quad(q(k*.94,.6,length),other(k*.94,.6),other(k*.94,3.22),q(k*.94,3.22,length),ink);
        quad(q(-.94,3.22,length),q(.94,3.22,length),other(.94,3.22),other(-.94,3.22),dark);
      }
      deck(0,2.64f,.29,0,length,ink);
      for(int k:{-1,1}){
        F x=k*1.41f;
        auto panel=[&](F a,F b,F bottom,F top,C c){
          quad(q(x,bottom,a),q(x,bottom,b),q(x,top,b),q(x,top,a),c);
        };
        for(F a:{overhang,length-overhang})panel(a-.89f,a+.89f,.10,.69,ink);
        panel(0,length,.44,3.45,dark);
        panel(.05,length-.05,.55,1.82,iris);
        panel(.05,length-.05,.60,.74,violet);
        panel(.05,length-.05,1.35,1.45,gold);
        panel(.05,length-.05,3.09,3.4,peach);
        for(int n=0;n<4;n++){
          F a=.32f+n*3.43f;
          panel(a,a+1,.58,3.11,plum);
          panel(a+.06f,a+.94f,.68,3,rose);
          panel(a+.47f,a+.53f,.69,3,dark);
          for(F d:{a+.11f,a+.58f})panel(d,d+.32f,1.96,2.88,gold);
          for(F d:{a+1.17f,a+2.18f})panel(d,d+.90f,1.92,2.92,gold);
        }
        deck(x,.09f,3.47f,0,length,dark);
      }
      deck(0,2.76,3.48,0,length,peach);
      deck(0,2.48,3.50f,.18f,length-.18f,cream);
      for(F end:{4.6f,11.93f}){
        deck(0,1.72f,3.59f,end-2.45f,end,plum);
        deck(0,1.56f,3.65f,end-2.36f,end-.08f,iris);
        for(int j=0;j<5;j++)deck(0,1.26f,3.67f,end-.35f-j*.39f,end-.22f-j*.39f,dark);
      }
      if(i%2==0)collector(base[i],forward);
      rear(-1.41,.43,2.82,2.99,ink);
      rear(-1.29,.39,2.58,3.09,ink);
      if(i) {
        rear(-1.22,.68,2.44,2.57,plum);
        rear(-.90,.64,1.8,2.53,ink);
        continue;
      }
      rear(-1.32,.57,2.64,2.77,rose);
      rear(-1.26,2.64,2.52,.76,cream);
      rear(-1.31,1.53,2.62,1.63,dark);
      rear(-1.32,1.31,2.64,.10,gold);
      rear(-.43,.55,.86,2.66,ink);
      rear(-.39,.59,.78,2.56,plum);
      rear(-.31,1.63,.62,1.25,gold);
      rear(-.29,1.71,.58,1.13,iris);
      for(int k:{-1,1}){
        F a=.88f*k;
        rear(a-.35,1.65,.7,1.33,peach);rear(a-.31,1.69,.62,1.25,plum);
        quad(q(a-.31,2.47),q(a+.31,2.91),q(a+.31,2.62),q(a-.31,2.18),iris);
        line(q(a,2.47),q(a-.29,1.7),.024f*scale,ink);
        P p=q(1.065f*k,.92f);
        dot(p,.18f*scale,ink);dot(p,.127f*scale,C(0xe82e7c));
        dot(p,.083f*scale,rose);dot(p,.044f*scale,pink);
        ring(p,.148f*scale,.013f*scale,pink);
      }
      rear(-.37,3.18,.74,.22,ink);rear(-.26,3.26,.52,.064,pink);
      rear(-.63,.22,1.26,.24,ink);rear(-.32,.29,.64,.079,iris);
      star(q(0,1.05),scale*.177f,cream);
    }
    drawMastsTo(1.09f,1.09f);
  }
  void trusses(){
    constexpr F pitch=NightBridge::bay;
    // Spans enter with zero opacity beyond the visible track. Use a common
    // depth envelope for the braces, outlines, bolts, wires and lamps.
    for(int i=int(farZ/pitch);i>=0;i--){
      F z=(i+1)*pitch-mod(dist,F(pitch)),a=max(1.06f,z-pitch),b=z;
      if(z<1.09f||z>=farZ)continue;
      F s=1020/z*taper(z),v=1020/a*taper(a);
      F alpha=ss(farZ,74,z);
      C iron=(day>.5?plum:ink)*alpha,edge=(day>.5?rose:iris)*alpha;
      constexpr F top=NightBridge::top;
      auto beam=[&](P p,P q,F w,F w2,C color){line(p,q,w,color,w2);};
      for(int k:{-1,1}){
        F x=k*NightBridge::half;
        F f=(a-z+pitch)/pitch;
        for(int flip:{-1,1}){
          F y=flip<0?.0f:top,dy=top-y;
          P p=point(x,y,b),q=point(x,mix(dy,y,f),a);
          beam(p,q,.141f*s,.141f*v,iron);
          beam(p,q,.046f*s,.046f*v,edge);
        }
        beam(point(x,top,b),point(x,top,a),.33f*s,.33f*v,iron);
        beam(point(x,top-.07,b),point(x,top-.07,a),.038f*s,.038f*v,rose*alpha);
        P low=point(x,0,z),up=point(x,top,z);
        line(low,point(k*2.37f,0,z),.28f*s,iron);
        beam(low,point(x,0,a),.39f*s,.39f*v,iron);
        beam(up,low,.36f*s,.36f*s,iron);
        beam(point(x-k*.14f,0,z),point(x-k*.14f,top,z),.034f*s,.034f*s,edge);
        for(F y:{.4f,1.8f,4.3f,5.33f})dot(point(x,y,z),.038f*s,pink*alpha);
        beam(point(x,top-1.12f,z),point(x-k*1.21f,top,z),.18f*s,.18f*s,iron);
        beam(point(x,top,b),point(mix(-x,x,f),top,a),.118f*s,.118f*v,iron);
        beam(point(k*.21f,4.7,b),point(k*.21f,4.7,a),.018f*s,.018f*v,dark*alpha);
        beam(point(k*2.72f,2.08,b),point(k*2.72f,2.08,a),.028f*s,.028f*v,rose*alpha);
        lamp(k,z,NightBridge::lamp,s,iron);
      }
      line(point(-3.53,top,b),point(3.53,top,b),.43f*s,iron);
      line(point(-3.53,top+.065f,b),point(3.53,top+.065f,b),.047f*s,edge);
      line(point(0,top,b),point(0,4.7,b),.067f*s,dark*alpha);
      line(point(-.56,4.7,b),point(.56,4.7,b),.055f*s,dark*alpha);
    }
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
        F walk=k*(chase||run?DawnBridge::walk:2.6f);
        for(F a:{DawnBridge::midBar,DawnBridge::handrail})
          line(point(walk,a,z),point(walk,a,b),34/z*taper(z),plum,34/b*taper(b));
      }
    }
    for(int j=50;j>0;j--){
      F z=j*DawnBridge::spacing-mod(dist,DawnBridge::spacing);
      if(z<.9f)continue;
      for(int k:{-1,1}){
        F walk=k*DawnBridge::walk;
        line(point(walk,0,z),point(walk,DawnBridge::post,z),46/z*taper(z),plum);
        dot(point(chase||run?walk:k*2.58f,DawnBridge::handrail,z),19/z*taper(z),pink);
      }
    }
    if(chase||run){
      if(chase)trainBack();else openDeck();
      contactWire();
    }else trusses();
    for(int i=1;i<66;i++){
      F phase=mod(rand1(i*39)+u*(.94f+.28f*rand1(i*83)),1);
      F a=rand1(i)*tau;P q=polar(a);
      F r=130+1150*phase*phase;
      line(center(60)+q*r,center(60)+q*(r+r*.19f),.76f+phase*3,
        (i%3?pink:gold)*((twist?.52f:.17f)*phase),0);
    }
  }
};
