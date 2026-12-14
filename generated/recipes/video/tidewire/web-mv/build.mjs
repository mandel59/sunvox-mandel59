// Local demo packager. The MV arrangement is an explicit input, not a site asset.
import {readFile,writeFile,mkdir,readdir} from 'node:fs/promises';
import {resolve,join,dirname,basename} from 'node:path';
import {fileURLToPath} from 'node:url';
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {gzipSync} from 'node:zlib';
import assert from 'node:assert/strict';
import titleCells from '../../lettering/tidewire.json' with { type: 'json' };

const [site,source,dest]=process.argv.slice(2);
if(!dest)throw Error('node build.mjs repo TIDEWIRE-Portal.sunvox output-directory');
const base=dirname(fileURLToPath(import.meta.url));
const read=name=>readFile(resolve(base,name),'utf8');
const library=resolve(site,'sunvox_lib/sunvox_lib'), notices=join(library,'docs/license');
const output=resolve(dest),split=join(output,'player');
await mkdir(split,{recursive:true});
const [svJS,svWasm,song,licenses,template,style,app,engine,film,worker,webgl,eye,scenes]=await Promise.all([
  readFile(join(library,'js/lib/sunvox.js'),'utf8'),
  readFile(join(library,'js/lib/sunvox.wasm')),readFile(source),
  readdir(notices).then(files=>Promise.all(files.filter(n=>n.endsWith('.txt')).sort().map(async name=>[name,await readFile(join(notices,name),'utf8')]))),
  ...['shell.html','style.css','app.js','../engine.h','../print.frag','sound.js','render.js','../catchlight.h','../scenes.h'].map(read)
]);
assert.equal(createHash('sha256').update(song).digest('hex'),'4b9862a9232cfea27140eb99c956903a2fbc2e42fb36f7165faa7cf28ef5a1ce','Use the MV edit');
assert.ok(licenses.length>=4);
const work=join(output,'build');
await mkdir(work,{recursive:true});
function cut(a,b){
  const start=engine.indexOf(a),stop=engine.indexOf(b,start+1);
  assert.ok(start>=0 && start<stop);
  return engine.slice(start,stop);
}
// Split the longest horizontal edge first, retaining the original tolerance.
const i=eye.indexOf('    for(int j=0;j<3;j++){',eye.indexOf('auto split='));
const j=eye.indexOf('    vertices.insert(vertices.end()',i);
assert.ok(i>0&&j>i);
const optimized=eye.slice(0,i)+`
    F ab=abs(a.p.x-b.p.x),bc=abs(b.p.x-c.p.x),ca=abs(c.p.x-a.p.x);
    F span=max(ab,max(bc,ca));
    if(span>.086f*r){
      if(bc==span){Vertex tmp=a;a=b;b=c;c=tmp;}
      else if(ca==span){Vertex tmp=c;c=b;b=a;a=tmp;}
      Vertex m={(a.p+b.p)*.5f,mix(a.c,b.c,.5f),(a.uv+b.uv)*.5f};
      self(self,a,m,c);self(self,m,b,c);return;
    }
`+eye.slice(j);
await Promise.all([
  writeFile(join(work,'math.inc'),cut('using F=float;','vector<Vertex> vertices;')),
  writeFile(join(work,'art.inc'),cut('vector<Vertex> vertices;','// Derive three')+engine.slice(engine.indexOf('void glyphs(P center'))),
  writeFile(join(work,'scenes.h'),scenes),
  writeFile(join(work,'catchlight.h'),optimized)
]);
const obj=join(work,'scene.o'),sceneFile=join(split,'scene.wasm');
execFileSync(process.env.TIDEWIRE_CLANG||'clang',['--target=wasm32-unknown-unknown','-std=c++17','-Os','-mbulk-memory','-ffast-math','-ffreestanding','-fno-exceptions','-fno-rtti','-nostdinc','-Wno-c++11-narrowing','-I'+work,'-I'+dirname(base),'-c',join(base,'scene.cpp'),'-o',obj],{stdio:'inherit'});
const linker=process.env.TIDEWIRE_LD||'wasm-ld';
const flavor=/^lld(?:\.exe)?$/i.test(basename(linker))?['-flavor','wasm']:[];
execFileSync(linker,[...flavor,'--no-entry','--strip-all','--export-memory','--initial-memory=16777216','--max-memory=16777216','-o',sceneFile,obj],{stdio:'inherit'});
const scene=await readFile(sceneFile);
const esc=s=>s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
const credits=licenses.map(([k,v])=>'<h3>'+esc(k)+'</h3><pre>'+esc(v)+'</pre>').join('');
const frag=film.replace('#version 330','#version 300 es\nprecision highp float;\nprecision highp int;')
  .replace('0.85+z).rgb','max(0.,0.85+z+view.z)).rgb')
  .replace('/res,1.).rgb','/res,max(0.,1.+view.z)).rgb')
  .replace('4.+lod).rgb','max(0.,5.+view.z)).rgb')
  .replace('6.+lod).rgb','max(0.,7.+view.z)).rgb');
assert.equal(frag.match(/view\.z/g)?.length,4);
const audio=Buffer.from(svJS+'\n;\n'+worker);
const assets={'sound-worker.js':audio,'sunvox.wasm':svWasm,'scene.wasm':scene,'portal.sunvox':song};
const html=template.replace('/*STYLE*/',()=>style).replace('<!--NOTICES-->',()=>credits).replace('/*FRAGMENT*/',()=>frag)
  .replace('/*APP*/',()=>'const titleCells='+JSON.stringify(titleCells)+';\n'+webgl+'\n'+app);
const embedded=Object.entries(assets).map(([name,buf])=>'<script type="application/octet-stream" id="'+name+'">'+buf.toString('base64')+'</script>').join('\n');
const offline=html.replace('<!--ASSETS-->',()=>embedded);
await Promise.all([
  writeFile(join(output,'TIDEWIRE-SunVox.html'),offline),
  read('embed.html').then(s=>writeFile(join(output,'TIDEWIRE-iframe.html'),s.replace('./player/index.html','./TIDEWIRE-SunVox.html'))),
  writeFile(join(split,'index.html'),html),
  ...Object.entries(assets).filter(([name])=>name!=='scene.wasm').map(([name,data])=>writeFile(join(split,name),data))
]);
await Promise.all(['embed.html','preview.mjs'].map(async name=>writeFile(join(output,name),await read(name))));
const chunks=[...Object.values(assets),Buffer.from(html)];
console.log('Standalone',Buffer.byteLength(offline),'bytes. HTTP files',chunks.reduce((n,b)=>n+b.length,0),'bytes. gzip',chunks.reduce((n,b)=>n+gzipSync(b,{level:9}).length,0),'bytes.');
