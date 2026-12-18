// Draw the fixed ink shapes once. WebGL places and animates the separate
// silhouettes, eyelids, shoes and lettering at the current display resolution.
function makeAtlas() {
  const canvas = document.createElement("canvas");
  const side = canvas.width = canvas.height = 2048;
  const c = canvas.getContext("2d");
  c.lineCap = c.lineJoin = "round";
  const regions = new Map();
  const ink="#100e20", milk="#fff9df", lime="#d5ff26", pink="#ff5684";
  let left=12, top=12, row=0;
  function add(key, x,y,w,h,scale, paint) {
    const width=Math.ceil(w*scale), height=Math.ceil(h*scale);
    if (left+width+12>side) { left=12; top+=row+24; row=0; }
    if (top+height+12>side) throw Error("Atlas overflow");
    c.save();
    c.translate(left,top);
    c.scale(width/w, height/h);
    c.translate(-x,-y);
    paint();
    c.restore();
    regions.set(key,{ x,y,w,h,u:left/side,v:top/side,du:width/side,dv:height/side });
    left+=width+24;
    row=Math.max(row,height);
  }
  function path(d,fill,edge,width=0) {
    const p=new Path2D(d);
    if (fill) { c.fillStyle=fill; c.fill(p); }
    if (edge) { c.strokeStyle=edge; c.lineWidth=width; c.stroke(p); }
  }
  // The recipe embeds three complete outlines in quarter-pixel poster units.
  function word(name,x,y,fill,shadow=false) {
    const p=new Path2D(posterPaths[name]);
    c.save();
    c.translate(x,y);
    c.scale(.25,.25);
    if (shadow) {
      c.strokeStyle=c.fillStyle=ink;
      c.lineWidth=4*19;
      c.save();
      c.translate(4*7.6,4*19);
      c.fill(p);
      c.stroke(p);
      c.restore();
      c.stroke(p);
    }
    c.fillStyle=fill;
    c.fill(p);
    c.restore();
  }
  add("title",-502,-268,1004,520,1.5,()=>{
    word("DOUBLE",-459,-242,milk,true);
    word("TAKE",-457,-25,lime,true);
  });
  for (const i of [0,1]) {
    const accent=i ? pink : lime;
    add("head"+i,-204,-244,408,432,1.6,()=>{
      path("M-158 -76 Q-174 -144 -149 -215 Q-142 -231 -125 -219 L-44 -162 Q0 -170 44 -162 L125 -219 Q142 -231 149 -215 Q174 -144 158 -76 C232 56 159 164 0 164 C-159 164 -232 56 -158 -76Z",i ? milk : ink,ink,13);
      for (const dir of [-1,1]) {
        c.save(); c.scale(dir,1);
        path("M86 -145 L130 -183 Q139 -160 134 -117Z",accent);
        c.restore();
      }
    });
  }
  add("label",-184,-96,378,200,1.5,()=>{
    for (const [x,y,fill] of [[6,10,ink],[0,0,pink]]) {
      c.beginPath(); c.ellipse(x,y,170,80,0,0,Math.PI*2);
      c.fillStyle=fill; c.fill(); c.strokeStyle=ink; c.lineWidth=10; c.stroke();
    }
    word("二度見",-122,-39,ink);
  });
  for (const i of [0,1]) {
    const accent=i ? pink : lime;
    add("boot"+i,-69,-68,184,136,1.75,()=>{
      path("M-45 -38 Q-17 -60 22 -44 L36 -32 Q83 -38 92 -4 Q101 28 85 39 Q61 53 -43 42 Q-62 24 -45 -38Z",accent,ink,11);
      path("M-51 14 Q16 25 92 9 Q101 28 85 39 Q61 53 -43 42 Q-56 38 -51 14Z",milk,ink,8);
      path("M14 -38 L4 -19 M30 -34 L20 -15",null,ink,8);
      c.beginPath(); c.ellipse(65,-13,14,6,.42,0,Math.PI*2);
      c.fillStyle=milk; c.fill();
    });
    add("paw"+i,-56,-64,128,120,1.7,()=>{
      path("M-31 14 C-50 4 -38 -18 -24 -20 Q-32 -49 -6 -40 Q9 -62 26 -40 Q47 -41 47 -16 C69 3 44 35 16 37 Q-10 44 -31 14Z",accent,ink,10);
      path("M-19 -16 L-11 -8 M4 -33 L8 -23",null,ink,6);
    });
  }
  add("spark",-94,-107,188,214,1,()=>path("M0 -100 Q9 -9 87 0 Q9 9 0 100 Q-9 9 -87 0 Q-9 -9 0 -100Z","white"));
  add("rim",-100,-112,200,224,1,()=>path("M0 -100 Q9 -9 87 0 Q9 9 0 100 Q-9 9 -87 0 Q-9 -9 0 -100Z","white","white",11));
  add("blink",-53,-20,106,48,1.6,()=>path("M-39 -6 Q0 28 39 -6",null,"white",12));
  add("smile",-54,62,108,42,1.6,()=>path("M-43 73 Q-18 106 0 74 Q18 106 43 73",null,"white",10));
  add("nose",-20,40,40,36,2,()=>path("M-12 53 Q0 47 12 53 L0 65Z","white","white",4));
  return { canvas, regions };
}

// The next view acquires its resources before the previous one releases
// them. Keep a single rasterization and mipmap chain across that overlap.
const textures = new WeakMap();
export function acquireAtlas(gl, filter) {
  let entry = textures.get(gl);
  if (!entry || !gl.isTexture(entry.texture)) {
    const {canvas, regions} = makeAtlas();
    const texture = gl.createTexture();
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, canvas);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    gl.generateMipmap(gl.TEXTURE_2D);
    entry = { texture, regions, filter: gl.NEAREST_MIPMAP_LINEAR, users: 0 };
    textures.set(gl, entry);
  }
  entry.users++;
  return {
    regions: entry.regions,
    bind() {
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, entry.texture);
      if (filter !== entry.filter) {
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, filter);
        entry.filter = filter;
      }
    },
    release() {
      if (--entry.users === 0) {
        if (textures.get(gl) === entry) textures.delete(gl);
        gl.deleteTexture(entry.texture);
      }
    },
  };
}
