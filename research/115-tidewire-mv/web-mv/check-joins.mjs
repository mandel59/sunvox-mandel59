import {createRequire} from 'node:module';
import {resolve,join} from 'node:path';
import {pathToFileURL} from 'node:url';
import assert from 'node:assert/strict';
import {existsSync} from 'node:fs';
import {writeFile} from 'node:fs/promises';

// Exercise the player's actual scheduling code against a single source.
// Compare *output* samples, not just nominal start times or the SunVox buffers.
export async function inspectJoins(page){
  return page.evaluate(async()=>{
    if(generated!==total*rate||active||wanted)throw Error('Require the full decoded project, paused');
    const full=new AudioBuffer({numberOfChannels:2,length:generated,sampleRate:rate});
    for(let i=0;i<buffers.length;i++){
      const b=buffers[i];
      for(let c=0;c<2;c++){
        full.copyToChannel(b.getChannelData(c).subarray(0,span),c,i*span);
      }
    }
    const saved={context,master,startFrame,nextIndex,origin};
    async function compare(sr,skip){
      const lead=Math.ceil(.048*sr)+1536;
      const frames=lead+Math.ceil((generated-skip)*sr/rate)+64;
      startFrame=skip;origin=lead/sr;nextIndex=Math.floor(skip/span);
      context=new OfflineAudioContext(2,frames,sr);
      master=context.destination;
      queueBuffers();
      const actual=await context.startRendering();
      live.clear();
      const ref=new OfflineAudioContext(2,frames,sr);
      const s=ref.createBufferSource();s.buffer=full;s.connect(ref.destination);
      s.start(origin,skip/rate);
      const expected=await ref.startRendering();
      let peak=0,peakAt=0,allPeak=0;
      const seams=new Set(),outliers=new Set();
      let sample;
      for(let c=0;c<2;c++){
        const x=actual.getChannelData(c),y=expected.getChannelData(c);
        for(let j=0;j<frames;j++)allPeak=Math.max(allPeak,Math.abs(x[j]-y[j]));
        for(let i=1;i<buffers.length;i++){
          const offset=i*span-skip;
          if(offset<=0)continue;
          const k=lead+Math.round(offset*sr/rate);
          seams.add(i);
          if(sr===48000 && !skip && c===1 && i===7){
            sample={actual:Array.from(x.slice(k-5,k+6)),reference:Array.from(y.slice(k-5,k+6))};
          }
          for(let j=k-8;j<=k+8;j++){
            const d=Math.abs(x[j]-y[j]);
            if(d>.001)outliers.add(i);
            if(d>peak){peak=d;peakAt=i*span/rate}
          }
        }
      }
      return {sr,skip,seams:seams.size,outliers:outliers.size,peak,peakAt,allPeak,sample};
    }
    const result=[];
    try{
      for(const sr of [44100,48000,96000]){
        result.push(await compare(sr,0));
        result.push(await compare(sr,462107));
      }
    }finally{
      ({context,master,startFrame,nextIndex,origin}=saved);
    }
    return result;
  });
}

const [out,tools,baseline]=process.argv.slice(2);
const {chromium}=createRequire(resolve(tools,'package.json'))('playwright');
const edge='C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const browser=await chromium.launch({executablePath:process.env.TEST_BROWSER || (existsSync(edge)?edge:undefined),headless:true});
async function run(folder){
  const p=await browser.newPage();
  try{
    await p.goto(pathToFileURL(resolve(folder,'TIDEWIRE-SunVox.html')).href);
    await p.waitForFunction(()=>ready||failed);
    await p.evaluate(()=>seek(115.2,false));
    await p.click('#play');
    await p.waitForFunction(()=>generated===5115600||failed);
    await p.evaluate(()=>pause());
    const rows=await inspectJoins(p);
    console.table(rows.map(({sr,skip,seams,outliers,peak})=>({sr,skip,seams,outliers,peak})));
    return rows;
  }finally{await p.close()}
}
try{
  const current=await run(out);
  const previous=baseline?await run(baseline):null;
  await writeFile(join(out,'build','joins.json'),JSON.stringify({current,previous},null,2));
  for(const row of current){
    assert.equal(row.seams,row.skip?82:90);
    assert.equal(row.outliers,0);
    assert.ok(row.peak<.001);
  }
}finally{await browser.close()}
