// Double Take. Motion poster in 32 beats.
const path=require('node:path'), fs=require('node:fs');
const {createCanvas,GlobalFonts,Path2D}=require(path.resolve(path.dirname(process.execPath),'../node_modules/@napi-rs/canvas'));
const {spawn}=require('node:child_process'),{once}=require('node:events');
GlobalFonts.registerFromPath('C:/Windows/Fonts/ariblk.ttf','heavy');
GlobalFonts.registerFromPath('C:/Windows/Fonts/YuGothB.ttc','japan');
const wave=fs.readFileSync('var/double-take/release/Double-Take-15s.wav');
const zero=wave.indexOf('data')+8;
function rms(frame){
 let e=0;
 const start=(frame*1600+720000)%720000;
 for(let k=0;k<1600;k+=4){const v=wave.readIntLE(zero+(start+k)*6,3)/8388608;e+=v*v}
 return Math.sqrt(e/400);
}
const levels=Array.from({length:450},(_,n)=>rms(n));
const W=1080,H=1920, cv=createCanvas(W,H), c=cv.getContext('2d');
const ink='#100e20',milk='#fff9df',lime='#d5ff26',pink='#ff5684',blue='#3935f4',sky='#736cff';
const {sin,cos,PI,abs,max,min,pow,exp,sqrt}=Math,T=2*PI;
const clamp=x=>max(0,min(1,x)), sm=x=>clamp(x)**2*(3-2*clamp(x));
const origin=(x,y,r=0,s=1,sy=s)=>{c.save();c.translate(x,y);c.rotate(r);c.scale(s,sy)};
const done=()=>c.restore();
function paint(fill,line,w){
 if(fill){c.fillStyle=fill;c.fill()}
 if(line){c.strokeStyle=line;c.lineWidth=w;c.stroke()}
}
function oval(x,y,w,h,f,s,l=0,r=0){c.beginPath();c.ellipse(x,y,w,h,r,0,T);paint(f,s,l)}
function rect(x,y,w,h,f){c.fillStyle=f;c.fillRect(x,y,w,h)}
function pathShape(d,f,s,l){const p=new Path2D(d);if(f){c.fillStyle=f;c.fill(p)}if(s){c.strokeStyle=s;c.lineWidth=l;c.stroke(p)}}
function stroke(points,color,w){c.beginPath();c.moveTo(...points[0]);for (const p of points.slice(1)) c.lineTo(...p);paint(null,color,w)}
function star(x,y,a,r,col,b=1,w=0){
 origin(x,y,r,a/100,a*b/100);
 pathShape('M0 -100 Q9 -9 87 0 Q9 9 0 100 Q-9 9 -87 0 Q-9 -9 0 -100Z',col,w?ink:null,w*100/a);
 done();
}
function text(s,font,x,y,w,h,col,outline,sw=0){
 c.font=font;c.textAlign='left';c.textBaseline='alphabetic';
 const m=c.measureText(s);
 origin(x,y,0,w/m.width,h/(m.actualBoundingBoxAscent+m.actualBoundingBoxDescent));
 if(outline){c.lineWidth=sw;c.strokeStyle=outline;c.strokeText(s,0,m.actualBoundingBoxAscent)}
 c.fillStyle=col;c.fillText(s,0,m.actualBoundingBoxAscent);done();
}
const back=createCanvas(W,H); const bc=back.getContext('2d');
const grad=bc.createLinearGradient(0,0,0,1490);grad.addColorStop(0,'#2721de');grad.addColorStop(.64,'#5142ff');grad.addColorStop(1,'#7767ff');
bc.fillStyle=grad;bc.fillRect(0,0,W,H);
for(let j=0;j<100;j++)for(let i=0;i<64;i++){
 let x=(i+(j%2)*.5)*18,y=j*18;
 const a=clamp((abs(x-540)/540)**2+.25+.27*sin(y/120));
 bc.beginPath();bc.arc(x,y,4.6*a,0,T);bc.fillStyle='rgba(13,0,167,.43)';bc.fill();
}
function floor(b){
 const y0=1280;
 rect(0,y0,W,H-y0,'#201d99');
 const proj=(x,z)=>[540+x*(57+154*z),y0+65*z+480*z*z];
 const v=(b/4)%1;
 for(let j=0;j<10;j++) {
   const z=j/8,z1=(j+1)/8;
   for(let i=-12;i<13;i++){
     const x=i+sin(T*b/8)*.65;
     c.beginPath();c.moveTo(...proj(x,z));c.lineTo(...proj(x+1,z));c.lineTo(...proj(x+1,z1));c.lineTo(...proj(x,z1));c.closePath();
     const col=(i+j)%2 ? '#352bea' : '#231cbf';
     paint(col,col,1);
   }
 }
 rect(0,1276,W,6,'#8177ff');
}
function title(b){
 const pulse=exp(-6*(b%1)),spin=(b>31 ? sin(PI*(b-31)) : 0);
 origin(540,493-13*pulse,-.082+.024*sin(T*b/8)+.034*spin,1+.016*pulse);
 c.transform(1,0,-.13,1,0,0);
 function word(s,x,y,w,h,accent){
  const font='180px heavy';
  for(const [i,color] of [[19,ink],[0,ink]])text(s,font,x+i*.4,y+i,w,h,color,ink,15);
  text(s,font,x,y,w,h,accent);
 }
 word('DOUBLE',-467,-242,934,197,milk);
 word('TAKE',-458,-26,660,224,lime);
 done();
 origin(872,606,-.37+.055*cos(T*b/4),.88+.04*pulse);
 oval(6,10,170,80,ink,ink,10);
 oval(0,0,170,80,pink,ink,10);
 text('二度見','bold 100px japan',-129,-41,258,82,ink);
 done();
 star(122,704,48,.19+b*T/16,milk,1.34,5);
 if(process.argv[2]!=='cover')star(972,200,41,.25-b*T/16,lime,1.5,4);
}
function boot(x,y,dir,kick,col){
 origin(x,y,dir*-.32*kick,dir,1);
 pathShape('M-45 -38 Q-17 -60 22 -44 L36 -32 Q83 -38 92 -4 Q101 28 85 39 Q61 53 -43 42 Q-62 24 -45 -38Z',col,ink,11);
 pathShape('M-51 14 Q16 25 92 9 Q101 28 85 39 Q61 53 -43 42 Q-56 38 -51 14Z',milk,ink,8);
 for (let u=0;u<2;u++)stroke([[14+u*16,-38+4*u],[4+16*u,-19+4*u]],ink,8);
 oval(65,-13,14,6,milk,null,0,.42);done();
}
function tail(x,y,dir,col,b){
 const lift=42*sin(T*b/2);
 c.beginPath();c.moveTo(x,y);c.bezierCurveTo(x+dir*142,y+80,x+dir*161,y-64+lift,x+dir*148,y-110+lift);
 paint(null,ink,54);paint(null,col,31);
}
function paw(x,y,dir,col,tip,r){
 origin(x,y,r,dir,1);
 pathShape('M-31 14 C-50 4 -38 -18 -24 -20 Q-32 -49 -6 -40 Q9 -62 26 -40 Q47 -41 47 -16 C69 3 44 35 16 37 Q-10 44 -31 14Z',tip,ink,10);
 stroke([[-19,-16],[-11,-8]],ink,6);
 stroke([[4,-33],[8,-23]],ink,6);
 done();
}
function cat(b,idx){
 const dir=idx ? 1 : -1, col=idx ? milk : ink, accent=idx ? pink : lime;
 const phase=b+idx, beat=phase%1, step=sin(PI*phase);
 const foot=sin(PI*beat)**2;
 const jump=pow(sin(PI*clamp((beat-.06)/.8)),2);
 const lean=sin(PI*phase/2);
 const pop=exp(-9*beat)+exp(-9*(1-beat));
 const look=(sin(PI*b/2)>0 ? 1 : -1);
 const inside=.5+.5*sin(T*b/4);
 const breakPose=b>30 ? sin(PI*(b-30)/2) : 0;
 const solo=idx ? sm((b-11)*3)*(1-sm((b-15)*3)) : sm((b-7)*3)*(1-sm((b-11)*3));
 const kick=foot*(.72+solo*.43);
 const hop=jump*(32+solo*46)+breakPose*66;
 const dx=dir*(222+16*lean+42*breakPose)+16*sin(PI*b);
 const scale=(1+.055*solo);
 origin(540+dx,1430,0,scale);
 oval(0,14,194-hop*.18,30-hop*.05,'#130b7f');
 const height=-315-hop+23*pop;
 const feet=[];
 for (const s of [-1,1]){
   const k=s*step>0 ? kick : 0;
   const xx=s*(74+(s===dir ? 74 : 20)*k)+16*lean, yy=-33-105*k-66*breakPose;
   feet.push([xx,yy,s,k]);
   stroke([[s*62,height+85],[xx-s*21-k*s*22,yy-55-43*k],[xx,yy]],ink,48);
   if(idx)stroke([[s*62,height+85],[xx-s*21-k*s*22,yy-55-43*k],[xx,yy]],milk,26);
 }
 for (const p of feet)boot(...p,accent);
 tail(dir*104,height+67,dir,col,phase);
 for (const s of [-1,1]){
   const outer=s===dir;
   const up=outer ? jump+.32*solo : .35*jump;
   const px=s*((outer ? 211 : 161)+15*lean),py=height+(outer ? 83-140*up : 120+28*step);
   stroke([[s*104,height+65],[s*182,height+113],[px,py]],ink,44);
   if(idx)stroke([[s*104,height+65],[s*182,height+113],[px,py]],milk,24);
   paw(px,py,s,col,accent,s*(-.25-.62*up));
 }
 origin(0,height,-.105*step+.08*lean+dir*.34*breakPose,1+.045*pop-.03*jump,1-.095*pop+.05*jump);
 // Silhouette with a pair of sharp ear tips and soft round cheeks.
 pathShape('M-158 -76 Q-174 -144 -149 -215 Q-142 -231 -125 -219 L-44 -162 Q0 -170 44 -162 L125 -219 Q142 -231 149 -215 Q174 -144 158 -76 C232 56 159 164 0 164 C-159 164 -232 56 -158 -76Z',col,ink,13);
 for(const s of [-1,1]){
   origin(0,0,0,s,1);
   pathShape('M86 -145 L130 -183 Q139 -160 134 -117Z',accent);
   done();
 }
 const glance=(b+.1)%8;
 const twice=sm(glance*7)-sm((glance-.48)*7)+sm((glance-.8)*7)-sm((glance-1.72)*5);
 const lookx=-dir*((.24+.68*Math.tanh(5*sin(PI*(b+.42)/2)))*(1-twice)+1.13*twice)+sin(PI*b)*.24;
 const looky=-.4+.51*cos(T*b/4);
 const blink=1-.96*exp(-1*(((b+.19*idx+.038)%4-3.43)/.090)**2);
 origin(lookx*17,looky*8,-.035*step);
 for(const s of [-1,1]){
   if (blink<.29) {
     origin(s*63,-25);
     pathShape('M-39 -6 Q0 28 39 -6',null,idx ? ink : milk,12);
     done();
   } else {
   origin(s*63,-25,-s*.025,1,blink);
   oval(0,0,60,85,'#fffefa',ink,10);
   const px=lookx*15,py=looky*11;
   oval(px,py,36,64,ink);
   oval(px-11,py-32,11,16,'#ffffff',null,0,.3);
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
   pathShape('M-43 73 Q-18 106 0 74 Q18 106 43 73',null,inv,10);
 }
 pathShape('M-12 53 Q0 47 12 53 L0 65Z',inv,inv,4);
 done();done();done();
}
function frame(i){
 const b=32*i/450;
 c.lineJoin='round';c.lineCap='round';c.drawImage(back,0,0);
 floor(b);
 for(let j=0;j<17;j++){
   const u=(.618*j+.5)%1,y=(j*197+170-2*i*1920/900+1920)%1920;
   const size=(13+(j*11)%26)*(.8+.26*sin(T*b/2+j));
   star(1080*u,y,size,j+b*PI/8,j%3===0 ? lime : milk,1.28);
 }
 title(b);
 const zoom=1+.017*cos(T*b)+.052*pow(sin(T*b/8),8);
 origin(540,1130,.014*sin(PI*b),zoom);
 c.translate(-540,-1130);
 cat(b,0);cat(b,1);done();
 const f=1+clamp(1-(b%2)*4)*.09;
 const tick=(b+.02)%8;
 const click=exp(-8*tick)+(tick>.75 ? exp(-8*(tick-.75)) : 0);
 star(540,834+15*sin(PI*b/2),37*f+click*41,.22*sin(PI*b/2)+click*.4,lime,1.2,5);
 if(click>.1)for(const s of [-1,1])star(540+s*74,820+s*38,13*click,0,milk,1.6);
 origin(540,1604,-.056);
 for(let i=-22;i<=22;i++){
   const n=(Math.round(b*450/32)-abs(i)+450)%450;
   const v=(levels[n]*.6+levels[(n+449)%450]*.4);
   let h=(10+127*v+10*sin(b*PI+i*.6))*clamp((23-abs(i))/8)+6;
   stroke([[i*17,-h],[i*17,h]],i<0 ? lime : pink,9);
 }
 done();
}
const dir='var/double-take/';
if(process.argv[2]==='cover'){
 const square=createCanvas(1800,1800);
 const g=square.getContext('2d');
 const b=2.47;
 c.lineJoin='round';c.lineCap='round';c.drawImage(back,0,-340);
 origin(0,-408);floor(b);done();
 for(const [x,y,s,f] of [[63,258,27,lime],[1017,468,39,milk],[123,965,31,lime],[875,1003,23,pink],[523,979,27,milk],[73,40,21,pink],[1005,80,26,lime],[110,477,25,milk],[554,495,30,lime]]){
   star(x,y,s,.2,f,1.35);
 }
 origin(540,252,-.012,.912,.751);c.translate(-540,-493);title(b);done();
 origin(540,1008,0,.884);c.translate(-540,-1430);cat(b,0);cat(b,1);done();
 g.drawImage(cv,0,0,1080,1080,0,0,1800,1800);
 fs.writeFileSync(dir+'release/Double-Take-cover.jpg',square.toBuffer('image/jpeg',96));
 fs.writeFileSync(dir+'square.png',cv.getContext('2d') && (()=>{const p=createCanvas(540,540);p.getContext('2d').drawImage(square,0,0,540,540);return p.toBuffer('image/png')})());
} else if(process.argv[2]!=='film'){
 for(const n of [0,34,132,191,439]){frame(n);fs.writeFileSync(dir+'shot'+n+'.png',cv.toBuffer('image/png'));}
} else {
 (async()=>{
 const ff=spawn('ffmpeg',['-y','-nostdin','-hide_banner','-loglevel','error','-f','rawvideo','-pixel_format','rgba','-s','1080x1920','-r','30','-i','pipe:0','-i',dir+'release/Double-Take-15s.wav','-c:v','libx264','-preset','fast','-crf','16','-pix_fmt','yuv420p','-vf','scale=out_color_matrix=bt709','-colorspace','bt709','-color_primaries','bt709','-color_trc','bt709','-c:a','aac','-b:a','256k','-movflags','+faststart',dir+'release/Double-Take-15s.mp4'],{stdio:['pipe','inherit','inherit'],windowsHide:true});
 for(let n=0;n<450;n++){frame(n);if(!ff.stdin.write(Buffer.from(cv.data())))await once(ff.stdin,'drain')}
 ff.stdin.end(); const [code]=await once(ff,'close');process.exitCode=code;
 })();
}
