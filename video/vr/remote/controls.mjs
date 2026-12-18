import {Panel,clock} from "../panel.mjs";
import {label,measurements,presets,ranges,sizes} from "../geometry.mjs";

const ink="#0b2020",white="#f3f6fa",mint="#94f0d4",dim="#b2c0d2";
const icons={
  close:"M6 6l12 12M6 18L18 6",
  back:"M15 5l-7 7 7 7",
  done:"M4 12l5 5L20 6",
  play:"M6.5 4Q6.5 2.8 7.8 3.5L21 11.2Q22.3 12 21 12.8L7.8 20.5Q6.5 21.2 6.5 20Z",
  pause:"M5 4h5v16H5zM14 4h5v16h-5z",
  sound:"M3 9h4l5-4v14l-5-4H3zM16 9q3 3 0 6M19 5q6 7 0 14",
  muted:"M3 9h4l5-4v14l-5-4H3zM16 10l5 5M21 10l-5 5",
  monitor:"M4 4h16q2 0 2 2v10q0 2-2 2H4q-2 0-2-2V6q0-2 2-2ZM12 18v3M8 21h8",
  target:"M12 4a8 8 0 1 0 .01 0M12 1v6M12 17v6M1 12h6M17 12h6",
  tune:"M3 7h5M12 7h9M3 17h10M17 17h4M10 5a2 2 0 1 0 .01 0M15 15a2 2 0 1 0 .01 0",
  loop:"M16 2l4 4-4 4M20 6H7q-4 0-4 5M8 14l-4 4 4 4M4 18h13q4 0 4-5",
  movie:"M5 5v14l11-7zM19 5v14",
  exit:"M10 4H4v16h6M9 12h12M16 7l5 5-5 5",
  reset:"M4 4v6h6M4 10a8.2 8.2 0 1 1 1 7",
  minus:"M5 12h14",plus:"M5 12h14M12 5v14",
  skip:"M10 1L5.5 4.5 10 8M6 4.5h7a8.6 8.6 0 1 1-9.5 10",
};
function box(g,x,y,w,h,r,fill,stroke){
  g.beginPath();g.roundRect(x,y,w,h,r);
  if(fill){g.fillStyle=fill;g.fill();}
  if(stroke){g.lineWidth=2;g.strokeStyle=stroke;g.stroke();}
}
function text(g,str,x,y,size,color=white,align="center",weight=600,max=1150){
  g.fillStyle=color;g.textAlign=align;g.textBaseline="middle";
  g.font=weight+" "+size+"px system-ui, sans-serif";
  g.fillText(str,x,y,max);
}
function icon(g,name,x,y,size,color){
  g.save();g.translate(x,y);g.scale(size/24,size/24);
  g.strokeStyle=g.fillStyle=color;g.lineWidth=1.9;g.lineCap=g.lineJoin="round";
  if(name==="more"){
    for(const dx of [-7,0,7])box(g,dx-1.7,-1.7,3.4,3.4,1.7,color);
  }else{
    if(name==="next")g.scale(-1,1);
    g.translate(-12,-12);
    const path=new Path2D(icons[name==="next"?"skip":name]);
    if(name==="play"||name==="pause")g.fill(path);
    else g.stroke(path);
  }
  g.restore();
  if(name==="skip"||name==="next")text(g,"5",x,y+.08*size,size*.4,color);
}

// Leave every non-shortcut action reachable in settings, even a lone one.
export function morePage(ui) {
  const quick = ui.settings.find(c => c.quick);
  const featured = ui.actions.find(a => a.quick === true);
  const details = [
    ...ui.settings.filter(c => c !== quick),
    ...ui.menu,
    ...ui.actions.filter(a => a !== featured),
  ];
  return { quick, featured, details };
}

