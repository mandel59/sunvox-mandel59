// Local MV mix for #115. Edit the supplied Q7 master and the recordings embedded in it.
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { resolve, join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { execFileSync } from 'node:child_process';

const root = resolve(process.argv[2] ?? '.');
const work = resolve(process.argv[3] ?? join(root,'var/tidewire-mv/portal'));
mkdirSync(work,{recursive:true});
const tooling = name => import(pathToFileURL(join(root,'tools',name+'.mjs')));
const [{ buildContainer,parseContainer,validateContainer,sha256 },{renderProjectAudio},
       {encodeWav},{summarizeAudio}] = await Promise.all(
  ['sunvox-codec','sunvox-render-audio','wav-io','sunvox-audio-stats'].map(tooling));
const source = readFileSync(join(root,'generated/music/tidewire.sunvox'));
assert.equal(sha256(source),'0cfc6e0bb91e6da921e4bace25021357dbaa99d8d02aaec6ab0e095230245f6a');
const doc = parseContainer(source);
const pattern = name => doc.patterns.find(p=>p.name===name);
const old = parseContainer(source);

// Reserve the closing sound for the very end. Only the two events for End are removed.
const rain=pattern('Tunnel / Rain');
assert.equal(rain.events[0].parameter.offset256,12*768);
assert.equal(rain.events[1].note,'noteOff');
rain.events.splice(0,2);

// Keep the carriage audible after the change in light. Repeat the previous four
// seconds of Wheels twice, with a progressively lower fader under the glass.
const wheels=structuredClone(pattern('Sparks / Wheels'));
const bars=wheels.events.filter(e=>e.line>=32);
assert.deepEqual(bars.map(e=>e.line),[32,48]);
wheels.position.x=384;
wheels.name='Tunnel / Wheels';
wheels.events=[...structuredClone(bars),...structuredClone(bars)];
wheels.events.forEach((e,i)=>{
  if(i<2)e.line-=32;
  e.velocity=Math.round(e.velocity*[.73,.48,.40,.28][i]);
});
doc.patterns.splice(doc.patterns.indexOf(pattern('Tunnel / Air')),0,wheels);

// Stretch just this occurrence of Glass, with linked stereo and unchanged pitch.
// Give Rubber Band the existing silent guard at the end of the first bank slot.
const bell=pattern('Tunnel / Sea').events[0];
assert.equal(bell.parameter.offset256,0);
const sea=doc.modules[bell.module];
const ogg=Buffer.from(sea.dataChunks[0].bytesBase64,'base64');
const bank=join(root,'recipes/samples/tidewire/Sea.ogg');
assert(readFileSync(bank).equals(ogg));
const stretched=execFileSync('ffmpeg',[
  '-hide_banner','-loglevel','error','-f','ogg','-i',bank,
  '-af','atrim=start_sample=0:end_sample=196608,asetpts=PTS-STARTPTS,'+
        'rubberband=tempo=0.6666666667:pitch=1:channels=together:transients=mixed,'+
        'atrim=end_sample=264600,afade=t=in:d=0.009,afade=t=out:st=5.84:d=0.16',
  '-ar','44100','-ac','2','-c:a','libvorbis','-q:a','9','-fflags','+bitexact',
  '-f','ogg','pipe:1'],{maxBuffer:2**22,windowsHide:true});
assert.equal(stretched.toString('ascii',0,4),'OggS');
const clip=structuredClone(sea);
clip.position={x:330,y:145,z:0};
clip.name='Glass x1.5';
clip.dataChunks[0].byteLength=stretched.length;
clip.dataChunks[0].bytesBase64=stretched.toString('base64');
const id=doc.modules.push(clip)-1;
const water=doc.modules.find(m=>m.name==='Sea glass');
water.inputs.push({slot:water.inputs.length,module:id});
bell.module=id;
bell._moduleName=clip.name;
bell.line=16; // 0:50, one bar inside the mountain
bell.velocity=93;
const faders=(name,values)=>{
  const events=pattern(name).events.filter(e=>e.note!=='noteOff');
  assert.equal(events.length,values.length);
  events.forEach((e,i)=>e.velocity=values[i]);
};
faders('Daylight / Sea',[88,109]);
faders('Daylight / Bridge',[78,99]);
faders('Daylight / Wheels',[49,97]);
const bytes=buildContainer(doc);
const check=parseContainer(bytes);
assert.deepEqual(validateContainer(check).issues,[]);
assert.deepEqual(buildContainer(check),bytes);
assert.equal(check.modules[id].dataChunks[0].bytesBase64,clip.dataChunks[0].bytesBase64);
for(const p of old.patterns){
  if(p.position.x<384||p.position.x>=512||p.name.endsWith(' / Air')){
    assert.deepEqual(check.patterns.find(q=>q.name===p.name),p);
  }
}
const audio=await renderProjectAudio(bytes,{tailSeconds:0});
assert.equal(audio.songSeconds,116);
const stats=summarizeAudio(audio.samples,audio.channels);
assert.equal(stats.clippedSamples,0);
const wav=encodeWav(audio.samples,{sampleRate:audio.sampleRate,channels:audio.channels,bitDepth:24});
assert.equal(wav.length,44+116*44100*6);
const file=join(work,'TIDEWIRE-Portal');
writeFileSync(file+'.sunvox',bytes);
writeFileSync(file+'.wav',wav);
console.log({project:sha256(bytes),wav:sha256(wav),duration:audio.songSeconds,peak:stats.peak,
  clipped:stats.clippedSamples,glassBytes:stretched.length});

