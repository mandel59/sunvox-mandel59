// Side elevations are in carriage units. The contact shoe meets the lower wire.
constexpr F platformHeight=803, commuterScale=1.93f;
constexpr F commuterRail=platformHeight+(179-136)*commuterScale;
void stationWire(F at){
  constexpr F wire=commuterRail-244*commuterScale;
  constexpr F span=791;
  F start=-43-at*49;
  for(int i=0;i<4;i++){
    F x=start+span*i;
    P end={x+span,wire-66};
    curve({x,wire-66},{x+span/3,wire-14},{x+2*span/3,wire-14},end,3.4f,dark);
    for(int j=1;j<6;j++){
      F f=j/6.f;
      rect(x+span*f,wire-66+156*f*(1-f),1.8f,66-156*f*(1-f),dark);
    }
    rect(x-6,wire-128,12,782,ink);
    rect(x-41,wire-69,84,9,ink);
    line({x,wire-43},{x+52,wire},5,ink);
    rect(x+25,wire-3,40,5,ink);
  }
  rect(0,wire-1.8f,1920,3.6f,ink);
  // A recessed track bed behind the platform edge.
  grad(0,platformHeight-27,1920,27,dark*.82f,ink);
}
void car(F tail,F rail,F s,bool leading,bool back,bool pan){
  if(tail>1940||tail+s*870< -100)return;
  F x=tail,y=rail-s*179;
  C body=mix(peach,cream,day*.67f),trim=mix(iris,rose,day),shade=mix(ink,dark,day);
  auto p=[&](F u,F v){return P{x+u*s,y+v*s};};
  auto box=[&](F u,F v,F w,F h,C c){rect(x+u*s,y+v*s,w*s,h*s,c);};
  auto rr=[&](F u,F v,F w,F h,F r,C c){roundbox(x+u*s,y+v*s,w*s,h*s,r*s,c);};
  auto l=[&](F a,F b,F u,F v,F w,C c){line(p(a,b),p(u,v),w*s,c);};
  if(!back)box(-19,37,26,103,ink);
  for(int j:{88,661}){
    for(int k:{0,66}){
      dot(p(j+k,160),19*s,ink);
      ring(p(j+k,160),12*s,3*s,violet);
      dot(p(j+k,160),5*s,rose);
    }
    rr(j-9,148,84,17,6,shade);box(j+19,154,29,6,violet);
  }
  box(131,138,551,20,ink);box(200,146,130,16,plum);box(368,148,171,16,dark);
  for(int j=0;j<4;j++){
    rr(75+j*186,-10,93,18,5,shade);
    box(81+j*186,-8,78,2,pink);
  }
  if(pan){
    path({p(449,-5),p(395,-36),p(454,-65)},4*s,ink);
    path({p(483,-5),p(429,-36),p(454,-65)},2*s,ink);
    l(420,-65,490,-65,5,ink);
    if(leading)star(p(450,-65),s*(5+26*hiss),cream);
  }
  rr(0,0,816,150,21,shade);
  rr(4,6,808,135,18,body);
  box(4,80,808,51,trim);
  box(4,94,808,4,gold);
  box(5,121,807,10,violet);
  box(14,11,784,4,gold);
  rr(6,20,804,67,6,dark);
  for(int k=0;k<4;k++){
    F u=63+179*k;
    rr(u,17,59,121,4,shade);rr(u+2,19,55,117,3,trim);
    box(u+28,19,2,117,dark);
    for(int j:{5,33}){rr(u+j,27,21,54,3,ink);rr(u+j+2,29,17,49,2,gold);}
    box(u+4,129,51,3,peach);
    for(int j=0;j<2;j++){
      F z=u+64+56*j;
      rr(z,27,51,52,4,gold);box(z,38,51,2,peach);
      box(z+2,67,47,10,peach);
      box(z+1,27,49,4,cream);
      if(s>.38f){
        for(int m:{12,29,45}){l(z+m,29,z+m,38,1.1,iris);ring(p(z+m,41),3*s,1.2f*s,iris);}
        quad(p(z+2,76),p(z+18,27),p(z+31,27),p(z+15,76),cream*.56);
      }
    }
  }
  for(int j:{0,1}){
    int u=j?780:13;
    rr(u,28,24,54,3,plum);box(u+3,31,18,45,rose);
    if((j&&leading)||(!j&&back))l(u+3,72,u+20,53,2,ink);
    else box(u+3,31,18,45,gold);
  }
  if(leading||back){
    int u=leading?807:8;
    dot(p(u,103),7*s,ink);dot(p(u,103),5*s,leading?cream:rose);
    if(leading){
      for(int i=1;i<=9;i++)tri(p(812,102),p(1075,102-i*5),p(1075,102+i*5),gold*(.033f-day*.02f));
      star(p(813,103),18*s,cream);
    }
  }
  box(749,16,24,5,gold);box(32,109,18,6,gold);
}
void train(F nose,F rail,F s,int n,bool overhead=false){
  for(int i=n-1;i>=0;i--)car(nose-s*(816+831*i),rail,s,!i,i==n-1,overhead&&i%2==0);
}
// Lateral view of the through truss. Share the cab view's panel size and
// clearance. The rail head and contact shoe set the drawing scale.
struct NightBridge {
  static constexpr F bay=12, half=3.36f, top=5.68f, contact=4.70f, lamp=3.83f;
  static constexpr F rail=.112f, trainScale=.615f, railY=588;
  static constexpr F unit=244*trainScale/(contact-rail), pitch=bay*unit;
  F u=t-16, nose=614+161*u;
  // Keep the framing of the train. Reach 24 m/s (one bay per beat) at the cut.
  F origin=nose-54-pitch*u*(1+u/16);
  int first=int(floorf(-origin/pitch))-1;
  static F scale(F z){return 94/(94+z);}
  P at(int i,F y,F z,F dx=0)const{
    return P{960,horizon}+P{origin+pitch*i+unit*dx-960,railY+unit*(rail-y)-horizon}*scale(z);
  }
  void side(int i,F z)const{
    bool facing=z<0;
    F s=unit*scale(z);
    C steel=facing?ink:mix(plum,violet,.27f), edge=facing?iris:rose*.5f;
    P a=at(i,-.26f,z),b=at(i+1,-.26f,z),c=at(i,top,z),d=at(i+1,top,z);
    // Both diagonals land on the same nodes as the verticals and floor beams.
    for(int k=0;k<2;k++){
      P from=k?a:b,to=k?d:c;
      line(from,to,.157f*s,steel);
      line(from+P{0,-1},to+P{0,-1},.036f*s,edge);
    }
    line(a,c,.36f*s,steel);
    line(a+P{.12f*s,0},c+P{.12f*s,0},.034f*s,edge);
    line(c,d,.43f*s,steel);
    line(c+P{0,-.17f*s},d+P{0,-.17f*s},.046f*s,edge);
    for(int end:{0,1}){
      P joint=end?c:a;
      F h=end?.66f:-.66f;
      quad(joint-P{.65f*s,0},joint+P{.65f*s,0},joint+P{.20f*s,h*s},joint+P{-.20f*s,h*s},steel);
      for(int k:{-1,1})dot(joint+P{k*.27f*s,h*.32f*s},.043f*s,facing?peach:iris);
    }
    if(facing){
      P light=at(i,lamp,z);
      line(light,light+P{-.27f*s,0},.14f*s,ink);
      light=light+P{-.27f*s,0};
      dot(light,.17f*s,ink);dot(light,.10f*s,gold);
      star(light,(.21f+.13f*bass)*s,cream,0,1.28f);
    }
  }
  void structure()const{
    for(int i=first;i<=first+8;i++){
      side(i,half);
      P a=at(i,top,half),b=at(i,top,-half);
      line(a,at(i+1,top,-half),3.4f,dark);
      line(b,at(i+1,top,half),3.4f,dark);
      line(a,b,10,ink);line(a,b,1.6f,iris);
      // The wire hangs from the portal, directly over the running rails.
      P drop=at(i,contact,0);
      line(at(i,top,0),drop,2.2f,ink);
      line(drop-P{14,0},drop+P{14,0},2.6f,dark);
      quad(at(i,0,-half),at(i+1,0,-half),at(i+1,-.95f,half),at(i,-.95f,half),ink);
      line(at(i,-.92f,half),at(i+1,-.92f,half),2.8f,violet);
      line(at(i,0,-half),at(i,0,half),11,ink);
    }
    rect(0,railY,1920,5,ink);
    rect(0,railY,1920,1.5f,peach);
    F wire=railY-244*trainScale;
    rect(0,wire-1,1920,2,ink);
    train(nose,railY,trainScale,5,true);
    for(int i=first;i<=first+8;i++){
      side(i,-half);
      // The near edge girder hides the very bottom of the running gear.
      P a=at(i,0,-half),b=at(i+1,0,-half);
      F w=b.x-a.x;
      rect(a.x,a.y,w+.5f,32,ink);
      rect(a.x,a.y,w+.5f,2.5f,pink);
      rect(a.x,a.y+5,w+.5f,20,dark);
      rect(a.x,a.y+26,w+.5f,2,iris);
      for(int j=0;j<6;j++){
        F x=a.x+w*j/6;
        rect(x-2,a.y+4,4,22,ink);rect(x+2,a.y+5,1.5f,20,violet);
        line({x,a.y},{x,a.y-27},1.9f,ink);
      }
      for(F y:{15,27})line(a-P{0,y},b-P{0,y},1.6f,ink);
    }
    // Place the joint plates last so adjacent panels share a single joint.
    for(int i=first;i<=first+8;i++){
      P a=at(i,0,-half);
      F w=i%2?10:16;
      quad(a+P{-w,-3},a+P{w,-3},a+P{w-2,29},a+P{2-w,29},ink);
      for(int k:{-1,1}){
        rect(a.x+k*(w-4),a.y+1,1.4f,23,iris);
        for(F y:{4,12,20})dot(a+P{k*(w-6),y},1.24f,peach);
      }
      if(i%2==0)rect(a.x-1.3f,a.y,2.6f,32,plum);
    }
  }
  // Project the solid piers into the water in front of the horizon. Keep
  // their reflections broken up by the waves, below the foot of each pier.
  void piers()const{
    for(int i=first;i<=first+8;i++){
      if(i%2)continue;
      // Project the tapered solids with the same camera as the truss.
      // Only expose faces that turn towards the eye, even near frame centre.
      auto block=[&](F y1,F y2,F w1,F w2,F front,F rear,C face,C shade,F offset=0){
        P a=at(i,y1,front,offset-w1),b=at(i,y1,front,offset+w1);
        P c=at(i,y2,front,offset+w2),d=at(i,y2,front,offset-w2);
        P e=at(i,y1,rear,offset-w1),f=at(i,y1,rear,offset+w1);
        P g=at(i,y2,rear,offset+w2),h=at(i,y2,rear,offset-w2);
        auto cross=[](P v,P w){return v.x*w.y-v.y*w.x;};
        if(a.y>horizon)quad(e,f,b,a,shade);
        if(d.y<horizon)quad(d,c,g,h,ink);
        if(cross(d-a,e-a)>0)quad(e,a,d,h,shade);
        if(cross(c-b,f-b)<0)quad(b,f,g,c,shade);
        quad(a,b,c,d,face);
        if(offset==0){
          line(a,d,2.4f,violet);line(a,b,2.1f,iris);
        }else{
          line(mix(d,a,.29f),mix(c,b,.29f),2.4f,iris);
        }
      };
      P foot=at(i,-8.04f,-4);
      F center=(foot.x+at(i,-8.04f,4).x)*.5f;
      F reach=46+abs(foot.x-center);
      for(int j=0;j<91;j++){
        F k=j/91.f,swirl=sinf(1.75f*j+3.1f*t+i);
        F width=(reach+23*rand1(91*j))*(1-.43f*k);
        F x=center+swirl*(4+37*k),y=foot.y+2.48f*j;
        F h=1.9f+2.6f*rand1(j+5);
        line({x-width,y},{x+width,y},h,ink*((.48f+.3f*rand1(41*j))*(1-k)),h*.61f);
      }
      ellipse({center,foot.y},reach+46,6,plum*.72f);
      // The eye is below the cap and above the footing. Seat the shoes
      // behind the cap lip, then let the shaft occlude both contact planes.
      constexpr F seat=-1.36f,soffit=-2.08f,plinth=-7.43f;
      for(int side:{1,-1}){
        F z=side>0?half-.76f:-half;
        F girder=side>0?-.95f:-32.f/(unit*scale(-half));
        for(int k:{-1,1})block(girder,seat,.33f,.33f,z,z+.76f,ink,dark,k*.48f);
      }
      block(seat,soffit,1.57f,1.36f,-4,4,ink,plum);
      block(plinth,-8.04f,1.26f,1.34f,-4,4,ink,violet);
      block(soffit,plinth,.75f,1.07f,-3.49f,3.49f,dark,plum);
      for(int j=0;j<9;j++){
        F x=center+(reach+10)*sinf(j*6.9f+t*1.3f);
        ellipse({x,foot.y+1+rand1(5*j)*16},10+22*rand1(31*j),1.2f,(j%3?pink:gold)*.71f);
      }
    }
  }
};
// Open girder viaduct at dawn. The same 24 m rhythm, twin cantilevers and
// curved pier heads appear in the exit, broadside, chase, cab and cornea.
struct DawnBridge {
  static constexpr F span=24, half=3.36f, top=8.8f, wire=4.70f, carrier=5.07f;
  static constexpr int panels=10;
  static constexpr F rail=.112f, walk=2.61f, spacing=span/panels;
  static constexpr F midBar=.49f, handrail=.91f, post=.97f;

