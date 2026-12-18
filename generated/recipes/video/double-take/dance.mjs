// 3D staging of the supplied DOUBLE TAKE poster. Beat, gaze and solo cues
// follow generated/recipes/video/double-take/scene.js. All parts share one pose.
const {PI,sin,cos,exp,abs}=Math,turn=2*PI;
const ink=0x151327,milk=0xfff6dc,lime=0xd0fc20,pink=0xff487b,white=0xfffefa;
const clamp=x=>Math.min(1,Math.max(0,x)),sm=x=>clamp(x)**2*(3-2*clamp(x));
function at(parent,x,y,z,rx=0,ry=0,rz=0){
  const m=parent.translate(x,y,z);
  if(rx||ry||rz)m.rotateSelf(rx,ry,rz);
  return m;
}
export function dance(parts,letters,b,levels){
  const world=new DOMMatrix();
  const {plane,ball,block,head,cone,spark,joint,tube}=parts;
  const oval=(m,x,y,z,w,h,d,color,finish=0)=>ball.add(at(m,x,y,z).scaleSelf(w,h,d),color,finish);
  const box=(m,x,y,z,w,h,d,color)=>block.add(at(m,x,y,z).scaleSelf(w,h,d),color);
  function rod(m,points,r,color){
    let last;
    for(const p of points){
      const [x,y,z]=p;
      joint.add(at(m,x,y,z).scaleSelf(r,r,r),color);
      if(last){
        const dx=x-last[0],dy=y-last[1],dz=z-last[2],len=Math.hypot(dx,dy,dz);
        if(len>.001){
          const segment=at(m,x-dx/2,y-dy/2,z-dz/2);
          if(Math.abs(dx)+Math.abs(dz)>.0001)segment.rotateAxisAngleSelf(dz,0,-dx,Math.acos(dy/len)*180/PI);
          tube.add(segment.scaleSelf(r,len/2,r),color);
        }
      }
      last=p;
    }
  }
  function star(x,y,z,r,spin,color){
    spark.add(at(world,x,y,z,0,18*sin(spin*PI/180),spin).scaleSelf(r,r*1.25,r*.35),color);
  }
  function type(key,m,scale){
    const box=letters.get(key);
    const c=at(m,(box.x+box.w/2)*scale,-(box.y+box.h/2)*scale,0);
    for(let i=5;i>=0;i--){
      plane.add(at(c,0,-2*i,-i*5).scaleSelf(box.w*scale/2,box.h*scale/2,1),i?0x49275d:0xffffff,5,box);
    }
  }
  const pulse=exp(-6*(b%1)),spin=b>31?sin(PI*(b-31)):0;
  plane.add(at(world,0,0,-1900).scaleSelf(4600,3600,1),0,3);
  plane.add(at(world,0,-482,580,-90).scaleSelf(5200,2050,1),0,4);
  for(let j=0;j<22;j++){
    const depth=-1250+(j%5)*180;
    const x=((.618*j+.5)%1-.5)*1330;
    const y=(j*197+65+1850*b/32)%1850-395;
    const size=(13+(j*11)%26)*(.86+.21*sin(PI*b+j));
    star(x,y,depth,size,j*39+b*22.5,j%3===0?lime:milk);
  }
  type("title",at(world,-12,494+12*pulse,-226,2,sin(b*PI/4)*7,5-1.4*sin(turn*b/8)-2*spin),1.01+.016*pulse);
  type("label",at(world,307,339,52,1,-8,21-3*cos(b*PI/2)),.86+.04*pulse);
  star(-434,273,-82,50,-16-b*22.5,milk);
  star(406,742,-90,45,14+b*22.5,lime);

  function cat(idx){
    const dir=idx?1:-1,col=idx?milk:ink,accent=idx?pink:lime,inv=idx?ink:milk;
    const phase=b+idx,beat=phase%1,step=sin(PI*phase),foot=sin(PI*beat)**2;
    const jump=sin(PI*clamp((beat-.06)/.8))**2,lean=sin(PI*phase/2);
    const pop=exp(-9*beat)+exp(-9*(1-beat)),finish=b>30?sin(PI*(b-30)/2):0;
    const solo=idx?sm((b-11)*3)*(1-sm((b-15)*3)):sm((b-7)*3)*(1-sm((b-11)*3));
    const kick=foot*(.72+solo*.43),hop=jump*(32+solo*46)+finish*66;
    const x=dir*(220+14*lean+36*finish)+15*sin(PI*b);
    const center=at(world,x,-482,solo*65+12*lean);
    const h=334+hop-21*pop;
    const glance=(b+.1)%8;
    const twice=sm(glance*7)-sm((glance-.48)*7)+sm((glance-.8)*7)-sm((glance-1.72)*5);
    const look=-dir*((.24+.68*Math.tanh(5*sin(PI*(b+.42)/2)))*(1-twice)+1.13*twice)+sin(PI*b)*.24;
    const gaze=-.4+.51*cos(turn*b/4);
    const eyelid=((b+.19*idx+.038)%4-3.43)/.090;
    const blink=1-.96*exp(-eyelid*eyelid);
    const tail=[];
    for(let j=0;j<=16;j++){
      const t=j/16,u=1-t;
      tail.push([dir*(103+142*3*u*u*t+161*3*u*t*t+148*t**3),
        h-67-80*3*u*u*t+(64-42*sin(PI*phase))*3*u*t*t+(110-42*sin(PI*phase))*t**3,
        -86-65*sin(t*PI)+50*t*cos(PI*phase)]);
    }
    rod(center,tail,20,col);
    for(const side of [-1,1]){
      const outer=side===dir,k=side*step>0?kick:0;
      const fx=side*(74+(outer?70:20)*k)+14*lean,fy=45+96*k+60*finish,fz=32+106*k;
      rod(center,[[side*61,h-92,-10],[fx-side*22,fy+74+29*k,fz*.58],[fx,fy,fz]],20,col);
      const shoe=at(center,fx,fy,fz,-8*k,side*19,side*17*k);
      box(shoe,side*11,-28,9,73,17,58,milk);
      box(shoe,side*11,-13,9,73,6,58,ink);
      box(shoe,side*11,7,9,71,33,56,accent);
      for(const a of [-1,1])rod(shoe,[[a*10,41,21],[a*10+3*side,36,49],[a*10+6*side,23,64],[a*10+8*side,12,66]],4,ink);
      oval(shoe,side*42,22,60,11,5,3,white,2);
      const up=outer?jump+.32*solo:.35*jump;
      const px=side*((outer?209:156)+12*lean),py=h-(outer?83-140*up:120+28*step);
      const pz=outer?52+64*up:98+20*step;
      rod(center,[[side*101,h-64,-12],[side*173,h-119,14],[px,py,pz]],18,col);
      const paw=at(center,px,py,pz,8,side*11,side*(14+34*up));
      oval(paw,0,0,0,43,36,36,accent);
      for(const a of [-1,0,1])oval(paw,a*19,17-abs(a)*6,9,18,24,25,accent);
      oval(paw,-side*32,-7,15,18,21,19,accent);
    }
    const face=at(center,0,h,0,2+4*gaze,look*10,6*step-4.6*lean-dir*19*finish);
    face.scaleSelf(1+.045*pop-.025*jump,1-.09*pop+.05*jump,1);
    head.add(face.scale(179,151,132),col);
    for(const side of [-1,1]){
      const ear=at(face,side*108,132,-6,-5,side*8,-side*19);
      cone.add(ear.scale(71,102,50),col);
      cone.add(at(ear,0,5,30).scaleSelf(46,58,25),accent);
      const eye=at(face,side*62+look*5,22-gaze*4,119,0,side*11,side*2);
      if(blink<.29){
        rod(eye,[[-38,2,9],[-16,-8,12],[0,-10,14],[16,-8,12],[38,2,9]],7,inv);
      }else{
        eye.scaleSelf(1,blink,1);
        oval(eye,0,0,-4,61,83,27,ink);
        oval(eye,0,0,1,55,76,27,white);
        const pupil=at(eye,look*14,-gaze*11,22);
        oval(pupil,0,0,0,34,58,15,0x100c25,1);
        oval(pupil,-10,27,14,10,14,4,white,2);
        oval(pupil,12,8,16,5.5,6,2,milk,2);
      }
      const cheek=at(face,side*112,-52,95,-8,side*33,side*7);
      oval(cheek,0,0,0,28,14,8,pink);
      for(const line of [-10,0,10])rod(cheek,[[line-2,-5,8],[line+2,5,8]],1.8,ink);
    }
    const muzzle=at(face,0,-54,125,-15);
    if(b%4<.58||b>30.5){
      oval(muzzle,0,-25,0,23,22+10*jump,6,inv);
      oval(muzzle,0,-25,5,15,15+10*jump,4,idx?pink:ink);
    }else for(const side of [-1,1]){
      const curve=[];
      for(let j=0;j<=6;j++)curve.push([side*j*6.6,-14-13*sin(PI*j/6),3-j*.55]);
      rod(muzzle,curve,5,inv);
    }
    cone.add(at(muzzle,0,0,6,0,0,180).scaleSelf(15,10,9),inv);
    return [x,hop];
  }
  const positions=[...cat(0),...cat(1)];
  const tick=(b+.02)%8,click=exp(-8*tick)+(tick>.75?exp(-8*(tick-.75)):0);
  star(0,121-15*sin(PI*b/2),167+145*click,37+41*click,-12*sin(PI*b/2)-20*click,lime);
  if(click>.1)for(const side of [-1,1])star(side*72,121-side*36,142,13*click,0,milk);
  const meter=at(world,0,-403,1240,0,0,3.2);
  for(let i=-22;i<=22;i++){
    const k=(Math.round(b*450/32)-abs(i)+450)%450;
    const v=levels[k]*.6+levels[(k+449)%450]*.4;
    const h=(8+80*v+8*sin(b*PI+i*.6))*clamp((23-abs(i))/8)+4;
    box(meter,i*11.6,0,54*cos(i*.145),3.3,Math.min(64,h),6,i<0?lime:pink);
  }
  return positions;
}
