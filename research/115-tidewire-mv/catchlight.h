// The second encounter, seen on the curved surface of the whale's eye.
// Draw the same rolling stock in a circular field, with no intermediate bitmap.
void reflectedLine(P eye,F r,F u){
  flush();
  UseProgram(flat);
  GLint mask=GetUniformLocation(flat,"lens");
  Uniform4f(mask,eye.x,eye.y,.793f*r,0);
  auto at=[&](F x,F y){return eye+P{x,y}*r;};
  auto slab=[&](F x,F y,F w,F h,C c){P a=at(x,y);rect(a.x,a.y,w*r,h*r,c);};
  grad(eye.x-r,eye.y-.8f*r,2*r,1.04f*r,ink,iris);
  grad(eye.x-r,eye.y-.18f*r,2*r,.42f*r,rose*0,peach);
  grad(eye.x-r,eye.y+.24f*r,2*r,.6f*r,violet,ink);
  // Keep the skyline and stars behind the lit windows while the train passes.
  F crossing=ss(2,3,u)*ss(6.87f,6.22f,u);
  for(int i=0;i<63;i++){
    P p=at(rand1(62*i)*1.68f-.84f,-rand1(i*11)*.87f+.05f);
    dot(p,r*(.002f+.005f*rand1(i*14)),peach*(.77f-.52f*crossing));
    if(i%9==0)star(p,r*(.018f+.019f*pluck),gold*(1-.88f*crossing),.18,1.55);
  }
  for(int i=0;i<52;i++){
    F x=mod(.038f*i+.065f*u,1.976f)-.99f;
    F h=.05f+rand1(i*88)*.14f;
    slab(x,.25f-h,.047f,h,plum*(.69f+.26f*crossing));
    slab(x+.014f,.27f,.006f,h*.76f,rose*.53f);
    if(i%4==0)slab(x+.015f,.26f-h,.012f,.012f,gold*(1-.85f*crossing));
  }
  for(int i=0;i<99;i++){
    F x=rand1(i*66+7)*1.6f-.8f;
    F y=rand1(i*71)*.54f+.25f;
    slab(x,y,.02f+.154f*rand1(19*i),.002f+.006f*rand1(137*i),
         (i%4?rose:peach)*(.29f+.2f*sinf(i+u*5)));
  }
  for(int i=-4;i<5;i++){
    F x=i*.36f+u*.069f;
    slab(x,.21f,.032f,.7f,dark);
    slab(x,.21f,.005f,.7f,iris);
    for(int k:{-1,1})line(at(x+.016f,.307f),at(x+.016f+k*.094f,.209f),r*.017f,dark);
  }
  for(int j=-13;j<13;j++){
    slab(.07f*j,.188f,.071f,.038f,dark);
    slab(.07f*j,.189f,.071f,.005f,gold);
  }
  // Follow the crossing from the opposite bank. Reverse its screen direction
  // and bow the reflection slightly at the edge of the cornea.
  size_t stock=vertices.size();
  // The nose enters at 1:39. The last carriage clears the iris just after 1:42.
  F nose=(u-3.f)*1.83f-.808f;
  train(eye.x+r*nose,eye.y+r*.19f,r*.00103f,5);
  // Subdivide long panels before projection so their edges, wheels and
  // windows all follow the same curved rail, including at a coupling.
  auto split=[&](auto&& self,Vertex a,Vertex b,Vertex c)->void{
    for(int j=0;j<3;j++){
      if(abs(a.p.x-b.p.x)>.086f*r){
        Vertex m={(a.p+b.p)*.5f,mix(a.c,b.c,.5f),(a.uv+b.uv)*.5f};
        self(self,a,m,c);self(self,m,b,c);return;
      }
      Vertex tmp=a;a=b;b=c;c=tmp;
    }
    vertices.insert(vertices.end(),{a,b,c});
  };
  vector<Vertex> coaches(vertices.begin()+stock,vertices.end());
  vertices.resize(stock);
  for(size_t i=0;i<coaches.size();i+=3)split(split,coaches[i],coaches[i+1],coaches[i+2]);
  for(size_t i=0;i<vertices.size();i++){
    P& p=vertices[i].p;
    if(i>=stock)p.x=eye.x*2-p.x;
    F x=(p.x-eye.x)/r;
    p.y-=r*.100f*x*x;
  }
  flush();
  Uniform4f(mask,0,0,0,0);
}
void portrait(F u){
  // Arrive at the eye before the train, then keep a slow push into the reflection.
  F zoom=ss(.28f,3.24f,u),out=ss(6.45f,8,u);
  F r=16.8f*expf(3.077f*zoom)+36*ss(2.1f,6.2f,u)+out*45;
  P focus=mix(P{779-82*sinf(u*.9f),445+58*cosf(u*1.19f)},P{950,501},zoom);
  P glint={.251f+.094f*sinf(.75f*u),-.329f+.045f*cosf(1.7f*u)};
  P eye=mix(focus,P{1395,386}-glint*r,out);
  Voyager w{{0,0},r/9,-.056f+.034f*sinf(u),u*.98f+.7f};
  w.head=eye-w.skin(229,.525f);
  w.draw(true);
  auto at=[&](F x,F y){return eye+P{x,y}*r;};
  auto edge=[&](F a,F d){return eye+polar(a,d*r);};
  // Sweeping lower lid and fine engraved crescents in the skin.
  for(int j=0;j<6;j++){
    F f=j*.107f;
    curve(at(-2.78f-f,.19f+f),at(-2.03f,1.49f+f),at(-.28f,1.83f+f),at(.63f,1.34f+f),
          .004f*r,(j?iris:rose)*(1-.139f*j),(.123f-.019f*j)*r,94);
    curve(at(.62f,1.345f+f),at(1.46f,1.078f+f),at(1.93f,.52f+f),at(2.63f,.44f+f),
          (.123f-.019f*j)*r,(j?iris:rose)*(1-.139f*j),.003f*r,78);
    curve(at(-2.28f-.09f*j,.13f-f),at(-1.42f,-1.26f-f),at(-.68f,-1.32f-f),at(.18f,-1.26f-f),
          .005f*r,violet*(.84f-.108f*j),(.089f-.013f*j)*r,92);
    curve(at(.18f,-1.26f-f),at(1.13f,-1.19f-f),at(1.84f,-.51f-f),at(2.81f,-.87f-f),
          (.089f-.013f*j)*r,violet*(.84f-.108f*j),.002f*r,94);
  }
  for(int i=0;i<49;i++){
    F x=(1.29f+1.73f*rand1(i*73))*(i%2?1:-1);
    F y=.12f-.65f*rand1(i*17)+.44f*rand1(i*9);
    dot(at(x,y),(.002f+.023f*rand1(i*49))*r,(i%5?iris:peach)*.61f);
  }
  dot(eye,r*1.121f,ink);
  ring(eye,r*1.045f,r*.029f,rose);
  dot(eye,r,peach);
  dot(eye,r*.988f,iris);
  // Fourteen combs of gold lines repeat the cover's rays and the wheel hubs.
  for(int j=0;j<14;j++){
    F a=tau*j/14+spin;
    for(int i=0;i<16;i++){
      F b=a+tau*i/224;
      F len=.889f+.088f*rand1(17*j+i);
      line(edge(b,.766f),edge(b+.046f,len),(.017f+.04f*rand1(i*32+j))*r,
           (i%3?gold:plum)*(.89f-.031f*i),.003f*r);
    }
    dot(edge(a,.947f),.015f*r,gold);
    arc(eye,r*.975f,r*.975f,a+.032f,a+.322f,r*.009f,peach);
  }
  ring(eye,r*.837f,.025f*r,dark);
  ring(eye,r*.818f,.014f*r,gold);
  dot(eye,r*.811f,ink);
  reflectedLine(eye,r,u);
  arc(eye,.735f*r,.735f*r,3.39f,4.67f,.024f*r,pink*.52f);
  arc(eye,.699f*r,.697f*r,.62f,2.14f,.012f*r,peach*.7f);
  arc(eye,.676f*r,.671f*r,.72f,1.53f,.024f*r,rose*.61f);
  P gleam=eye+glint*r;
  // A small catchlight guides the approach. Let it bloom only after the train.
  F flare=1-ss(1.4f,2.9f,u)+ss(6.22f,7.14f,u);
  F rad=mix(mix(.024f,.115f,flare)*r,206+3*pluck,out);
  // Match the centre and diameter of the morning sun in the carriage window.
  for(int j=10;j>=1;j--)dot(gleam,rad*(1+j*.19f),gold*((.02f+.07f*flare+.085f*out)*(1-.09f*j)));
  for(int j=0;j<14;j++){
    F a=tau*j/14+spin;
    tri(gleam,gleam+polar(a,rad*12),gleam+polar(a+.211f,rad*12),gold*(.21f*out));
  }
  dot(gleam,rad,gold);
  star(gleam,rad*(1.94f+.38f*pluck),cream*(flare*(1-out)),.14f,1.35f);
  dot(gleam+P{.146f,-.157f}*r,.046f*r,cream*(flare*(1-out)));
  dot(gleam+P{-.175f,.113f}*r,.029f*r,peach*(flare*(1-out)));
  star(at(-.658f,-.342f),r*(.093f+.041f*pluck),cream*flare,.14,1.65);
  rect(0,0,1920,1080,peach*(.31f*out));
}
