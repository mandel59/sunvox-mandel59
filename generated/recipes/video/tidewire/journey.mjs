// Picture edits shared by scenes.h and tide-route.mjs. The cab shot runs
// from the approach at 44 through both portals to the sea match at 68.
// The last entry marks the start of the closing title transition.
export const rideCuts=[
  {at:0,   id:"window",   label:"雨の車窓"},
  {at:8,   id:"station",  label:"潮待駅"},
  {at:16,  id:"bridge",   label:"夜の鉄橋"},
  {at:24,  id:"train",    label:"橋上の列車"},
  {at:32,  id:"wheels",   label:"車輪のリズム"},
  {at:40,  id:"steel",    label:"光の鉄骨"},
  {at:44,  id:"tunnel",   label:"潮待隧道"},
  {at:68,  id:"whale",    label:"クジラの跳躍"},
  {at:80,  id:"chase",    label:"尾灯を追って"},
  {at:88,  id:"viaduct",  label:"朝の高架橋"},
  {at:96,  id:"eye",      label:"クジラの瞳"},
  {at:104, id:"home",     label:"帰りの窓"},
  {at:108, id:"terminus", label:"終着"}
];

// For paused jumps only, clear the passing columns and blink, and let
// the closing record open over the window. Playback uses the exact cut.
export const flatCuts=rideCuts.map(cut=>{
  if(cut.id==="steel")return {at:cut.at,id:"rotation",label:"回転する鉄橋"};
  if([8,24,88,96,104].includes(cut.at))return {...cut,pausedOffset:.2};
  if(cut.id==="terminus")return {...cut,pausedOffset:2};
  return cut;
});
export const chapters=rideCuts.map(({at,label})=>[at,label]);
const joins=rideCuts.slice(1).map(cut=>cut.at);
// Navigate by preview starts so another press during the lead-in advances.
const previewStarts=joins.map(at=>at-1.6);
export function resolveAction(id,{clock}){
  if(id!=="preview-transition"||!clock)throw Error("Unknown action or missing clock");
  const position=previewStarts.find(at=>at>clock.position)??previewStarts[0];
  return [{type:"seek",position,play:true}];
}
export function exposure(t){
  // Cover the original column wipes and blink before switching the art.
  let d=Math.min(t,116-t);
  for(const at of joins)d=Math.min(d,Math.abs(t-at));
  const f=Math.min(1,Math.max(0,(d-.24)/.62));
  return f*f*(3-2*f);
}
export const transitions={fade:"フェード",iris:"星の絞り",wipe:"光の幕",cut:"カット"};
export function transitionAt(t,transition="fade"){
  // Keep the head and tail fades for every edit. There is no join between
  // the approach, tunnel and dawn, even when scrubbing backwards.
  const still={gain:1,style:0,phase:0};
  if(!Object.hasOwn(transitions,transition)||transition==="fade"||t<1||t>115)
    return {...still,gain:exposure(t)};
  if(transition==="cut")return still;
  for(const at of joins){
    const phase=(t-at)/.8;
    if(Math.abs(phase)<1)return {gain:1,style:transition==="iris"?1:2,phase};
  }
  return still;
}
export function viewPose(yaw=0,pitch=0){
  return new DOMMatrix().rotateAxisAngleSelf(0,1,0,-yaw).rotateAxisAngleSelf(1,0,0,pitch);
}
