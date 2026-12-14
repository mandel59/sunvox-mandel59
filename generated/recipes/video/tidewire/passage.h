// Masonry, keystone and lamp layout as seen from the approaching cab.
// The portal's local radius is one. Screen y at the spring line is zero.
void cedar(P root,F h,C c,int seed) {
  if(h<2||root.x < -h ||root.x>1920+h||root.y<-2)return;
  F lean=h*(rand1(seed)-.5f)*.12f;
  P tip=root+P{lean,-h};
  line(root,tip,.056f*h,c,.009f*h);
  for(int j=0;j<6;j++){
    F v=.24f+.125f*j, w=h*(.061f+.022f*j);
    P a=mix(tip,root,v);
    tri(mix(tip,root,v-.27f),a+P{-w,0},a+P{w,.02f*h},c);
    tri(mix(tip,root,v-.20f),a+P{-w*.56f,.043f*h},a+P{w*.58f,.066f*h},c);
  }
}
void mountain(P o,F r,F rise,F bias,int seed){
  // The ridge, rock faces and trees all share their silhouette.
  auto top=[&](int i){
    F v=.206f*i;
    F h=rise+.32f*sinf(v*2+seed)+.24f*cosf(v*4.85f)+rand1(i+seed)*.19f
           +bias*v-.155f*abs(v);
    return o+P{v*r,-r*h};
  };
  for(int i=-58;i<58;i++){
    P a=top(i),b=top(i+1);if(b.x<0||a.x>1920)continue;
    F end=max(1100.f,o.y+3*r);
    C stone=mix(plum,violet,rand1(i+seed+7)*.65f+.13f*day);
    quad(a,b,{b.x,end},{a.x,end},stone,ink);
    P v=mix(a,b,.36f);
    tri(a,b,v+P{0,r*(1.5f+rand1(i+132))},mix(dark,plum,day)*.7f);
    line(a,b,1+r*.009f,pink*.72f);
    for(int k=0;k<4;k++){
      int index=i*7+k+seed;
      P p=mix(a,b,k*.25f)+P{0,r*.026f};
      cedar(p,r*(.091f+rand1(index)*.30f),mix(dark,ink,rand1(345+index)),index);
    }
    for(int k=0;k<6;k++){
      P p=a+P{rand1(i*6+k+43)*r*.12f,(.11f+rand1(i*31+k)*2.9f)*r};
      line(p,p+P{.023f*r,r*(.05f+rand1(i*153+k)*.18f)},r*.006f,rose*.29f,.1);
    }
  }
}
struct Gate {
  P center;
  F r,k;
  P at(F x,F y)const{return center+P{r*k*x,r*y};}
  P edge(F a,F s)const{return at(cosf(a)*s,sinf(a)*s);}
  void box(F x,F y,F w,F h,C c)const{rect(at(x,y).x,at(x,y).y,r*k*w,r*h,c);}
  void band(F start,F end,F width,F height,C c)const{
    int count=max(3,int((end-start)*32));
    for(int i=0;i<count;i++){
      F a=mix(start,end,F(i)/count),b=mix(start,end,F(i+1)/count);
      quad(edge(a,width),edge(b,width),edge(b,height),edge(a,height),c);
    }
  }
  void face()const{
    // Bonded brick infill, chamfered piers and a radial arch.
    box(-1.91,-1.74,3.82,2.84,ink);
    for(int y=0;y<20;y++)for(int j=-7;j<=6;j++){
      F x=j*.30f+(y%2?.15f:0);
      if(x< -1.85f||x>1.57f)continue;
      C c=mix(plum,iris,rand1(y*27+j)*.47f+day*.16f);
      box(x,-1.7f+y*.137f,.291f,.128f,c);
    }
    for(int side:{-1,1}){
      F x=1.60f*side;
      box(x-.23f,-1.76,.46,2.86,dark);
      box(x-.13f,-1.69,.26,2.75,violet);
      box(x-.09f,-1.41,.18,2.44,plum);
      box(x-.016f,-1.31,.032,2.22,iris);
      for(int j=0;j<4;j++)box(x-.23f,-1.68f+j*.074f,.46,.028,rose);
      box(x-.21f,.71,.42,.41,dark);box(x-.21f,.74,.42,.031,pink);
      box(x-.06f,.14,.12,.27,ink);
      box(x-.041f,.16,.082,.20,gold);
      star(at(x,.24),r*.132f,cream,0,1.32);
      box(1.16f*side-.185f,0,.37,1.15,dark);
      for(int j=0;j<7;j++){
        box(1.16f*side-.164f,.157f*j,.328,.144,j%2?iris:violet);
        box(1.01f*side-.012f,.157f*j,.024,.144,pink);
      }
      box(1.16f*side-.232f,-.067,.464,.133,ink);
      box(1.16f*side-.225f,-.045,.45,.065,peach);
    }
    band(pi,tau,.978,1.38,ink);
    for(int j=0;j<29;j++){
      F a=pi+pi*j/29,b=a+pi/29;
      band(a+.004f,b-.004f,1.018,1.332,j==14?gold:j%2?iris:violet);
      band(a+.004f,b-.004f,1.03,1.076,peach);
      band(a+.004f,b-.004f,1.265,1.28,rose);
    }
    band(pi,tau,1.365,1.38,pink);
    box(-1.98,-1.83,3.96,.146,ink);box(-2,-1.83,4,.026,gold);
    box(-1.93,-1.724,3.86,.046,iris);
    box(-.71,-1.78,1.42,.377,pink);box(-.688,-1.756,1.376,.329,ink);
    glyphs(at(0,-1.59),min(k+.12f,1.f)*r*.274f,r*k*.30f,cream,{8,9,14,15});
    // Clear opening. Lining in the next pass meets these jambs at the same radius.
    box(-1,0,2,1.025,ink);
    for(int j=0;j<96;j++)tri(center,edge(pi+pi*j/96,1),edge(pi+pi*(j+1)/96,1),ink);
    for(int side:{-1,1}){
      F x=.948f*side;
      box(x-.011f,0,.022,1.035,iris);
      box(x-.023f,.078,.046,.097,gold);
    }
    band(pi,tau,.942,.96,violet);
    band(pi,tau,.864,.878,iris);
    star(at(0,-1.172f),.092f*r,plum);
  }
};
void blockSignal(P p,F h){
  rect(p.x-h*.021f,p.y-h,.042f*h,h,ink);
  rect(p.x-.108f*h,p.y-h*.79f,.216f*h,h*.032f,ink);
  for(int j=0;j<7;j++)rect(p.x-.048f*h,p.y-h*(.15f+.082f*j),.096f*h,.017f*h,ink);
  roundbox(p.x-.093f*h,p.y-h*1.075f,.186f*h,.337f*h,.092f*h,ink);
  for(int side:{0,1}){
    P a=p+P{0,h*(-.978f+.142f*side)};
    dot(a,h*.068f,violet);
    dot(a,h*.055f,side?dark:gold);
    if(!side)star(a,h*(.096f+.071f*hiss),cream);
  }
}
// Cab shot. Z is distance in metres along one continuous railway.
// 4 m lighting bays pass at 120 BPM. Both ends use the same arch section.
struct Passage {
  static constexpr F R=3.25f, focal=1060, velocity=8, bay=4.f, clipZ=.76f;
  const F start=3.35f+(48-t)*velocity, end=start+16*velocity;
  const F h=2.12f+.012f*sinf(t*2*pi);
  const F turn=ss(47,51,t)*ss(61,56,t);
  const F rise=ss(55,64,t);
  const F bend=ss(62.8f,66,t),pitch=ss(61.5f,64,t);
  const F level=mix(548,horizon-11,pitch);
  const F seaward=ss(65.92f,67.96f,t);
  P origin(F z)const{
    F f=z/(z+16),lean=turn*219*sinf((t-47)*.67f+.58f);
    return {960+f*(lean+bend*(316+178*ss(31,92,z)))+3*sinf(t*3.37f),
            level+f*turn*29*sinf(t*.79f)+2*sinf(t*2.13f)};
  }
  F visibility(F z)const{return 1-pitch*ss(59,109,z);}
  P q(F x,F y,F z)const{
    P p=origin(z)+P{x+5.35f*seaward,h+1.2f*seaward-y}*(focal/z);
    // Carry both rails and gantries to one point in the sunrise. Only
    // change distant geometry after the tunnel, never the near wall.
    if(z>59 && t>61.5f) p=mix(P{961+507*bend,level},p,visibility(z));
    if(seaward==0)return p;
    // Ease out over the water, looking left of the curving viaduct.
    // Project the yaw before clipping so the near posts leave the frame first.
    F angle=.739f*seaward,c=cosf(angle),s=sinf(angle),nx=(p.x-960)/focal;
    F w=max(.36f,c-nx*s);
    return {960+focal*(nx*c+s)/w,level+(p.y-level)/w};
  }
  P roof(F angle,F z,F radius=R)const{
    return q(radius*cosf(angle),R-radius*sinf(angle),z);
  }
  void slope()const{
    F scale=focal/start, r=scale*R;
    P c=q(0,R,start);
    mountain(c,r,2.03f,-.205f,7);
    // Buttresses in the cut rock and wall-mounted warning bars.
    for(int side:{-1,1}){
      P a=c+P{1.78f*side*r,-1.25f*r};
      P b=c+P{3.65f*side*r,-.48f*r};
      quad(a,b,{b.x,1150},{a.x,1150},plum,dark);
      line(a,b,.048f*r,pink);
      for(int i=0;i<11;i++){
        P p=mix(a,b,i*.1f);
        rect(p.x,p.y,r*.062f,1340,ink);
        for(int j=0;j<8;j++)rect(p.x,p.y+j*r*.23f,r*.21f,r*.013f,ink*.7);
      }
    }
    Gate{c,r,1}.face();
    F z=start-3.2f;
    if(z>clipZ){
      P foot=q(-3.02f,0,z);
      blockSignal(foot,4.08f*focal/z);
      for(int side:{-1,1}){
        P a=q(4.39f*side,.1f,z);
        P b=q(4.39f*side,1.24f,z);
        line(a,b,.28f*focal/z,ink);
        for(int k=0;k<4;k++)line(mix(a,b,k*.25f),mix(a,b,k*.25f+.11f),.28f*focal/z,gold);
      }
    }
  }
  void lining(F b,int j)const{
    if(b<=clipZ)return;
    // Anchor each feature to the full bay. Clipping the bay first makes
    // the lights slide and drops the recess while its far jamb is visible.
    auto depth=[b](F fraction){return max(clipZ,mix(b-bay,b,fraction));};
    F a=depth(0);
    F s=focal/b, v=focal/a;
    F wash=ss(113,128,F(j*4))*rise;
    F level=.12f+.82f*wash+.07f*pluck;
    F response=ss(49,50,t)*ss(56.7,56,t)*ss(28,9,b)*ss(3.3,6,b);
    C body=mix(ink,iris,level*.61f);
    C cap=mix(dark,rose,level*.42f);
    // Brick vault. The keystones are lit in fourteen alternating spans.
    for(int i=0;i<42;i++){
      F low=pi+pi*i/42,high=pi+pi*(i+1)/42;
      C c=mix(body,cap,rand1(j*51+i)*.43f+.44f*sq(sinf(low)));
      quad(roof(low,b),roof(high,b),roof(high,a),roof(low,a),c);
      if(i%3==0){
        line(roof(low,b),roof(low,a),.011f*s,mix(violet,pink,wash)*.74f,.011f*v);
      }
    }
    for(int k:{-1,1}){
      auto edge=[&](F y,F z){return q(R*k,y,z);};
      quad(edge(R,b),edge(0,b),edge(0,a),edge(R,a),cap,body);
      for(int i=0;i<7;i++){
        F y=.32f+i*.404f;
        line(edge(y,b),edge(y,a),.015f*s,ink*.9f,.015f*v);
        F z=depth(i%2?.76f:.32f);
        line(edge(y,z),edge(y+.4f,z),.019f*focal/z,ink*.78f);
      }
      for(F y:{.16f,.92f,1.05f,2.88f,3.14f}){
        line(edge(y,b),edge(y,a),.07f*s,ink,.07f*v);
        line(edge(y+.034,b),edge(y+.034,a),.019f*s,mix(iris,peach,wash),.019f*v);
      }
      F z=depth(.64f);
      C lamp=mix(rose,gold,.38f+.51f*rise);
      quad(edge(1.62,b),edge(1.84,b),edge(1.84,a),edge(1.62,a),plum);
      line(edge(1.76,b),edge(1.76,a),.044f*s,lamp,.044f*v);
      line(edge(2.63,b),edge(2.63,z),.205f*s,ink,.205f*focal/z);
      line(edge(2.63,b),edge(2.63,z),.113f*s,lamp,.113f*focal/z);
      // Side recesses give the tunnel a human scale.
      if(j%4==2){
        F e=depth(.9f),d=depth(.54f),markEnd=depth(.64f+.18f/bay);
        quad(edge(.24,e),edge(2.31,e),edge(2.31,d),edge(.24,d),ink);
        line(edge(2.13,e),edge(2.13,d),.044f*s,pink,.044f*focal/d);
        line(edge(.9,e),edge(.9,d),.070f*s,violet,.070f*focal/d);
        for(int m=0;m<5;m++)line(edge(.47+.23f*m,z),edge(.47+.23f*m,markEnd),.07f*s,peach);
      }
    }
    // The lip of each ring has depth, including side piers.
    P c=q(0,R,b);
    F r=R*s;
    Gate g{c,r,1};
    g.band(pi,tau,.941f,1.005f,ink);
    g.band(pi,tau,.938f,.948f,mix(violet,peach,.25f+.60f*wash));
    for(int k:{-1,1}){
      g.box(.975f*k-.035f,-.005,.071,1.02,ink);
      g.box(.949f*k-.006f,0,.012,1.01,violet);
      P p=q(k*3.04f,2.59f,b);
      dot(p,.103f*s,ink);
      dot(p,.064f*s,gold);
      star(p,(.12f+.14f*hiss)*s,cream);
    }
    if(j%2==0)for(int i=0;i<14;i++){
      F low=pi+pi*(i+.14f)/14;
      g.band(low,low+.135f,.968,.982,i%2?rose:gold);
      if(response>.01f){
        F beat=.5f+.5f*cosf((t-50)*pi-abs(6.5f-i)*.53f);
        F light=response*beat;
        star(g.edge(low+.07f,.965f),s*(.053f+.14f*light),gold*light,0,1.6);
      }
    }
    P p=q(0,6.27f,b);
    line(p,q(0,5.56f,b),.054f*s,ink);
    line(q(-.34f,5.6f,b),q(.34f,5.6f,b),.062f*s,iris);
    if(j%4==0)star(p,.182f*s,gold);
  }
  void strip(F x,F width,F y,F a,F b,C c)const{
    quad(q(x-width/2,y,a),q(x+width/2,y,a),q(x+width/2,y,b),q(x-width/2,y,b),c*visibility((a+b)*.5f));
  }
  void route()const{
    F pass=(t-44)*velocity;
    auto wire=[&](F z){return q(0,mix(5.54f,DawnBridge::wire,ss(end,end+12,z)),z);};
    for(int i=155;i>=0;i--){
      F a=.74f+i*.75f,b=a+.75f,z=(a+b)*.5f;
      F outside=max(ss(start+1,start-1,z),ss(end-1,end+1,z));
      F width=mix(6.63f,5.50f,outside);
      strip(0,width,-.045,a,b,ink);
      strip(0,3.51f,0,a,b,mix(dark,plum,outside*.8));
      for(int k:{-1,1}){
        strip(k*2.29f,.60f,.024f,a,b,mix(dark,violet,.15f+.41f*outside));
        strip(k*2.57f,.039f,.050f,a,b,mix(iris,pink,outside));
        strip(k*1.89f,.092f,.017f,a,b,mix(plum,violet,outside));
      }
    }
    for(int i=187;i>0;i--){
      F z=i*.625f-mod(pass,.625f);
      if(z<1.35)continue;
      strip(0,2.91f,.021f,z-.23f,z,plum);
      line(q(-1.46,.024f,z),q(1.46,.024f,z),14.f/z,iris*(.8f*visibility(z)));
      for(int k:{-1,1})strip(k*.78,.40f,.039,z-.207,z-.032,ink);
    }
    for(int i=155;i>=0;i--){
      F a=.74f+i*.75f,b=a+.75f,z=(a+b)*.5f;
      F outside=max(ss(start+3,start-1,z),ss(end-4,end+1,z));
      F light=sq(.5f+.5f*cosf((z-start)*pi*.5f));
      C rail=mix(mix(iris,pink,.28f+.62f*light),gold,sat(outside+.73f*rise));
      for(int k:{-1,1}){
        strip(k*.79f,.204f,.073,a,b,ink);
        strip(k*.79f,.133f,.105,a,b,rail);
        strip(k*.74f,.034f,.127,a,b,mix(rose,cream,.49f+.48f*rise));
        if(outside>.01f&&z>end-4){
          F walk=k*DawnBridge::walk;
          for(F h:{DawnBridge::midBar,DawnBridge::handrail})
            line(q(walk,h,a),q(walk,h,b),35/a,plum*(outside*visibility(z)),35/b);
        }else if(outside>.01f){
          line(q(k*2.61,.82,a),q(k*2.61,.82,b),51/a,dark*(outside*visibility(z)),51/b);
          line(q(k*2.61,.87,a),q(k*2.61,.87,b),12/a,peach*(outside*visibility(z)),12/b);
        }
      }
      if(z<109)line(wire(a),wire(b),.019f*focal/a,ink*ss(109,82,z),.019f*focal/b);
    }
    for(int i=0;i<54;i++){
      F z=i*2.0f-mod(pass,2);
      if(z>1.04f&&z<start){
        for(int k:{-1,1}){
          line(q(k*2.59f,0,z),q(k*2.59f,.9,z),65/z,dark*visibility(z));
          dot(q(k*2.59f,.88,z),36/z,cream*visibility(z));
        }
      }
    }
    // Align every tenth railing post with a pair of masts.
    for(F z=end;z<109;z+=DawnBridge::spacing){
      if(z<1.04f)continue;
      F fade=visibility(z);
      for(int k:{-1,1}){
        F x=k*DawnBridge::walk;
        line(q(x,0,z),q(x,DawnBridge::post,z),48/z,plum*fade);
        dot(q(x,DawnBridge::handrail,z),20/z,pink*fade);
      }
    }
  }
  void bridgeMasts()const{
    // First pair half a span beyond the portal. Leave the sky open.
    for(int j=4;j>=0;j--){
      F z=end+(j+.5f)*DawnBridge::span;
      if(z<=clipZ||z>109)continue;
      F alpha=visibility(z)*ss(109,93,z);
      auto view=[&](F x,F y){return q(x,y,z);};
      F scale=focal/z*visibility(z);
      for(int k:{-1,1})DawnBridge::mast(view,k,scale,alpha,.72f);
      DawnBridge::hanger(view,scale,alpha);
    }
  }
  void afterimage()const{
    // The window bead appears in the moving vault. The train remains in view.
    F a=ss(48.8,50,t)*ss(56.6,55.2,t);
    if(a<=0)return;
    F u=mod(t-48,2), sweep=ss(0,1.94f,u);
    P p=origin(24);
    F y=p.y+115;
    P drop={p.x,y-375*(1-sq(sweep))};
    F radius=(33+16*pluck)*ss(0,.37,u);
    line({p.x,-4},drop,1.6,gold*(.43f*a));
    bead(drop,radius,gold*a);
    bead(drop+P{0,-.14f*radius},radius*.72f,rose*a);
    star(drop,radius*.63f,cream*a,.12,1.6);
    for(int i=0;i<5;i++){
      F f=mod(t-48+i*.5f,2.5f);
      F r=(f*352+14);
      arc({p.x,y+f*20},r,.18f*r,0,tau,1.9f,(i%2?gold:pink)*(a*ss(2.48f,.15f,f)));
    }
    star({p.x,y},197*ss(.52f,0,u),cream*a,0,.38);
    // Reflected points follow the arch. The light spreads from the railhead
    // up both sides rather than blanking the field for each strike.
    F progress=ss(0,1.86f,u);
    for(int k:{-1,1})for(int j=0;j<21;j++){
      F v=progress-j*.020f;
      if(v<=0)continue;
      F angle=pi*1.5f+k*(1-v)*pi*.89f;
      F r=mix(151,414,v);
      P loc=p+P{.92f*r*cosf(angle),r*sinf(angle)};
      F intensity=a*ss(1,.74f,v)*ss(21,0,j);
      star(loc,(17*intensity+5*pluck),gold*intensity,.32f,1.48f);
      dot(loc,3.8f*intensity,cream);
    }
    for(int i=0;i<87;i++){
      F f=mod(rand1(i+18)+.56f*t,1);
      F v=rand1(i*15);
      P loc=p+polar(tau*rand1(5*i+32),71+882*f*f);
      star(loc,(4+9*v)*(1-f),pink*(a*ss(0,.23,f)));
    }
  }
  void draw()const{
    glints(t>=56?t*17:t*21,horizon,t>=56?seaGlints():.8f);
    // The masts are seaward of the portal and outside the bridge railings.
    // Draw them behind both, so the masonry clips the fixtures as we emerge.
    bridgeMasts();
    if(start>clipZ) slope();
    else if(t<56)rect(0,0,1920,1080,ink);
    if(end>clipZ){
      if(t>=56)rect(0,0,1920,1080,ink*ss(59,56,t));
      for(int j=32;j>=1;j--)lining(start+bay*j,j);
    }
    route();
    afterimage();
    F shine=ss(61.7,64,t)*ss(65.3,64,t);
    if(shine>0){
      for(int i=0;i<14;i++){
        F angle=i*tau/14+spin;
        tri(sun,sun+polar(angle,2300),sun+polar(angle+.19f,2300),cream*(shine*.036f));
      }
      rect(0,0,1920,1080,cream*(.19f*shine));
    }
  }
};
