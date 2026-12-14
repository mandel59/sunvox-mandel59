// The droplet in the tunnel and the closing record.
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
