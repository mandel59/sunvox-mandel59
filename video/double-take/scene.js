import { makeAtlas } from "./atlas.js";
import { renderer } from "./graphics.js";

const ink=0x100e20, milk=0xfff9df, lime=0xd5ff26, pink=0xff5684;
const {sin,cos,PI,abs,max,min,pow,exp}=Math, T=2*PI;
const clamp=x=>max(0,min(1,x)), sm=x=>clamp(x)**2*(3-2*clamp(x));

// Choreography from the original 32-beat motion poster (DOUBLE TAKE, 15 s).
export function scene(canvas) {
  const { origin,done,sprite,oval,stroke,begin,end }=renderer(canvas,makeAtlas());
  function star(x,y,a,r,col,b=1,w=0) {
    origin(x,y,r,a/100,a*b/100);
    if (w) sprite("rim",ink);
    sprite("spark",col);
    done();
  }
  function title(b) {
    const pulse=exp(-6*(b%1)), spin=b>31 ? sin(PI*(b-31)) : 0;
    const scale=1+.016*pulse;
    origin(540,493-13*pulse,-.082+.024*sin(T*b/8)+.034*spin,scale,scale,-.13);
    sprite("title");
    done();
    origin(872,606,-.37+.055*cos(T*b/4),.88+.04*pulse);
    sprite("label");
    done();
    star(122,704,48,.19+b*T/16,milk,1.34,5);
    star(972,200,41,.25-b*T/16,lime,1.5,4);
  }
  function tail(x,y,dir,col,b) {
    const lift=42*sin(T*b/2), points=[];
    for (let j=0;j<=24;j++) {
      const t=j/24, v=1-t;
      const a=3*v*v*t, mid=3*v*t*t, end=t*t*t;
      points.push([x+dir*(142*a+161*mid+148*end),y+80*a+(-64+lift)*mid+(-110+lift)*end]);
    }
    stroke(points,ink,54);
    stroke(points,col,31);
  }
  function cat(b,idx){
    const dir=idx ? 1 : -1, col=idx ? milk : ink, accent=idx ? pink : lime;
    const phase=b+idx, beat=phase%1, step=sin(PI*phase);
    const foot=sin(PI*beat)**2;
    const jump=pow(sin(PI*clamp((beat-.06)/.8)),2);
    const lean=sin(PI*phase/2);
    const pop=exp(-9*beat)+exp(-9*(1-beat));
    const breakPose=b>30 ? sin(PI*(b-30)/2) : 0;
    const solo=idx ? sm((b-11)*3)*(1-sm((b-15)*3)) : sm((b-7)*3)*(1-sm((b-11)*3));
    const kick=foot*(.72+solo*.43);
    const hop=jump*(32+solo*46)+breakPose*66;
    const dx=dir*(222+16*lean+42*breakPose)+16*sin(PI*b);
    const scale=(1+.055*solo);
    origin(540+dx,1430,0,scale);
    oval(0,14,194-hop*.18,30-hop*.05,0x130b7f);
    const height=-315-hop+23*pop;
    const feet=[];
    for (const s of [-1,1]){
      const k=s*step>0 ? kick : 0;
      const xx=s*(74+(s===dir ? 74 : 20)*k)+16*lean, yy=-33-105*k-66*breakPose;
      feet.push([xx,yy,s,k]);
      stroke([[s*62,height+85],[xx-s*21-k*s*22,yy-55-43*k],[xx,yy]],ink,48);
      if(idx)stroke([[s*62,height+85],[xx-s*21-k*s*22,yy-55-43*k],[xx,yy]],milk,26);
    }
    for (const [x,y,side,k] of feet) {
      origin(x,y,side*-.32*k,side,1);
      sprite("boot"+idx);
      done();
    }
    tail(dir*104,height+67,dir,col,phase);
    for (const s of [-1,1]){
      const outer=s===dir;
      const up=outer ? jump+.32*solo : .35*jump;
      const px=s*((outer ? 211 : 161)+15*lean),py=height+(outer ? 83-140*up : 120+28*step);
      stroke([[s*104,height+65],[s*182,height+113],[px,py]],ink,44);
      if(idx)stroke([[s*104,height+65],[s*182,height+113],[px,py]],milk,24);
      origin(px,py,s*(-.25-.62*up),s,1);
      sprite("paw"+idx);
      done();
    }
    origin(0,height,-.105*step+.08*lean+dir*.34*breakPose,1+.045*pop-.03*jump,1-.095*pop+.05*jump);
    sprite("head"+idx);
    const glance=(b+.1)%8;
    const twice=sm(glance*7)-sm((glance-.48)*7)+sm((glance-.8)*7)-sm((glance-1.72)*5);
    const lookx=-dir*((.24+.68*Math.tanh(5*sin(PI*(b+.42)/2)))*(1-twice)+1.13*twice)+sin(PI*b)*.24;
    const looky=-.4+.51*cos(T*b/4);
    const blink=1-.96*exp(-1*(((b+.19*idx+.038)%4-3.43)/.090)**2);
    origin(lookx*17,looky*8,-.035*step);
    for(const s of [-1,1]){
      if (blink<.29) {
        origin(s*63,-25);
        sprite("blink",idx ? ink : milk);
        done();
      } else {
        origin(s*63,-25,-s*.025,1,blink);
        oval(0,0,60,85,0xfffefa,ink,10);
        const px=lookx*15,py=looky*11;
        oval(px,py,36,64,ink);
        oval(px-11,py-32,11,16,0xffffff,null,0,.3);
        oval(px+13,py-11,6.3,7.3,milk);
        done();
      }
      oval(s*122,56,28,15,pink,null,0,-s*.1);
      for(let k=0;k<3;k++)stroke([[s*122+(k-1)*11-2,51],[s*122+(k-1)*11-6,61]],ink,3);
    }
    const inv=idx ? ink : milk;
    if (b%4<.58 || b>30.5){
      oval(0,87,25,24+10*jump,inv);
      oval(0,87,16,17+10*jump,idx ? pink : ink);
    } else {
      sprite("smile",inv);
    }
    sprite("nose",inv);
    done();done();done();
  }
  return function draw(time, levels) {
    // Interpolate the original 450 poses at the display cadence, with no drift
    // when Web Audio skips a visual frame. Keep the last visible pose at end.
    const i=time>=15 ? 449 : time*30;
    const b=32*i/450;
    begin(b);
    for(let j=0;j<17;j++){
      const u=(.618*j+.5)%1,y=(j*197+170-2*i*1920/900+1920)%1920;
      const size=(13+(j*11)%26)*(.8+.26*sin(T*b/2+j));
      star(1080*u,y,size,j+b*PI/8,j%3===0 ? lime : milk,1.28);
    }
    title(b);
    const zoom=1+.017*cos(T*b)+.052*pow(sin(T*b/8),8);
    origin(540,1130,.014*sin(PI*b),zoom);
    origin(-540,-1130);
    cat(b,0);cat(b,1);done();done();
    const f=1+clamp(1-(b%2)*4)*.09;
    const tick=(b+.02)%8;
    const click=exp(-8*tick)+(tick>.75 ? exp(-8*(tick-.75)) : 0);
    star(540,834+15*sin(PI*b/2),37*f+click*41,.22*sin(PI*b/2)+click*.4,lime,1.2,5);
    if(click>.1)for(const s of [-1,1])star(540+s*74,820+s*38,13*click,0,milk,1.6);
    origin(540,1604,-.056);
    for(let i=-22;i<=22;i++){
      const n=(Math.round(b*450/32)-abs(i)+450)%450;
      const v=(levels[n]*.6+levels[(n+449)%450]*.4);
      const h=(10+127*v+10*sin(b*PI+i*.6))*clamp((23-abs(i))/8)+6;
      stroke([[i*17,-h],[i*17,h]],i<0 ? lime : pink,9);
    }
    done();
    end();
  };
}
