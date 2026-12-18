import {interiorTag,railTag,smooth,whaleAspect,whaleSection} from "./tide-model.mjs";
import {titleCells,titleArt} from "./title.mjs";
import {batch,mesh} from "./mesh.mjs";

const {cos,sin,PI,hypot}=Math;

// One mipmapped atlas for lettering on the station, portal and carriage glass.
export function lettering(gl){
  const sheet=document.createElement("canvas");
  sheet.width=2048;sheet.height=1024;
  const g=sheet.getContext("2d");
  g.fillStyle="white";
  function cell(id,x,y,size){
    g.save();
    g.translate(x,y);
    g.scale(size/256,size/256);
    g.transform(.21,0,0,-.21,-105,80);
    g.fill(new Path2D(titleCells[id]));
    g.restore();
  }
  for(const id of Object.keys(titleCells))cell(id,(id%8)*256+128,(id>>3)*256+128,256);

  // The bottom half covers 896 x 224 design units. Keep the English name,
  // speed lines, fine rules, stars and subtitle on one surface for both eyes.
  g.setTransform(2048/896,0,0,2048/896,1024,672);
  g.save();
  g.scale(1/32,1/32);
  g.fill(new Path2D(titleArt.path),"evenodd");
  g.restore();
  for(const {id,x,y,size} of titleArt.glyphs)cell(id,x,y,size);
  const tex=gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D,tex);
  gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,sheet);
  // Match the flat renderer's filtering on fine lettering as the viewer moves.
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);
  gl.generateMipmap(gl.TEXTURE_2D);
  return tex;
}

// Sharp edges use separate normals, including the caps of the wheel drums.
function prism(gl,sides,capacity){
  const vertices=[],indices=[];
  const emit=(p,n)=>{vertices.push(...p,...n);return vertices.length/6-1;};
  const a=PI/sides,r=sides===4?Math.SQRT2:1;
  for(let i=0;i<sides;i++){
    const angle=i*2*a,n=[sin(angle),0,cos(angle)];
    const point=(step,y)=>[r*sin(angle+step*a),y,r*cos(angle+step*a)];
    const k=emit(point(-1,-1),n);
    emit(point(1,-1),n);emit(point(1,1),n);emit(point(-1,1),n);
    indices.push(k,k+1,k+2,k,k+2,k+3);
    for(const s of [-1,1]){
      const cap=[0,s,0];
      indices.push(emit(cap,cap),emit(point(s,s),cap),emit(point(-s,s),cap));
    }
  }
  return batch(gl,vertices,indices,capacity);
}

// Rounded rolling stock and inset glazing, with separate bevels on all
// twelve edges. Faces stay flat so the reflections do not bulge.
function enamel(gl,radii,capacity){
  const vertices=[],indices=[];
  const grid=[-1,-.667,-.333,0,0,.333,.667,1];
  for(let axis=0;axis<3;axis++)for(const side of [-1,1]){
    for(let j=0;j<8;j++)for(let i=0;i<8;i++){
      const n=[0,0,0],corner=[0,0,0];
      const u=(axis+1)%3,v=(axis+2)%3;
      corner[axis]=side;corner[u]=i<4?-1:1;corner[v]=j<4?-1:1;
      n[axis]=side;n[u]=grid[i];n[v]=grid[j];
      const len=hypot(...n);
      const k=vertices.length/6;
      for(let d=0;d<3;d++)vertices.push(corner[d]*(1-radii[d])+n[d]*radii[d]/len);
      for(let d=0;d<3;d++)vertices.push(n[d]/radii[d]);
      if(i<7&&j<7)indices.push(k,k+1,k+8,k+1,k+9,k+8);
    }
  }
  return batch(gl,vertices,indices,capacity);
}