// The canvas and ray coordinates stay fixed across pages, even when the card
// expands upwards. Transparent space above it does not catch the pointer.
export class Remote extends Panel {
  drop=.30;
  page="playback";
  axis="scale";
  get editing(){return this.page==="layout"||this.page==="fine";}
  operations=new Map();
  sheet=0;
  get top(){return this.editing||this.expanded?230:372;}
  open(cancelled=false){
    this.page=cancelled?"layout":"playback";
    this.pointers=[];
    this.buttons=[];
    this.last=null;
  }
  inside(p){
    return p && p.x*1200>=20 && p.x*1200<1180 && p.y*800>=this.top && p.y*800<744;
  }
  action(p){
    if(!this.inside(p))return "hide";
    if(!this.target(p))return null;
    const key=super.action(p);
    const request=this.operations.get(key);
    if(request){
      if(request.command.type==="chapter"||request.preview||
        (this.page==="more"&&request.command.type==="select"))this.page="playback";
      return request;
    }
    if(key.startsWith("sheet:")){
      this.sheet=(this.sheet+Number(key.slice(6))+this.pages)%this.pages;
      return null;
    }
    if(key.startsWith("page:")){
      this.page=key.slice(5);
      this.sheet=this.page==="chapters"?this.chapterSheet:0;
      this.buttons=[];
      return null;
    }
    if(key.startsWith("axis:")){
      this.axis=key.slice(5);
      return null;
    }
    if(key==="reset")this.page="layout";
    if(key==="movie")this.page="playback";
    return key;
  }
  paint(player,s,error){
    const {film,displayTime:time}=player;
    const port=film.controls,ui=port.ui,nav=ui.chapterSet;
    const revision=port.revision;
    const index=nav?.items.findLastIndex(c=>time>=c.at)??-1;
    this.chapterSheet=Math.max(0,Math.floor(index/6));
    if(this.page==="chapters"&&!nav)this.open();
    if(this.page==="chapters"&&this.chapterItems!==nav.items)this.sheet=this.chapterSheet;
    this.chapterItems=nav?.items;
    this.expanded=this.page==="chapters"||this.page==="settings"||
      (this.page==="more"&&!!(nav||ui.quick||ui.settings.length||ui.menu.length||ui.actions.length));
    if(film.immersive && (this.editing||this.page==="reset"))this.open();
    const over=this.pointers.map(p=>this.target(p)?.key);
    const t=this.pointers.find(p=>this.target(p)?.key==="seek");
    const seek=t?Math.round(this.seekFraction(t,this.target(t))*film.duration):null;
    const frame=Math.floor(time*(player.scrub?60:2));
    const signature=JSON.stringify([this.page,this.axis,over,seek,frame,!!player.scrub,film.slug,film.view.id,revision,index,this.sheet,s,
      player.repeat,player.volume,player.wanted,!!player.source,error]);
    if(this.last===signature)return;
    this.last=signature;this.version++;this.buttons=[];this.operations.clear();
    const g=this.canvas.getContext("2d"),top=this.top;
    g.clearRect(0,0,1200,800);
    const bg=g.createLinearGradient(0,top,0,744);
    bg.addColorStop(0,"#202837fb");bg.addColorStop(1,"#101622fc");
    box(g,20,top,1160,744-top,54,bg,"#526073");
    const button=(key,x,y,w,h,title="",symbol="",style="plain",size=34)=>{
      this.buttons.push({key,x:x-w/2,y:y-h/2,w,h});
      const hover=over.includes(key), primary=style==="primary", active=style==="active";
      const fill=hover?white:primary?mint:active?"#264a48":style==="soft"?"#303949":null;
      const fg=hover||primary?ink:active?mint:white;
      box(g,x-w/2,y-h/2,w,h,key==="play"?h/2:Math.min(h/2,36),fill,active?mint:null);
      if(symbol){
        const d=title?45:primary?64:50;
        icon(g,symbol,x-(title?size*title.length/2+12:0),y,d,fg);
      }
      if(title)text(g,title,x+(symbol?31:0),y,size,fg,"center",600,w-(symbol?76:28));
    };
    const operation=(command,x,y,w,h,title,selected=false,preview=false)=>{
      const key="control:"+this.operations.size;
      this.operations.set(key,{command,revision,preview});
      button(key,x,y,w,h,title,"",selected?"active":"soft",29);
    };
    const actionButton=(a,x,y,w,h)=>operation(a.command,x,y,w,h,a.label,false,a.role==="preview");
    const cycle=(c,x,y,w)=>{
      const values=c.values??c.tracks;
      const at=values.findIndex(v=>v.id===(c.values?c.selected:c.selected[0]));
      const next=values[(at+1)%values.length].id;
      const command=c.values?{type:"set",track:c.track,choice:c.id,value:next}:
        {type:"select",group:c.id,tracks:[next]};
      operation(command,x,y,w,88,(c.shortLabel??c.label)+"　"+values[at].label);
    };
    const heading=(title,back,extra="")=>{
      const y=top+70;
      button("page:"+back,94,y,100,96,"","back");
      if(this.page==="chapters"&&ui.navigation.length>1){
        const next=ui.navigation[(ui.navigation.indexOf(nav)+1)%ui.navigation.length];
        operation({type:"selectChapterSet",set:next.id},351,y,380,76,title+"　⇄");
      }else text(g,title,166,y,39,white,"left",650,extra?370:590);
      if(extra)text(g,extra,664,y,29,dim,"center",500,530);
      button("hide",1054,y,164,84,"完了","","soft");
    };
    if(this.page==="playback"){
      const busy=player.wanted&&!player.source;
      const hints={mute:player.volume?"消音":"消音を解除","page:more":"その他",resetPosition:"向きはそのまま",back:"5 秒戻る",
        play:player.wanted?"一時停止":time>=film.duration?"もう一度再生":"再生",next:"5 秒進む",hide:"閉じる"};
      const hint=hints[over.find(key=>hints[key])]??(port.picture.tracks.length>1?port.track.label:"");
      const title=error||(busy?"音声を準備中…":film.title);
      const limit=hint&&!error&&!busy?310:610;
      text(g,title,68,442,40,error?"#ffbba9":white,"left",650,limit);
      if(hint&&!error&&!busy){
        const x=92+Math.min(limit,g.measureText(title).width);
        text(g,hint,x,442,32,mint,"left",550,690-x);
      }
      const stamp=player.scrub||seek===null?clock(time)+"  /  "+clock(film.duration):clock(seek)+" に移動";
      text(g,stamp,1000,442,35,player.scrub||seek!==null?mint:dim,"right",550);
      button("hide",1096,442,104,96,"","close");
      this.buttons.push({key:"seek",x:62,y:484,w:1076,h:84});
      const progress=Math.min(1,Math.max(0,time/film.duration))*1076;
      box(g,62,520,1076,12,6,"#4c586a");
      box(g,62,520,progress,12,6,mint);
      for(const item of nav?.items??[]){
        if(item.at>0)box(g,60+1076*item.at/film.duration,520,4,12,1,ink);
      }
      box(g,62+progress-16,510,32,32,16,mint);
      if(t)box(g,t.x*1200-4,502,8,48,4,white);
      button("mute",119,648,110,112,"",player.volume?"sound":"muted",player.volume?"plain":"active");
      button("page:more",251,648,110,112,"","more");
      button("back",434,648,128,126,"","skip");
      button("play",600,648,136,136,"",player.wanted?"pause":"play","primary");
      button("next",766,648,128,126,"","next");
      if(film.immersive)button("resetPosition",998,648,288,106,"立ち位置リセット","","soft",31);
      else button("page:layout",1010,648,250,106,"画面配置","monitor","soft",33);
    }else if(this.page==="more"){
      heading(player.sessionMode==="review"?"その他 · 試写":"その他","playback");
      const {quick,featured,details}=morePage(ui);
      const alt=ui.quick?.tracks.find(track=>!ui.quick.selected.includes(track.id));
      if(featured)actionButton(featured,656,300,472,88);
      // Keep the live controls centred. Reserve the right edge only if a
      // second settings page is actually available.
      const extra=details.length>0;
      const count=Number(!!nav)+Number(!!quick)+Number(!!alt)+Number(extra);
      const width=Math.min(520,Math.floor(1080/Math.max(1,count))-18);
      let slot=0;
      const x=()=>600+(slot++-(count-1)/2)*(width+18);
      if(nav)button("page:chapters",x(),442,width,88,"章一覧","","soft",30);
      if(quick)cycle(quick,x(),442,width);
      if(alt)operation({type:"select",group:ui.quick.id,tracks:[alt.id]},
        x(),442,width,88,alt.actionLabel??alt.label,true);
      if(extra)button("page:settings",x(),442,width,88,"設定","","soft",30);
      button("movie",235,616,344,134,"作品切替","movie","soft");
      button("loop",600,616,344,134,player.repeat?"リピート中":"リピート","loop",player.repeat?"active":"soft");
      button("page:exit",965,616,344,134,"VR を終了","exit","soft");
    }else if(this.page==="chapters"||this.page==="settings"){
      const list=this.page==="chapters";
      const entries=list?nav.items:morePage(ui).details;
      const pages=this.pages=Math.max(1,Math.ceil(entries.length/6));
      this.sheet=Math.min(this.sheet,pages-1);
      heading(list?nav.label:"設定","more",(this.sheet+1)+" / "+pages);
      const offset=this.sheet*6;
      for(const [i,item] of entries.slice(offset,offset+6).entries()){
        const x=327+(i%2)*546,y=390+Math.floor(i/2)*94;
        if(list)operation({type:"chapter",set:nav.id,id:item.id},x,y,520,82,
          clock(item.at)+"　"+item.label,offset+i===index);
        else if(item.command)actionButton(item,x,y,520,82);
        else cycle(item,x,y,520);
      }
      if(pages>1){
        button("sheet:-1",329,676,508,82,"前のページ","","soft",30);
        button("sheet:1",871,676,508,82,"次のページ","","soft",30);
      }
    }else if(this.page==="reset"||this.page==="exit"){
      const exit=this.page==="exit";
      text(g,exit?"VR を終了しますか？":"画面を初期位置に戻しますか？",600,478,43);
      // A second pull at the previous button's position can only cancel.
      button(this.page,331,628,500,124,exit?"VR を終了":"初期位置に戻す","","primary");
      button(exit?"page:more":"page:fine",869,628,500,124,"キャンセル","","soft");
    }else{
      const {dimensions,angle}=measurements(s,film.portrait);
      if(this.page==="layout"){
        heading("画面配置","playback",angle+"　"+label(s,"distance"));
        text(g,"向き",70,418,33,dim,"left");
        text(g,"サイズ",70,532,33,dim,"left");
        for(const [i,[key,[name,pitch]]] of Object.entries(presets).entries()){
          const on=s.pitch===pitch&&!s.yaw&&!s.height&&!s.roll;
          button(key,367+308*i,418,292,96,name,on?"done":"",on?"active":"soft");
        }
        for(const [i,[key,{name,scale,distance}]] of Object.entries(sizes).entries()){
          const on=s.scale===scale&&s.distance===distance;
          button(key,367+308*i,532,292,96,name,on?"done":"",on?"active":"soft");
        }
        button("aim",372,661,620,108,"視線に合わせる","target","primary");
        button("page:fine",924,661,428,108,"微調整","tune","soft");
      }else{
        heading("微調整","layout",dimensions);
        for(const [i,key] of ["scale","distance","height","yaw","pitch","roll"].entries()){
          const name=key==="height"&&s.pitch===90?"前後":key==="height"?"上下":ranges[key][0];
          button("axis:"+key,150+180*i,418,166,94,name,"",key===this.axis?"active":"soft",32);
        }
        const key=this.axis;
        button(key+":-1",237,551,272,110,"","minus","soft");
        text(g,label(s,key),600,551,56);
        button(key+":1",963,551,272,110,"","plus","soft");
        text(g,angle,78,677,32,dim,"left");
        button("page:reset",972,677,316,92,"初期位置","reset");
      }
    }
  }
}
