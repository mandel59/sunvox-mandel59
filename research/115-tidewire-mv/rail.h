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
void train(F nose,F rail,F s,int n){
  for(int i=n-1;i>=0;i--)car(nose-s*(816+831*i),rail,s,!i,i==n-1,s>1.5f&&i%2==0);
}
void viaduct(F pan,F y,F span,F s,bool truss){
  int start=floorf(pan/span)-1;
  C front=day>.8f?plum:ink;
  for(int i=start;i<start+int(1920/span)+4;i++){
    F x=i*span-pan;
    if(truss){
      F top=y-span*.39f;
      for(int k=0;k<4;k++){
        F a=x+span*k/4,b=a+span/4;
        P low={a,y},high={b,top};
        line(low,high,13*s,dark);
        line({b,y},{a,top},10*s,dark);
        line({a,y},{a,top},4*s,violet);
        dot(low,7*s,pink);
        rect(a,top-5*s,span/4+1,15*s,dark);
        rect(a,top-5*s,span/4+1,2*s,iris);
      }
    }
    rect(x-19*s,y,38*s,1080-y,front);
    rect(x+10*s,y,9*s,1080-y,violet);
    for(int j:{-1,1}){
      line({x,y+92*s},{x+j*span*.19f,y+6*s},21*s,front);
      line({x,y+58*s},{x+j*span*.22f,y+4*s},7*s,front);
    }
    for(int j=0;j<20;j++){
      F a=x+span*j/20;
      rect(a,y-9*s,2.2f*s,35*s,plum);
    }
  }
  rect(0,y+1,1920,25*s,front);rect(0,y,1920,3*s,pink);rect(0,y+19*s,1920,2*s,violet);
}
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
  glyphs({x,246},70,74,dark,{8,9,10});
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
    for(int j=0;j<3;j++)glyphs({q+33,435+54.f*j},41,44,cream,{8+j});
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