// Sweep a closed, bevelled section along a path. Separate face normals
// keep the recess and the lip legible when seen along the length of the car.
function sweep(gl,profiles,capacity){
  const vertices=[],indices=[];
  for(let i=1;i<profiles.length;i++){
    const a=profiles[i-1],b=profiles[i];
    for(let j=0;j<a.length;j++){
      const n=(j+1)%a.length;
      const p=a[j],q=b[j],r=b[n],s=a[n];
      const [x,y,z]=q.map((v,k)=>v-s[k]),[u,v,w]=r.map((h,k)=>h-p[k]);
      const normal=[y*w-z*v,z*u-x*w,x*v-y*u];
      const length=hypot(...normal);
      if(length<1e-10)continue;
      const start=vertices.length/6;
      for(const point of [p,q,r,s])vertices.push(...point,...normal.map(h=>h/length));
      indices.push(start,start+1,start+2,start,start+2,start+3);
    }
  }
  return batch(gl,vertices,indices,capacity);
}
function sash(gl){
  const profiles=[];
  for(let corner=0;corner<4;corner++)for(let k=0;k<=10;k++){
    const a=(corner+k/10)*PI/2;
    profiles.push([
      [1.133,.646,.015,-.064],[1.133,.646,.015,.065],
      [1.106,.627,.089,.084],[1.085,.605,.117,.086],
      [1.062,.588,.143,.076],[1.047,.568,.161,.045],
      [1.035,.556,.156,.044],[1.035,.556,.156,-.058]
    ].map(([w,h,r,z])=>[(w-r)*(corner===1||corner===2?-1:1)+r*cos(a),
      (h-r)*(corner>1?-1:1)+r*sin(a),z]));
  }
  profiles.push(profiles[0]);
  return sweep(gl,profiles,24);
}

// The spring line is the local origin. The stonework above the bore
// occupies the full spandrel. No overlapping rectangles cut into the arch.
function arch(gl,inner,outer,rectangular=false){
  const profiles=[];
  for(let i=0;i<=116;i++){
    const angle=PI*i/116;
    const point=(r,z)=>[r*cos(angle),r*sin(angle),z];
    const a=rectangular?[inner*cos(angle),outer,1]:point(outer,1);
    profiles.push([point(inner,-1),point(inner,1),a,[a[0],a[1],-1]]);
  }
  return sweep(gl,profiles,32);
}

// Closed bands of folded terrain. The front slopes meet the water at a
// shallow angle. Rotated copies put overlapping summits on every bearing.
function ridge(gl){
  const sections=[];
  for(let i=0;i<=384;i++){
    const a=2*PI*i/384;
    const r=1+.058*cos(5*a)+.032*sin(9*a+.7);
    const h=.52+.197*sin(7*a)+.158*cos(13*a)+.088*sin(21*a)+.035*cos(33*a);
    const p=(d,y)=>[d*sin(a),y,d*cos(a)];
    sections.push([p(r-.121,-.06),p(r-.055,h*.62),p(r,h),p(r+.092,-.06)]);
  }
  return sweep(gl,sections,3);
}

// Sweep oval cross sections between the two cubic edges of each lobe
// in cetacean.h. The two tips have different sweeps and share a notch.
function fluke(gl,tip){
  return mesh(gl,(a,b)=>{
    const f=.5+.5*sin(b),v=1-f;
    const curve=(p,q,r,s)=>v*v*v*p+3*v*f*(v*q+f*r)+f*f*f*s;
    const across=(p,q)=>(p+q+(q-p)*cos(a))*.5;
    return [across(curve(.923,1.004,tip-.042,tip),curve(1,1.071,tip+.021,tip)),
      .039+.012*cos(b)*sin(a),
      across(curve(0,.073,.144,.16),curve(0,.033,.111,.16))];
  },24,32,1);
}

