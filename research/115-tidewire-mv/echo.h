// The tunnel break. A bead descends onto a string, then reflected rings turn into the portal.
void aperture(P p,F radius,C c){
  if(radius<=0){rect(0,0,1920,1080,c);return;}
  for(int i=0;i<192;i++){
    P u=polar(i*tau/192),v=polar((i+1)*tau/192);
    quad(p+u*radius,p+v*radius,p+v*2330,p+u*2330,c);
  }
}
void sleeve(P p,F radius,F spin,F a){
  for(int i=0;i<14;i++){
    F angle=spin+i*tau/14;P u=polar(angle),v=u.perp();
    tri(p,p+(u*(-23)+v*(-72))*(radius/73),p+(u*3-v*63)*(radius/73),(i%2?gold:violet)*a);
  }
}
void bead(P p,F r,C c){
  if(r<1)return;
  for(int k:{-1,1}){
    P last=p+P{0,-2.38f*r};
    for(int i=1;i<=24;i++){
      F u=F(i)/24;
      P q=bez(p+P{0,-2.38f*r},p+P{.18f*r*k,-1.25f*r},p+P{r*k,-.75f*r},p+P{k*r,0},u);
      tri(p,last,q,c);last=q;
    }
  }
  arc(p,.5f*r,.5f*r,0,pi,r,c);
}
void strings(){
  F u=t-48, y=655,phase=mod(u,2);
  P center={960,y};
  rect(0,0,1920,1080,ink);
  grad(0,147,1920,510,ink,plum*.75);
  grad(0,y,1920,470,plum*.75,ink);
  for(int j=0;j<340;j++){
    F x=rand1(j*41)*1920,z=rand1(j*99);
    F yy=mod(rand1(j*97)*1080-u*(5+z*19),1080);
    dot({x,yy},.5+z*1.8,(j%4?pink:gold)*(.35+.32*sin(j+t*2.53)));
  }
  // Ellipses unfold from a single point on the surface.
  for(int i=0;i<17;i++){
    F v=u-i*.5f;
    if(v<0||v>5)continue;
    F r=13+v*(202+19*pluck),a=ss(5,1,v)*ss(0,.3,v);
    arc(center,r,r*(.17f+.065f*sinf(i)),0,tau,(i%4==0?4:1.6f),mix(pink,gold,i%4==0?1:0)*a);
    F f=1.34f*v+i*6;
    star(center+P{r*cosf(f),r*(.17f+.065f*sinf(i))*sinf(f)},14*a,gold);
  }
  P origin={960,486};
  for(int k=0;k<12;k++){
    F r=220+k*k*4.1f+24*cosf(u*.9+k*.24);
    F a=spin+k*.88f+(k%2?.32f:-.28f)*u;
    C col=(k%3==0?pink:iris)*(.84f-k*.052f);
    arc(origin,r,r,a,a+pi*1.33,1.8f,col);
    star(origin+polar(a,r),12+13*pluck,gold,a);
  }
  for(int k=10;k>=0;k--){
    auto pt=[&](F x){
      F v=(x-960)/960, wave=phase-abs(v)*.74f;
      F osc=sin(wave*15-k*.16f)*expf(-2.57f*max(0.f,wave))*ss(-.12,0,wave);
      return P{x,y+(24+139*pluck)*osc*(1-v*v)+k*6*sinf(v*5+u*2)};
    };
    for(int i=0;i<240;i++)line(pt(i*8),pt(i*8+8),k==0?4:1.4f,k==0?gold:pink*(.75f-.057f*k));
  }
  for(int i=0;i<74;i++){
    F f=rand1(i+838)*tau, v=rand1(i+317);
    F a=phase*.85f;
    P pos=center+P{a*cosf(f)*600,(-564-451*v)*a+1380*a*a};
    if(pos.y<y)star(pos,(4+14*v)*(1-a),i%3?peach:gold);
  }
  F down=ss(.22,2,phase);
  F r=(26+32*down+7*pluck)*ss(.15,.63,phase);
  P p={960,192+450*sq(down)};
  bead(p,r,gold);bead(p+P{0,-.18f*r},r*.70f,rose);
  star(p,r*.67,cream,0,1.68);
  F flare=ss(.64,0,phase);
  star(center,flare*175,cream,0,.61);
  ellipse(center,flare*483,3.1,gold*flare);
  F end=ss(7.06,8,u);
  if(end>0){
    dot({960,525},end*1150,ink);
    ring({960,525},end*1150,5,pink);
  }
}
void tunnel(){
  F u=t-56;
  P c={960,525};
  F radius=9+74*ss(0,6,u)+1280*powf(u/8,9);
  aperture(c,radius,ink);
  for(int i=0;i<12;i++){
    F f=(i+mod(u*2,1))/12;
    F r=radius+1340*f*f*f;
    if(r>1300)continue;
    C a=mix(violet,rose,1-f);
    ring(c,r,1+12*sq(f),a*ss(0,.32f,f));ring(c,r+9+16*f,1.6,iris);
    for(int k=0;k<14;k++){
      F angle=k*tau/14-pi*.50f;
      arc(c,r,r,angle-.083f,angle+.083f,2+11*f,gold*(.17f+.78f*f),12);
      if(k%2==0)dot(c+polar(angle,r),3+6*f,peach);
    }
  }
  for(int j=0;j<56;j++){
    P dir=polar(tau*j/56);
    line(c+dir*radius,c+dir*1410,.7f,(j%4?plum:rose)*.68,7);
  }
  for(int i=0;i<6;i++){
    F f=(i+mod(u,1))/6;
    F r=radius+1190*f*f;
    for(int k:{-1,1}){
      P direction=polar(-pi*.5f+k*.92f);
      line(c+direction*r,c+direction*(r+59*f),4+21*f,gold);
      star(c+direction*r,32*f,cream);
    }
  }
  ring(c,radius,7,gold);ring(c,radius+9,4,pink);
  Crossing().draw();
}
void closeTitle(){
  F u=t-108;P p={960,540};
  F open=ss(0,1.66,u), exit=ss(4,7.22,u);
  F r=1345*open*(1-exit);
  if(r>.1){
    dot(p,r,pink);
    // Rotate the jacket print as a record, leaving a label for the reprise.
    sleeve(p,r,.28f*u+pi*ss(0,2,u),1);
    aperture(p,r,ink*ss(4,4.65,u));
    ring(p,r,3,pink);
    F label=min(407.f*ss(.42f,1.78f,u),r*.72f);
    dot(p,label,dark);ring(p,label,6,gold);
    for(int j=0;j<6;j++)ring(p,label*(.88f+.014f*j),1+j%2,iris);
    F w=label*1.59f;
    title(p+P{0,-.053f*w},w,cream,ss(.9,1.86,u)*ss(6.31,5.18,u));
    for(int k:{-1,1}){
      P a=p+P{0,label*.62f*k};
      star(a,label*.083f,pink,u*.44);
      dot(a,label*.014f,gold);
    }
  }
  F a=ss(6.53,7.25,u);
  rect(0,0,1920,1080,ink*a);star(p,109*a*ss(7.94,7.20,u),gold,0,1.28);
}

