import {screen,label,presets,ranges,sizes,measurements} from "./geometry.mjs";
export function clock(t){return Math.floor(t/60)+":"+String(Math.floor(t)%60).padStart(2,"0");}
const mint="#92efd3", text="#f6f7fb", dim="#acb6c9";
function path(g,points,color,width=2) {
  g.beginPath();
  for(const p of points)g.lineTo(...p);
  g.lineJoin=g.lineCap="round";
  g.strokeStyle=color;g.lineWidth=width;g.stroke();
}
function point(g,x,y,r,color){
  g.fillStyle=color;g.beginPath();g.arc(x,y,r,0,2*Math.PI);g.fill();
}
function type(g,str,x,y,size,color=text,align="center") {
  g.fillStyle=color;g.font="600 "+size+"px system-ui,sans-serif";
  g.textAlign=align;g.textBaseline="middle";g.fillText(str,x,y);
}

// The side view rotates with the selected azimuth. The compass shows the view from above.
export function diagram(canvas,s,portrait) {
  const g=canvas.getContext("2d"), p=screen({...s,yaw:0},portrait);
  const a=s.pitch*Math.PI/180, r=s.roll*Math.PI/180;
  const half=(Math.abs(Math.cos(r))*p.height+Math.abs(Math.sin(r))*p.width)/2;
  const x=-p.center[2],y=p.center[1],dx=-Math.sin(a)*half,dy=Math.cos(a)*half;
  g.clearRect(0,0,760,300);
  for(let i=15;i<760;i+=28)for(let j=15;j<300;j+=28)point(g,i,j,1.45,"#29323e");
  const points=[[0,0],[x-dx,y-dy],[x+dx,y+dy]];
  const minX=Math.min(-.6,x-Math.abs(dx)),maxX=Math.max(.6,x+Math.abs(dx));
  const minY=Math.min(-1,y-Math.abs(dy)),maxY=Math.max(.5,y+Math.abs(dy));
  const scale=Math.min(65,412/(maxX-minX),205/(maxY-minY));
  const ox=258-(maxX+minX)/2*scale,oy=163+(maxY+minY)/2*scale;
  const [eye,lo,hi]=points.map(([x,y])=>[ox+x*scale,oy-y*scale]);
  const mid=[ox+x*scale,oy-y*scale];
  const fill=g.createLinearGradient(...eye,...mid);
  fill.addColorStop(0,"#92efd306");fill.addColorStop(1,"#92efd337");
  path(g,[eye,lo,hi,eye],"#92efd355");g.fillStyle=fill;g.fill();
  g.setLineDash([7,7]);path(g,[eye,mid],"#b0e5d097");g.setLineDash([]);
  path(g,[lo,hi],mint,8);point(g,...mid,7,"#f8fffc");
  g.save();g.translate(ox,oy);g.rotate(-a);
  path(g,[[-16,48],[-16,24],[-12,12]],"#728499",10);
  point(g,-9,0,12,"#aab7ce");
  path(g,[[-8,0],[3,0]],"#e2eaf7",9);point(g,3,0,3,mint);g.restore();
  path(g,[[508,28],[508,272]],"#303845");
  type(g,"側面",30,32,23,dim,"left");
  type(g,label(s,"distance"),474,32,23,mint,"right");
  const b=s.yaw*Math.PI/180;
  g.save();g.translate(634,149);
  g.beginPath();g.arc(0,0,78,0,2*Math.PI);g.strokeStyle="#455267";g.lineWidth=2;g.stroke();
  for(let i=0;i<24;i++){
    g.rotate(Math.PI/12);path(g,[[0,-78],[0,-72]],"#55647a");
  }
  g.rotate(b);
  path(g,[[0,0],[-34,-58],[34,-58],[0,0]],"#82eaca66");g.fillStyle="#92efd317";g.fill();
  path(g,[[-34,-58],[34,-58]],mint,5);
  point(g,0,0,8,text);g.restore();
  type(g,"正面",634,37,21,dim);
  type(g,"左右  "+label(s,"yaw"),634,263,22,mint);
}