  // Project an individual mast, so that it can sit on either side of a car
  // in the draw order. There is no rigid beam across the sky.
  template<class View> static void mast(View at,int k,F s,F alpha,F shine){
    F x=k*half;
    C c=plum*alpha;
    line(at(k*2.48f,.08f),at(x,.08f),.24f*s,c);
    line(at(x,0),at(x,top),.16f*s,c);
    line(at(x,top),at(k*1.91f,top),.12f*s,c);
    line(at(x,top-1),at(k*2.16f,top),.071f*s,c);
    line(at(x,top-1.34f),at(x,top-1.17f),.17f*s,gold*alpha);
    P glow=at(k*3.11f,top-.35f);
    dot(glow,.24f*s,c);dot(glow,.15f*s,gold*alpha);
    star(glow,s*(.32f+.36f*bass)*shine,cream*alpha,0,1.32f);
  }
  template<class View> static void hanger(View at,F s,F alpha){
    C c=plum*alpha;
    line(at(-half,carrier),at(half,carrier),min(1.8f,.026f*s),c*.67f);
    line(at(0,carrier),at(0,wire),min(2.8f,.04f*s),c);
  }

  F origin,level,carScale,left,right,bottom;
  bool reflected;
  F unit=244*carScale/(wire-rail),pitch=unit*span;
  int first=int(floorf((left-origin)/pitch))-1;
  int last=int(floorf((right-origin)/pitch))+1;
  F node(int i)const{return origin+i*pitch;}
  void pier(F x)const{
    auto p=[&](F a,F b){return P{x+a*unit,level+b*unit};};
    // A tapered stem opens into two swept arms under the continuous box.
    F end=max(6.f,(bottom-level)/unit+.3f);
    quad(p(-.64f,4.85f),p(.64f,4.85f),p(.80f,end),p(-.80f,end),plum);
    line(p(.46f,4.91f),p(.61f,end),unit*.13f,iris);
    for(int k:{-1,1}){
      auto section=[&](F f,F h){
        P o=bez(p(.64f*k,5.10f),p(.88f*k,3.22f),p(3.10f*k,2.01f),p(5.04f*k,1.52f),f);
        P a=bez(p(0,4.12f),p(.25f*k,2.86f),p(1.55f*k,1.95f),p(2.54f*k,1.52f),f);
        return mix(o,a,h);
      };
      for(int j=0;j<12;j++){
        F a=j/12.f,b=(j+1)/12.f;
        quad(section(a,0),section(b,0),section(b,1),section(a,1),plum);
        line(section(a,.13f),section(b,.13f),.076f*unit,k>0?rose:iris);
      }
      rect(x+(k*3.72f-1.40f)*unit,level+1.26f*unit,2.8f*unit,.35f*unit,dark);
      rect(x+(k*3.72f-1.31f)*unit,level+1.45f*unit,2.62f*unit,.064f*unit,peach);
    }
    tri(p(-.64f,5.11f),p(.64f,5.11f),p(0,4.10f),plum);
  }
  P side(F x,F d,F h)const{
    return {x+unit*d*.095f,level+(rail-h)*unit};
  }
  void behind()const{
    for(int i=first;i<=last;i++){
      F x=node(i);
      pier(x);
      mast([&](F d,F h){return side(x,d,h);},1,unit,.62f,0);
    }
    // Short segments also follow the curvature of the reflection after projection.
    for(int i=first;i<last;i++)for(int j=0;j<panels;j++){
      F a=node(i)+unit*spacing*j,b=a+unit*spacing;
      rect(a,level,b-a+.12f,1.34f*unit,plum);
      rect(a,level+.17f*unit,b-a+.12f,.75f*unit,violet);
      rect(a,level+.89f*unit,b-a+.12f,.10f*unit,peach);
      rect(a,level,b-a+.12f,.12f*unit,gold);
      F y=level-244*carScale;
      line({a,y},{b,y},.075f*unit,plum*.84f);
    }
  }
  void inFront()const{
    for(int i=first;i<=last;i++){
      F x=node(i);
      auto view=[&](F d,F h){return side(x,d,h);};
      // A slight oblique angle separates the near and far supports.
      mast(view,-1,unit,1,reflected?.18f:.53f);
      hanger(view,unit,1);
      if(i==last)continue;
      for(int j=0;j<panels;j++){
        F a=x+unit*spacing*j,b=a+unit*spacing;
        auto edge=[&](F x,F h){return side(x,-walk,h);};
        line(edge(a,0),edge(a,post),.056f*unit,plum);
        for(F h:{midBar,handrail})line(edge(a,h),edge(b,h),.04f*unit,plum);
        dot(edge(a,handrail),.037f*unit,pink);
      }
    }
  }
  void crossing(F nose,int cars)const{
    behind();
    train(nose,level,carScale,cars,true);
    inFront();
  }
};
void station(F at){
  F dx=39*at+11*at*at;
  F y=platformHeight;
  rect(0,y-3,1920,3,peach);
  // Converging platform seams and tactile guidance.
  grad(0,y,1920,280,dark,plum);
  rect(0,y+12,1920,10,rose);rect(0,y+31,1920,19,gold);
  for(int j=-8;j<=9;j++){
    F x=mod(j*166.f-dx,2600)-370;
    line({x,y},{x+(x-960)*.65f,1082},3,ink);
    if(j%2)quad({x,y+4},{x+84,y+4},{x+198,1082},{x+18,1082},pink*.086);
  }
  for(int j=0;j<150;j++){
    F x=mod(j*13.f-dx+13,1950)-13;
    rect(x,y+35,6,4,rose);rect(x+2,y+43,6,4,rose);
  }
  for(int i=0;i<120;i++){
    F x=mod(rand1(i+41)*2050-dx,2050)-100;
    F a=rand1(14*i+97),w=9+rand1(i+86)*65;
    // Include the next reflection as soon as its left edge is on screen.
    C color=(i%2?pink:gold)*.26f;
    ellipse({x,867+178*a},w,1+a,color);
    if(x+2050-w<1920)ellipse({x+2050,867+178*a},w,1+a,color);
  }
  // Steel canopy with fluorescent battens and hanging enamel destination signs.
  rect(0,0,1920,118,ink);
  rect(0,112,1920,18,dark);rect(0,130,1920,6,iris);
  for(int j=0;j<4;j++){
    F x=mod(j*790-dx,3160)-720;
    rect(x+104,78,433,11,gold);rect(x+115,91,411,3,peach);
    grad(x+104,94,433,80,pink*.16,pink*0);
    for(int i=0;i<4;i++)rect(x+i*191,99,9,33,plum);
  }
  F x=487-dx;
  for(int k:{-1,1})rect(x+151*k,90,8,121,ink);
  roundbox(x-207,189,414,158,12,ink);
  roundbox(x-196,198,392,138,6,cream);
  glyphs({x,233},66,96,dark,{8,9});            // 潮待
  glyphs({x,275},25,33,dark,{10,11,12,13});  // しおまち
  rect(x-196,291,392,21,violet);
  star({x,301},12,gold);
  line({x+141,301},{x+169,301},4,gold);
  tri({x+168,293},{x+181,301},{x+168,309},gold);
  F a=x+341;
  rect(a-6,114,12,91,ink);
  dot({a,264},76,ink);dot({a,264},67,peach);dot({a,264},63,cream);
  for(int k=0;k<60;k++)line(P{a,264}+polar(k*pi/30,58),P{a,264}+polar(k*pi/30,k%5?55:48),k%5?1.4f:4.f,plum);
  line({a,264},P{a,264}+polar(1.2f,31),6,dark);
  line({a,264},P{a,264}+polar(4.36f,45),4,dark);
  line({a,264},P{a,264}+polar(.14f+floorf(at)*pi/30,50),2,rose);
  dot({a,264},5,ink);
  for(int i=0;i<3;i++){
    // These three columns span the entire eight-second dolly. Let the viewport
    // clip the base and both braces independently as each column travels left.
    F q=78+1290*i-dx*1.42f;
    rect(q,96,76,852,ink);rect(q+61,130,7,795,violet);
    for(int k:{-1,1})line({q+35,322},{q+35+231*k,70},25,ink);
    for(int j=0;j<7;j++)rect(q,656+23*j,76,11,iris);
    rect(q-11,883,98,66,ink);rect(q+9,395,47,191,dark);
    for(int j=0;j<4;j++)glyphs({q+33,427+42.f*j},42,42,cream,{10+j});
  }
}
void wheel(P p,F r,F angle){
  auto at=[&](F a,F d){return p+polar(angle+a,d*r);};
  dot(p,r,ink);ring(p,.957f*r,10,pink);ring(p,.90f*r,.06f*r,violet);
  dot(p,r*.836f,dark);
  for(int j=0;j<14;j++){
    F a=tau*j/14;
    C c=j%2?violet:gold;
    tri(p,at(a,.84),at(a+.35f,.84),c);
    line(at(a+.09f,.20),at(a+.09f,.78),4,j%2?iris:peach);
    dot(at(a+.16f,.75),r*.025f,ink);
    arc(p,.985*r,.985*r,angle+a,angle+a+.36f,2.5f,gold);
  }
  ring(p,.81f*r,.03f*r,plum);ring(p,.64f*r,.013f*r,rose);
  dot(p,r*.38f,ink);ring(p,r*.33f,5,rose);
  ring(p,r*(.68f+.05f*bass),1.4f+4*pluck,gold*(.25f+.51f*bass));
  for(int j=0;j<7;j++)dot(at(tau*j/7,.274),r*.028f,peach);
  dot(p,.16f*r,iris);dot(p,r*.11f,ink);star(p,.09f*r,gold,angle);
}
void wheels(F at){
  constexpr F y=859,r=350,scroll=134;
  F phase=at*pi*.87f;
  F pan=at*scroll+r*phase;
  for(int j=0;j<110;j++){
    F x=mod(rand1(j)*2200-pan*(.13f+rand1(j*11)),2250)-290;
    F top=rand1(j*27)*1080,w=rand1(j+9)*387,h=1+rand1(j*17)*6;
    C color=(j%3?pink:gold)*.56f;
    rect(x,top,w,h,color);
    // The longest streaks straddle the repeat boundary for several frames.
    if(x+w>2250)rect(x-2250,top,w,h,color);
  }
  rect(0,0,1920,192,ink);rect(0,122,1920,41,iris);
  rect(0,132,1920,5,gold);rect(0,176,1920,8,violet);
  F o=mod(367-at*scroll,872)-872;
  for(int j=0;j<4;j++){
    F a=o+j*872;
    rect(a-231,121,462,280,dark);roundbox(a-213,176,426,281,85,ink);
    for(int k=0;k<7;k++)rect(a-153,207+k*21,306,7,iris);
  }
  for(int j=0;j<4;j++){
    F x=o+j*872;
    wheel({x,y-r},r,phase);
  }
  // Independent axleboxes hang from the frame. The outer rim never pulses.
  for(int j=0;j<4;j++){
    F x=o+j*872;
    P p={x,y-r};
    for(int k:{-1,1}){
      F a=x+k*112;
      path({{x+k*55,p.y+21},{a,p.y-17},{a,181}},33,ink);
      rect(a-11,196,22,256,plum);
      for(int m=0;m<7;m++){
        F z=227+21*m;
        roundbox(a-28,z,56,18,6,ink);
        rect(a-20,z+4,40,3,iris);
      }
      rect(a-18,387,36,12,ink);
      rect(a-16,389,32,3,peach);
    }
    roundbox(x-148,p.y-61,296,122,35,ink);
    roundbox(x-141,p.y-47,282,94,25,plum);
    for(int k:{-1,1}){
      dot({x+110*k,p.y},15,ink);ellipse({x+110*k,p.y},8,8,peach,6);
    }
    dot(p,94,ink);ring(p,84,6,rose);dot(p,70,violet);
    ring(p,54,4,peach);dot(p,45,ink);
    star(p,33+9*pluck,gold,phase);
  }
  rect(0,y,1920,220,dark);rect(0,y,1920,10,gold);rect(0,y+15,1920,39,iris);
  rect(0,y+65,1920,6,rose);
  for(int i=0;i<12;i++){
    F x=mod(216*i-pan,2592)-264;
    quad({x,y+79},{x+107,y+79},{x+39,1080},{x-77,1080},ink);
  }
  for(int j=0;j<4;j++){
    F x=o+j*872;
    star({x,y},45+144*hiss,cream,.04,.46);
    for(int i=0;i<97;i++){
      F u=mod(at*(2.5f+rand1(i*4))+rand1(i*47+j),1);
      F v=rand1(119+i)*(490+220*hiss);
      auto pos=[&](F k){return P{x-635*k,y+237*k*k-v*k};};
      line(pos(u),pos(u+.054f),2+5*hiss,(i%2?gold:pink)*(1-u),0);
      if(i%6==0)star(pos(u),12*(1-u)*hiss,cream);
    }
  }
}
