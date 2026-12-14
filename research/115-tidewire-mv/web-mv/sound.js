// The Music Video edit contains live effects and samples already in flight
// at cue points. Render forward, retain the result in the host, never rewind a row.
const RATE=44100, BLOCK=128, SLICE=441*BLOCK;
let lib, ptr, base, ticks, total, end=0, target=0, busy=false;
let renderedAt=-1;
let lo=0,lo2=0,hi=0,bass=0,pluck=0,hiss=0;

function check(n,name){
  if(n<0)throw Error(name+' failed ('+n+')');
  return n;
}

function levels(left,right){
  // Same 200 Hz envelope follower as the native film. A slice always
  // ends on an envelope boundary (441 * 128 samples, 256 control points).
  const samples=left.length*200/RATE;
  const control=new Uint8Array(samples*3);
  for(let k=0;k<samples;k++){
    let a=0,b=0,c=0;
    for(let i=k*441>>1;i<((k+1)*441>>1);i++){
      const v=.5*(left[i]+right[i]);
      lo+=(v-lo)*.017;lo2+=(lo-lo2)*.017;hi+=(v-hi)*.38;
      a+=lo2*lo2;b+=(hi-lo)*(hi-lo);c+=(v-hi)*(v-hi);
    }
    bass=Math.max(Math.min(1,Math.sqrt(a/220)*5.5),bass*.958);
    pluck=Math.max(Math.min(1,Math.sqrt(b/220)*4.8),pluck*.952);
    hiss=Math.max(Math.min(1,Math.sqrt(c/220)*14),hiss*.939);
    control.set([Math.round(bass*255),Math.round(pluck*255),Math.round(hiss*255)],k*3);
  }
  return control;
}
async function init({binary,project}){
  const sv=await SunVoxLib({wasmBinary:binary,print:()=>{},printErr:()=>{}});
  // No debug output, user audio callback, float32 stereo, single thread.
  check(sv._sv_init(0,RATE,2,1|2|8|16),'init');
  check(sv._sv_open_slot(0),'open slot');
  const p=sv._malloc(project.length);
  if(!p)throw Error('Out of memory');
  try{
    sv.HEAPU8.set(project,p);
    check(sv._sv_load_from_memory(0,p,project.length),'load project');
  }finally{sv._free(p)}
  total=sv._sv_get_song_length_frames(0)>>>0;
  if(total!==116*RATE||sv._sv_get_sample_rate()!==RATE)throw Error('Unexpected project timing');
  check(sv._sv_volume(0,256),'volume');
  sv._sv_set_autostop(0,1);
  check(sv._sv_play_from_beginning(0),'start');
  ptr=sv._malloc(BLOCK*8);
  if(!ptr)throw Error('No stereo buffer');
  base=sv._sv_get_ticks();ticks=sv._sv_get_ticks_per_second();
  lib=sv;
  postMessage({kind:'ready',total});
  pump();
}
function pump(){
  if(!lib||busy||end>=target||end===total)return;
  busy=true;
  try{
    const start=end,n=Math.min(SLICE,total-end);
    // Keep two real samples past each boundary for Web Audio's resampler.
    // The 128-frame callback that produced them remains at ptr and becomes
    // the first block of the next slice. Never advance SunVox twice for it.
    const padded=Math.min(n+2,total-start);
    const left=new Float32Array(padded),right=new Float32Array(padded);
    for(let j=0;j<padded;j+=BLOCK){
      const at=start+j;
      if(renderedAt!==at){
        const length=Math.min(BLOCK,total-at);
        check(lib._sv_audio_callback(ptr,length,0,base+Math.floor(at*ticks/RATE)),'callback');
        renderedAt=at;
      }
      const p=ptr>>2,pcm=lib.HEAPF32,count=Math.min(BLOCK,padded-j);
      for(let i=0;i<count;i++){
        left[j+i]=pcm[p+i*2];right[j+i]=pcm[p+i*2+1];
      }
    }
    const control=levels(left.subarray(0,n),right.subarray(0,n));
    end+=n;
    postMessage({kind:'block',start,frames:n,left,right,control},[left.buffer,right.buffer,control.buffer]);
    if(end===total){
      lib._free(ptr);lib._sv_stop(0);lib._sv_close_slot(0);lib._sv_deinit();
      lib=null;close();return;
    }
    busy=false;
    if(end<target)setTimeout(pump,0);
  }catch(e){failed(e)}
}
function failed(e){postMessage({kind:'error',message:String(e)});close()}
self.onmessage=({data})=>{
  if(data.kind==='init')init(data).catch(failed);
  else if(data.kind==='until'){target=Math.max(0,Math.min(116*RATE,data.frame));pump()}
};