export function scenery(gl){
  const polar=(a,b)=>[sin(a)*cos(b),sin(b),cos(a)*cos(b)];
  const shapes={
    ridge:ridge(gl),
    sash:sash(gl),
    vault:arch(gl,3.25,3.48),
    spandrel:arch(gl,3.25,5.628,true),
    masonry:arch(gl,3.21,4.448),
    fir:mesh(gl,(a,b)=>{
      const y=.5+b/PI,r=(1-y)*(.55+.45*(1-(y*6%1)));
      return [r*sin(a),y,r*cos(a)];
    },7,30,384),
    grip:mesh(gl,(a,b)=>{
      const tube=.131-.026*sin(a);
      return [(1+tube*cos(2*b))*cos(a),(.97+tube*cos(2*b))*sin(a),tube*sin(2*b)];
    },52,16,88),
    strap:enamel(gl,[.17,.023,.56],96),
    seat:enamel(gl,[.16,.51,.178],148),
    bolt:prism(gl,8,800),
    tyre:mesh(gl,(a,b)=>[(1+.074*cos(2*b))*cos(a),(1+.074*cos(2*b))*sin(a),.092*sin(2*b)],52,10,56),
    coil:mesh(gl,(a,b)=>{
      const theta=16*b,r=1+.236*cos(a);
      return [r*cos(theta),2*b/PI+.086*sin(a),r*sin(theta)];
    },8,144,26),
    // A single tapered volume per streak, with +Y at the leading end.
    streak:mesh(gl,(a,b)=>{
      const r=cos(b)*(.776+.576*sin(b));
      return [r*cos(a),sin(b),r*sin(a)];
    },6,5,2048),
    carriage:enamel(gl,[.024,.12,.114],8),
    glass:enamel(gl,[.115,.1,.8],32),
    panel:enamel(gl,[.069,.1,.39],128),
    cube:prism(gl,4,6400),
    drum:prism(gl,48,392),
    globe:mesh(gl,polar,12,8,1040),
    jewel:mesh(gl,polar,96,56,6),
    ring:mesh(gl,(a,b)=>[(1+.086*cos(2*b))*cos(a),(1+.086*cos(2*b))*sin(a),.086*sin(2*b)],40,10,160),
    plaque:mesh(gl,(a,b)=>[a/PI-1,b*2/PI,0],1,1,60),
    beacon:mesh(gl,(a,b)=>{
      const y=b/PI+.5,r=1.187-.426*y;
      return [r*cos(a),y,r*sin(a)];
    },40,1,1),
    hill:mesh(gl,(a,b)=>{
      const f=.5+b/PI,r=(1-f)**.48*(1+.14*cos(5*a+5*f)+.117*cos(12*a));
      return [r*sin(a)+.25*f,f*(1+r*(.18*cos(3*a)+.08*sin(7*a+f*3))),r*cos(a)];
    },32,7,184),
    // Tapered brackets, a pinched four-point light and the bell droplet.
    bracket:mesh(gl,(a,b)=>{
      const f=.5+b/PI,h=Math.sqrt(Math.max(0,1-f*f));
      return [1-h+.063*cos(a),f+.046*cos(a)*(1-h),sin(a)];
    },10,24,104),
    spark:mesh(gl,(a,b)=>{
      const v=x=>Math.sign(x)*Math.abs(x)**2.7;
      return [v(cos(a))*cos(b),v(sin(a))*cos(b),sin(b)];
    },20,6,448),
    halo:mesh(gl,(a,b)=>[(1+.005*cos(2*b))*cos(a),sin(2*b),(1+.005*cos(2*b))*sin(a)],112,6,5),
    drop:mesh(gl,(a,b)=>{
      const f=(1+sin(b))*.5,r=cos(b)*(1.28-f);
      return [r*sin(a),2*f-1,r*cos(a)];
    },32,32,8),
    gullWing:mesh(gl,(a,b)=>{
      const f=.5+.5*sin(b),width=cos(b)*(1.12-.56*f);
      return [.859*f,.149*sin(f*PI)-.026*f+.034*width*cos(a),
        .184*f*f-.055*sin(f*PI)+.174*width*sin(a)];
    },8,14,18),
    body:mesh(gl,(a,b)=>{
      const f=.5+.5*sin(b);
      const {axis,radius}=whaleSection(f);
      return [f,axis+radius*sin(a),whaleAspect*radius*cos(a)];
    },56,94,2),
    flipper:mesh(gl,(a,b)=>{
      const f=.5+.5*sin(b);
      return [.292+.225*f-.042*sin(PI*f)+.0575*cos(b)*cos(a)*(1.19-.69*f)*(1-.79*smooth((f-.66)/.34)),
        -.021-.176*f+.019*cos(b)*sin(a)*(1-.93*smooth((f-.65)/.35))-.037*sin(PI*f),.069+.159*f];
    },32,42,2),
    upperFluke:fluke(gl,.994),
    lowerFluke:fluke(gl,1.124),
    dorsal:mesh(gl,(a,b)=>{
      const f=.5+.5*sin(b);
      return [.575+.138*f+.038*cos(a)*cos(b)-.008*sin(PI*f),.046+.095*f,.019*cos(b)*sin(a)];
    },14,16,2),
    sea:prism(gl,4,1)
  };
  const all=Object.values(shapes);
  // Each specialised batch has a fixed family of materials. Keep the
  // original draw order and instance data, including reflected layers.
  const materials=new Map([[shapes.sea,"sea"],[shapes.carriage,"carriage"],
    [shapes.body,"whale"],[shapes.jewel,"whale"]]);
  // Fast path for axis-aligned pieces. No per-instance DOM allocations for
  // sleepers, city blocks, tunnel ribs, window frames or distant lights.
  const m=new Float32Array(16),rotated=new Float32Array(16);
  rotated[15]=1;
  let group=null;
  function place(shape,x,y,z,sx,sy,sz,color,mode=0,rot,uv){
    if(rot){
      const matrix=new DOMMatrix().translateSelf(x,y,z).rotateSelf(...rot).scaleSelf(sx,sy,sz);
      shape.add(group?matrix.preMultiplySelf(new DOMMatrix(group)):matrix,color,mode,uv);
    }else{
      if(group){
        for(let j=0;j<3;j++){
          m[j]=group[j]*sx;m[j+4]=group[j+4]*sy;m[j+8]=group[j+8]*sz;
          m[j+12]=group[j]*x+group[j+4]*y+group[j+8]*z+group[j+12];
        }
      }else{
        m.fill(0);m[0]=sx;m[5]=sy;m[10]=sz;
        m[12]=x;m[13]=y;m[14]=z;
      }
      m[15]=1;
      shape.add(m,color,mode,uv);
    }
  }
  function box(x,y,z,w,h,d,c,mode,rot){
    place(shapes.cube,x,y,z,w/2,h/2,d/2,c,mode,rot);
  }
  // Span two endpoints with a rectangular beam, keeping the side upright.
  function bar(a,b,w,c,mode=0,depth=w,shape=shapes.cube){
    const [x,y,z]=a,dx=b[0]-x,dy=b[1]-y,dz=b[2]-z;
    const r=hypot(dx,dz),length=hypot(r,dy);
    if(length<1e-6)return;
    const u=r?dx/r:0,v=r?dz/r:1;
    // Local Y spans the beam. Local X is horizontal, Z completes the basis.
    m[0]=v*w/2;m[1]=0;m[2]=-u*w/2;
    m[4]=dx/2;m[5]=dy/2;m[6]=dz/2;
    const scale=depth/(2*length);
    m[8]=dy*u*scale;m[9]=-r*scale;m[10]=dy*v*scale;
    m[12]=x+dx/2;m[13]=y+dy/2;m[14]=z+dz/2;m[15]=1;
    if(group){
      for(let j=0;j<3;j++){
        for(let i=0;i<16;i+=4)rotated[j+i]=group[j]*m[i]+group[j+4]*m[i+1]+group[j+8]*m[i+2];
        rotated[j+12]+=group[j+12];
      }
    }
    shape.add(group?rotated:m,c,mode);
  }
  function label(ids,x,y,z,size,spacing,c){
    ids.forEach((i,j)=>{
      const region={u:i%8/8,v:(i>>3)/4,du:1/8,dv:1/4};
      place(shapes.plaque,x+(j-(ids.length-1)/2)*spacing,y,z,size*.5,size*.5,1,c,4,null,region);
    });
  }
  function title(x,y,z,width,c){
    const s=width/765;
    place(shapes.plaque,x,y-42*s,z,448*s,112*s,1,c,4,null,{u:0,v:.5,du:1,dv:.5});
  }
  return {
    box,bar,label,title,place,shapes,
    streak(a,b,w,c,mode){bar(a,b,w,c,mode,w,shapes.streak);},
    group(matrix,draw){
      const parent=group;
      group=(parent?matrix.preMultiplySelf(new DOMMatrix(parent)):matrix).toFloat32Array();
      draw();
      group=parent;
    },
    dispose(){for(const p of all)p.dispose();},
    reset(){for(const p of all)p.reset();},
    beginChase(){for(const p of all)p.beginLayer(railTag,true);},
    beginInterior(){for(const p of all)p.beginLayer(interiorTag);},
    upload(){for(const p of all)p.upload();},
    draw(reflected,select){
      let current;
      for(const p of all){
        if(p===shapes.plaque||p===shapes.streak||(reflected&&p===shapes.sea)||!p.populated)continue;
        const material=materials.get(p)??"stage";
        if(current!==material)select(current=material);
        p.draw(reflected);
      }
    },
    signs(reflected){
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA);
      shapes.plaque.draw(reflected);
      // Test against the real rails and cars but let translucent droplets
      // overlap in any order. The next eye starts with depth writes enabled.
      gl.depthMask(false);
      gl.blendFunc(gl.SRC_ALPHA,gl.ONE);
      shapes.streak.draw(reflected);
      gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA);
      gl.depthMask(true);
      gl.disable(gl.BLEND);
    }
  };
}