export class Panel {
  constructor(){
    this.canvas=document.createElement("canvas");
    this.canvas.width=1200;
    this.canvas.height=800;
    this.pointers=[];
    this.buttons=[];
    this.version=0;
    this.position=null;
  }
  target(point){
    if(!point)return;
    const x=point.x*1200,y=point.y*800;
    return this.buttons.find(b=>x>=b.x && x<b.x+b.w && y>=b.y && y<b.y+b.h);
  }
  seekFraction(point,bar){
    return Math.max(0,Math.min(1,(point.x*this.canvas.width-bar.x)/bar.w));
  }
  action(point){
    const b=this.target(point);
    if(!b)return "hide";
    if(b.key==="seek")return "seek:"+this.seekFraction(point,b);
    return b.key;
  }
  paintGuide(outline,distance){
    // The movie can exceed the headset's field of view. Draw the instructions
    // at a constant angular size on the same plane, independently of its border.
    this.position={...outline,outline,width:distance*1.2,height:distance*.8};
    const signature="placement";
    if(this.last===signature)return;
    this.last=signature;
    this.version++;
    this.buttons=[];
    this.pointers=[];
    const g=this.canvas.getContext("2d");
    g.save();
    g.clearRect(0,0,this.canvas.width,this.canvas.height);
    g.translate(this.canvas.width/2,this.canvas.height/2);
    point(g,0,0,22,"#0c1522cb");
    point(g,0,0,10,mint);
    g.fillStyle="#101620f2";
    g.beginPath();
    g.roundRect(-318,52,636,138,28);
    g.fill();
    type(g,"視線に合わせる",0,95,35,mint);
    type(g,"トリガーで決定　・　グリップで取消",0,148,31);
    g.restore();
  }
  paint(player,s,error){
    const time=player.displayTime, film=player.film;
    const over=this.pointers.map(p=>this.target(p)?.key);
    const signature=JSON.stringify([over,Math.floor(time*(player.scrub?60:2)),film.slug,film.view.id,s,player.repeat,player.volume,player.wanted,!!player.source,error]);
    if(this.last===signature)return;
    this.last=signature;
    this.version++;
    this.buttons=[];
    const g=this.canvas.getContext("2d");
    g.clearRect(0,0,1200,800);
    const rect=(x,y,w,h,color,r=18)=>{
      g.beginPath();g.roundRect(x,y,w,h,r);g.fillStyle=color;g.fill();
    };
    const btn=(x,y,w,h,key,name,on=false)=>{
      this.buttons.push({x,y,w,h,key});
      rect(x,y,w,h,over.includes(key)?"#ffffff":on?mint:"#303947");
      type(g,name,x+w/2,y+h/2,30,on||over.includes(key)?"#10231e":text);
    };
    rect(1,1,1198,798,"#101620f5",36);
    type(g,film.title,44,61,41,text,"left");
    type(g,clock(time)+" / "+clock(film.duration),265,63,30,dim,"left");
    const {dimensions,angle}=measurements(s,film.portrait);
    type(g,dimensions,597,43,26,text);
    type(g,angle,597,78,24,mint);
    btn(754,24,194,70,"exit","VR を終了");
    btn(964,24,194,70,"hide","閉じる");
    this.buttons.push({x:45,y:99,w:1110,h:59,key:"seek"});
    rect(45,125,1110,9,"#495666");
    rect(45,125,1110*time/film.duration,9,mint);
    point(g,45+1110*time/film.duration,129,14,mint);
    const play=player.wanted?(player.source?"一時停止":"準備中…"):"再生";
    btn(40,164,128,78,"back","−5 秒");
    btn(179,164,196,78,"play",play,true);
    btn(386,164,128,78,"next","+5 秒");
    btn(525,164,209,78,"movie","作品切替");
    btn(745,164,198,78,"loop","リピート",player.repeat);
    btn(954,164,206,78,"mute",player.volume?"ミュート":"消音を解除",!player.volume);
    for(const [i,[key,[name,angle]]] of Object.entries(presets).entries()){
      btn(40+i*282,268,272,76,key,name,s.pitch===angle && !s.yaw && !s.roll && !s.height);
    }
    if(film.immersive)btn(886,268,274,76,"resetPosition","立ち位置リセット");
    else btn(886,268,274,76,"aim","視線に合わせる");
    for(const [i,key] of ["height","distance","pitch","yaw","roll","scale"].entries()){
      const x=40+(i%2)*572,y=372+Math.floor(i/2)*99;
      const title=key==="height" && s.pitch===90?"前後位置":ranges[key][0];
      type(g,title,x,y+39,29,dim,"left");
      btn(x+139,y,100,80,key+":-1","−");
      type(g,label(s,key),x+338,y+39,31,text);
      btn(x+435,y,104,80,key+":1","+");
    }
    btn(40,688,273,78,"reset","初期位置");
    if(error)type(g,error,350,727,28,mint,"left");
    else for(const [i,[key,{name,scale,distance}]] of Object.entries(sizes).entries()){
      btn(326+i*282,688,270,78,key,name,s.scale===scale && s.distance===distance);
    }
  }
}
