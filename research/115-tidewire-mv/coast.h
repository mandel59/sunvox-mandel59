// The same horizon, birds, islands and railway recur in different light.
void clouds(F shift,F amount){
  for(int i=1;i<=345;i++){
    F x=mod(rand1(i*21)*2140-35*shift,2140)-100,y=rand1(599+i)*horizon*.89f;
    F lum=rand1(i*91),a=amount*(.64f+.36f*sinf(t*1.9f+i));
    if((P{x,y}-sun).len()<radius)continue;
    dot({x,y},.68f+1.8f*lum,gold*a);
    if(i%17==0)star({x,y},(5+5*pluck+9*lum)*a,cream*a,0,1.5);
  }
  for(int i=1;i<45;i++){
    F w=22+420*sq(rand1(i*23)),x=mod(rand1(i+44)*2780-68*shift,2780)-510;
    F y=(.13f+.66f*rand1(i*11))*horizon;
    F h=1+rand1(i+42)*4;
    auto c=(i%3?pink:gold)*(.12f+.26f*rand1(i*22));
    ellipse({x,y},w,h,c);
    ellipse({x+w*.52f,y+2*h+3},w*.34f,h*.4f,c);
  }
}
void islands(F offset,F height,F strength=1){
  for(int layer=0;layer<3;layer++){
    F jump=88+16*layer,o=offset*(layer+1)*.24f;
    C color=mix(layer==0?iris:layer==1?violet:plum,layer==0?rose:layer==1?iris:violet,day);
    auto pos=[&](int j){
      F x=j*jump-o;
      F y=horizon-height*(.28f+.14f*cosf(.59f*j+layer*5)+.23f*rand1(78*layer+j+4)
        +.29f*cosf(.37f*j-4*layer))*(1-layer*.27f);
      return P{x,min(horizon-3,y)};
    };
    int first=floorf(o/jump)-1;
    for(int j=first;j<first+28;j++){
      auto a=pos(j),b=pos(j+1);
      quad(a,b,{b.x,horizon+1},{a.x,horizon+1},color*strength,mix(color,pink,.22f)*strength);
      if(layer==0)line(a,b,1.6f,gold*.43f);
    }
  }
}
void town(F offset,F level,F height,int layer){
  F grid=height*.31f;
  int first=floorf(offset/grid)-1;
  for(int j=first;j<=first+int(1920/grid)+3;j++){
    int seed=823*layer+j;
    F x=j*grid-offset,h=(.13f+rand1(seed+218)*.87f)*height,w=grid*(.64f+rand1(61+seed)*.58f);
    F y=level-h;
    C c=mix(dark,violet,.12f+day*.4f+.43f*rand1(seed*97));
    rect(x,y,w,h+1,c);
    rect(x+w*.79f,y,w*.21f,h,mix(c,pink,.21f));
    if(j%3){
      rect(x+w*.16f,y-h*.13f,w*.45f,h*.15f,c);
      rect(x+w*.48f,y-h*.28f,1.7f,h*.24f,c);
      if(!(j%5))dot({x+w*.48f,y-h*.28f},2+1.8f*pluck,pink);
    }
    for(int k=0;k<int(h/10);k++){
      F yy=y+5+9*k;
      for(int m=0;m<3;m++)if(rand1(j*84+k*27+m)>.62)
        rect(x+(m+.5f)*w*.222f,yy,w*.14f,2.4,(k%2?gold:pink)*(.74f-day*.44f));
    }
  }
}
void beacon(F x,F y,F s){
  auto pt=[&](F dx,F dy){return P{x+dx*s,y+dy*s};};
  for(int k:{-1,1}){
    line(pt(k*33,0),pt(k*3,-224),5*s,dark,3*s);
    for(int i=0;i<9;i++){
      F v=i*24,r=33-v*.134f;
      line(pt(k*r,-v),pt(-k*(r-3),-v-24),2*s,plum);
      line(pt(k*r,-v),pt(-k*r,-v),2*s,plum);
    }
  }
  for(int i:{140,171,193}){rect(x-21*s,y-i*s,42*s,6*s,dark);rect(x-18*s,y-i*s,36*s,s,pink);}
  line(pt(0,-190),pt(0,-270),4*s,plum,1.5f*s);
  dot(pt(0,-270),4*s,gold);
  star(pt(0,-270),s*(8+16*powf(.5f+.5f*cosf(t*pi),9.f)),pink);
}
void catenary(F pan,F y,F spacing,F unit,bool closeup=false){
  C c=closeup?ink:dark;
  int start=floorf(pan/spacing)-1;
  for(int i=start;i<=start+int(1920/spacing)+3;i++){
    F x=spacing*i-pan;
    for(int j=0;j<3;j++){
      F a=y+unit*(j==0?0:j==1?12:56), sag=unit*(j==0?65:j==1?54:23);
      curve({x,a},{x+spacing*.3f,a+sag},{x+spacing*.7f,a+sag},{x+spacing,a},unit*(j?2:3),c);
    }
    for(int j=1;j<=5;j++){
      F u=j/6.f;
      rect(x+spacing*u,y+unit*(12+162*u*(1-u)),1.3f*unit,unit*(44-93*u*(1-u)),c);
    }
    if(x< -240||x>2160)continue;
    rect(x-6*unit,y-36*unit,12*unit,1520,c);
    rect(x+4*unit,y-36*unit,unit*2,1520,iris*.85f);
    for(int j:{0,54}){
      F a=y+j*unit;rect(x-39*unit,a,91*unit,unit*6,c);
      for(int l:{-30,-14,17,40}){
        rect(x+l*unit,a-12*unit,4*unit,16*unit,c);
        rect(x+(l-2)*unit,a-9*unit,8*unit,5*unit,c);
      }
      line({x,a+43*unit},{x+47*unit,a},4*unit,c);
    }
    if(i%2==0)for(int j=0;j<5;j++)rect(x-6*unit,y+(108+j*10)*unit,12*unit,4*unit,j%2?gold:c);
  }
}
void flock(F progress,F y,F size,int count,int direction=1){
  for(int i=0;i<count;i++){
    F phase=rand1(i*73)*tau, scale=size*(.32f+.68f*rand1(i+6));
    F x=mix(-120,2170,progress)-i*93+144*sinf(i*14);
    if(direction<0)x=1920-x;
    if(x< -100||x>2020)continue;
    F a=y+sin(t*1.75f+phase)*21.f+142.f*rand1(i*14)-64.f;
    P body={x,a};
    F wing=sinf(t*(4.6f+.54f*cosf(i))+phase);
    C c=i%4==1?cream:dark;
    for(int j:{-1,1}){
      auto pt=[&](F dx,F dy){return body+P{dx*j*scale,dy*scale};};
      curve(body,pt(.20,-.20),pt(.48,-.64-.10*wing),pt(1,wing*.63f-.37f),.16*scale,c,.01f*scale,12);
    }
    ellipse(body,.15f*scale,.09f*scale,c);
  }
}
void glints(F shift,F top,F strength){
  for(int i=1;i<=119;i++){
    F f=rand1(i*47),x=mod(rand1(i)*1930-shift*(.46+f),1950)-10;
    F y=mix(top,1090,f),q=powf(max(0.f,cosf(i*7.1f+t*(2.8f+rand1(i+8)*2))),7.f);
    F sz=(.38f+f)*q*(1+10*hiss+4*pluck)*strength;
    if(sz>.2f){star({x,y},sz,gold,0,1.4f);ellipse({x,y},sz*2.5f,sz*.088f,cream);}
  }
}
void rain(F at,F strength){
  for(int i=1;i<260;i++){
    F z=rand1(i*38),v=530+z*650;
    F y=mod(1113*rand1(4*i)+v*at,1140)-38;
    F x=mod(rand1(i*41)*1960-v*.31f*at,1960)-10;
    line({x,y},{x-16*z,y+50*z},.72f+z,pink*(strength*(.06f+.33f*z)),.35f);
  }
}
// A forward-leaning wordmark drawn like the paired rails and rounded end of a carriage.
void title(P center,F width,C color,F alpha){
  if(alpha<=0)return;
  F s=width/765;
  C c=color*alpha;
  auto p=[&](F x,F y){return center+P{(x-382.5f+(50-y)*.20f)*s,(y-50)*s};};
  auto bar=[&](F x,F y,F w,F h){quad(p(x,y),p(x+w,y),p(x+w,y+h),p(x,y+h),c);};
  // Adjacent strokes share edges so that each sample is blended only
  // once when the title fades in or out.
  auto point=[&](P a){return p(a.x,a.y);};
  auto rim=[](F x,F h,F r,int i,F inset=0.f){
    if(i==0)return P{x,inset};
    if(i==54)return P{x,2*h-inset};
    F a=(i-27)*pi/54;
    return P{x+cosf(a)*(r-inset),h+sinf(a)*(h-inset)};
  };
  auto bowl=[&](F x,F h,F r){
    auto z=[&](int i,F inset){return point(rim(x,h,r,i,inset));};
    for(int i=0;i<54;i++)quad(z(i,0),z(i+1,0),z(i+1,18),z(i,18),c);
  };
  auto e=[&](F x){bar(x,0,20,100);bar(x+20,0,58,18);bar(x+20,41,48,17);bar(x+20,82,58,18);};
  bar(0,0,99,19);bar(40,19,21,81);bar(119,0,21,100);
  bar(165,0,20,100);bar(185,0,24,18);bar(185,82,24,18);bowl(209,50,51);
  e(280);
  // W: partition the two mirrored Vs at the midlines of their joins.
  // Each stroke is 21 units wide and the opposing edges converge by 44.
  constexpr F split=100*21.f/44,join=100-split;
  for(int side:{-1,1}){
    auto w=[&](F dx,F y){return p(431.5f+side*dx,y);};
    poly({w(54.5,0),w(33.5,0),w(22,join),w(22,100),w(32.5,100)},c);
    poly({w(10.5,0),w(0,0),w(0,split),w(11.5,100),w(22,100),w(22,join)},c);
  }
  bar(507,0,21,100);
  bar(553,0,20,100);bar(573,0,39,18);bar(573,48,39,18);bowl(612,33,34);
  // R: begin the leg on the underside of the crossbar, then trace the
  // existing outside arc up to its intersection with the right leg edge.
  auto right=[](F y){return 646.f+(y-100)*27.f/43;};
  P foot=p(646,100);
  quad(p(right(66)-24,66),p(612,66),foot,p(622,100),c);
  for(int i=54;i>0;i--){
    P a=rim(612,33,34,i),b=rim(612,33,34,i-1);
    F da=right(a.y)-a.x,db=right(b.y)-b.x;
    if(db<=0)b=mix(a,b,da/(da-db));
    tri(foot,point(a),point(b),c);
    if(db<=0)break;
  }
  e(671);
  for(int k=0;k<3;k++)bar(-51+k*9,k*7,49-k*9,4);
  P sub=center+P{0,111*s};
  glyphs(sub,47*s,71*s,c,{0,1,2,3});
  for(int k:{-1,1}){
    // Clip the outer point of the star where it meets the rule.
    P o=sub+P{k*156*s,0},start=o+P{k*4*s,0};
    line(start,sub+P{k*289*s,0},1.8f*s,c,.6f*s);
    for(int x:{-1,1})for(int y:{-1,1}){
      P a={0,y*7.f};
      auto at=[&](P v){return o+P{k*v.x,v.y}*s;};
      for(int i=1;i<=8;i++){
        F f=i/8.f;
        P b={x*7*sq(f),y*7*sq(1-f)};
        if(b.x>=4){
          P edge=at(mix(a,b,(4-a.x)/(b.x-a.x)));
          tri(o,at(a),edge,c);tri(o,edge,start,c);break;
        }
        tri(o,at(a),at(b),c);a=b;
      }
    }
  }
}
void handle(P top,F size,F at){
  F a=.058f*sin(at*2.5f)+.087f;
  auto pos=[&](F x,F y){return top+P{(x*cosf(a)-y*sinf(a))*size,(x*sinf(a)+y*cosf(a))*size};};
  line(top,pos(0,153),32*size,ink);
  line(pos(12,0),pos(12,154),3*size,iris);
  P p=pos(0,216);
  ring(p,70*size,24*size,ink);arc(p,60*size,60*size,pi,pi*1.91f,2.5f*size,violet);
  arc(p,81*size,81*size,.14f,2.5,2.4f*size,rose);
  line(pos(0,136),pos(0,163),42*size,dark);
  dot(pos(0,149),6*size,ink);dot(pos(1,149),2*size,iris);
}
void windowFrame(F at){
  F y=sin(at*3)*1.8f;
  for(int i=0;i<2;i++){
    F w=(i?103:80),h=(i?82:63),r=117;
    C c=i?ink:dark;
    rect(0,0,w,1080,c);rect(1920-w,0,w,1080,c);
    rect(0,0,1920,h+y,c);rect(0,1080-h+y,1920,h-y,c);
    for(int sx:{-1,1})for(int sy:{-1,1}){
      P p={960+sx*(960-w-r),540+y+sy*(540-h-r)};
      for(int k=0;k<38;k++){
        F a=pi*.5f*k/38,b=pi*.5f*(k+1)/38;
        tri(p+P{sx*r,sy*r},p+P{sx*r*cosf(a),sy*r*sinf(a)},p+P{sx*r*cosf(b),sy*r*sinf(b)},c);
      }
    }
    if(i){rect(w+r,h+y,1920-2*(w+r),3,iris);rect(0,1080-h+y+17,1920,4,violet);}
  }
  handle({224,-27},1.28,at);handle({426,-43},.97,at+.43f);
  handle({1680,-47},1.14,at-.14f);
  for(int i=0;i<3;i++){
    F x=445+i*375;
    line({x,148},{x+297,148},8,cream*.073);
    line({x,160},{x+297,160},3,cream*.073);
  }
}

