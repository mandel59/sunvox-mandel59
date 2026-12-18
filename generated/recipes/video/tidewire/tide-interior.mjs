import {at,sides,noise,fract,loop,lighting,ink,night,plum,violet,iris,rose,pink,peach,gold,cream} from "./tide-model.mjs";

const {PI,sin,cos}=Math;
const partition=1.46;

export function interior(scene,t,day,behindCab){
  scene.beginInterior();
  const {box,bar,group,place,label,shapes}=scene;
  const {drum,bolt,globe,panel}=shapes;
  const {lamp,star}=lighting(scene);

  // Local +Z faces the viewer. The bevel and gasket frame a transparent
  // plane; every visible object on the other side has its own depth.
  function pane(x,y,z,w,h){
    place(shapes.sash,x,y,z,w/1.035,h/.556,.63,ink,18);
    place(shapes.plaque,x,y,z-.018,w,h,1,night,35);
  }

  // A strap pivots around the roof rail. Both leather leaves, the clamped
  // ferrule and the moulded grip move together; nothing faces the camera.
  function handhold(x,s,length,phase){
    const angle=t*2.5+phase;
    const twist=12*sin(x*2.1+s)+7*sin(angle*.49);
    const hinge=at(x,.958,s*.895).rotateSelf(3.7*cos(angle+.46*s),twist,4.3*sin(angle)+1.65*sin(.73*angle));
    place(drum,x,.958,s*.895,.034,.026,.034,plum,24,[0,0,90]);
    for(const k of sides)place(bolt,x+.03*k,.958,s*.895,.029,.006,.029,peach,24,[0,0,90]);
    group(hinge,()=>{
      const bottom=-length;
      for(const k of sides){
        place(shapes.strap,0,bottom/2,.014*k,.0157,length/2,.0035,night,28,[-k*1.42,0,0]);
        place(bolt,0,bottom+.028,k*.023,.005,.008,.005,gold,24,[90,0,0]);
      }
      place(shapes.panel,0,bottom,.0,.027,.027,.023,ink,24);
      place(drum,0,bottom-.015,0,.018,.031,.018,iris,24,[0,0,90]);
      for(const k of sides)place(bolt,.031*k,bottom-.015,0,.012,.004,.012,peach,24,[0,0,90]);
      place(shapes.grip,0,bottom-.091,0,.081,.081,.094,ink,29);
    });
  }
  // A pair of sliding doors. The glass is an opening onto the same
  // scenery as the adjacent windows, with a small specular reflection.
  function boardingDoors(x,s,z){
    group(at(x,0,s*z,s>0?180:0),()=>{
      for(const k of sides){
        const u=.433*k;
        box(k*1.025,0,0,.338,2.34,.148,night);
        box(k*.879,-.069,.086,.068,2.18,.081,iris,24);
        box(u,.782,.073,.847,.515,.093,plum,36);
        box(u,-.788,.073,.847,.738,.093,plum,36);
        for(const side of sides)box(u+side*.379,.035,.073,.094,1.18,.093,plum,36);
        pane(u,.044,.099,.336,.48);
        box(u,-.576,.129,.844,.064,.022,rose);
        box(u,-.518,.132,.842,.018,.021,peach);
        box(.033*k,-.064,.135,.041,2.17,.03,ink);
        box(u,-1.061,.133,.827,.136,.024,ink,24);
        lamp(k*.08,.79,.13,.052,.052,.021,peach);
      }
      box(0,.98,.032,1.947,.163,.242,night,24);
      box(0,-1.2,.119,1.823,.067,.317,iris,24);
      lamp(0,-1.157,.197,1.78,.01,.031,gold);
    });
  }
  function carriage(){
    const z=1.292,rows=behindCab?2:3,span=2.4*(rows+.5);
    box(0,-1.314,0,2*span+.18,.176,2.684,night,30);
    box(0,1.241,0,2*span+.18,.193,2.694,plum,31);
    for(const s of sides){
      box(0,-.93,s*z,2*span+.18,.682,.131,ink);
      box(0,.907,s*z,2*span+.18,.644,.131,night);
      // Window rails are interrupted at the boarding doors.
      place(drum,0,.958,s*.895,.016,span+.04,.016,iris,24,[0,0,90]);
      for(const lane of [.717,.754,.791])
        place(drum,0,.761,s*lane,.009,span-.043,.009,iris,24,[0,0,90]);
      for(let i=-rows;i<=rows;i++){
        const x=i*2.4;
        box(x+1.2,0,s*z,.201,2.376,.149,night);
        place(drum,x+1.2,-.142,s*.874,.017,1.099,.017,night,24);
        for(const y of [-.705,.78,.95])place(bolt,x+1.2,y,s*.874,.029,.036,.029,rose,24);
        if(s===1)box(x+1.2,1.112,0,.073,.084,2.58,night,24);
        place(shapes.panel,x,1.116,s*.431,1.137,.041,.128,ink,24);
        for(const k of sides)place(drum,x,1.076,s*.431+k*.046,.025,1.059,.025,cream,1,[0,0,90]);
        box(x,1.091,s*.751,2.328,.052,.207,night,31);
        const doors=behindCab?i===-1||i===2:Math.abs(i)===2;
        if(doors){
          boardingDoors(x,s,z);
          continue;
        }
        place(shapes.sash,x,0,s*z,1,1,-s,ink,18);
        box(x,-.655,s*1.16,2.395,.063,.181,plum,24);
        box(x,-1.024,s*1.038,2.39,.32,.363,ink,31);
        lamp(x,-1.156,s*.851,2.38,.018,.018,rose);
        // Four individually piped seat pads per bay and the cushion backs.
        for(let j=0;j<4;j++){
          const u=x+(j-1.5)*.591;
          place(shapes.seat,u,-.812,s*.968,.291,.073,.226,plum,32);
          place(shapes.seat,u,-.659,s*1.142,.287,.116,.064,violet,32,[-s*8,0,0]);
          box(u,-.849,s*.747,.526,.009,.017,rose,24);
        }
        // Rack rods and cantilever brackets.
        box(x+1.17,.757,s*.955,.047,.042,.526,rose,24);
        bar([x+1.17,.763,s*.741],[x+1.17,1.116,s*.976],.037,night,24);
        box(x+1.17,.993,s*.881,.05,.263,.057,plum,24);
        for(let k=0;k<12;k++)box(x-1.082+.197*k,.769,s*.976,.012,.015,.422,night,24);
        for(const k of [-.762,-.456,.735]){
          handhold(x+k,s,k===-.456?.51:.56+.013*sin(i+k),x*.314+k*.68);
        }
      }
      // A recessed gangway in each end wall with sliding doors and handle.
      if(!behindCab||s>0)group(at(s*(span-.075),0,0,-s*90),()=>{
        box(0,0,-.076,2.689,2.49,.16,night);
        box(0,-.069,.04,1.396,2.31,.1,ink,24);
        for(const k of sides){
          place(shapes.panel,k*.312,-.073,.087,.306,1.083,.049,plum,31);
          place(shapes.glass,k*.307,.136,.149,.216,.441,.037,gold,15);
          lamp(k*.307,-.506,.149,.591,.03,.014,rose);
          place(drum,k*.081,-.467,.19,.013,.156,.013,peach,24);
          box(k*.084,-.467,.158,.028,.321,.062,iris);
          for(const y of [-.602,-.333])box(k*.081,y,.189,.037,.043,.057,night);
        }
        lamp(0,1.059,.13,1.196,.053,.041,peach);
        box(0,-1.182,.167,1.341,.063,.24,iris,24);
        label([8,9],0,.828,.149,.224,.337,cream);
      });
      if(behindCab)continue;
      for(let i=0;i<230;i++){
        const x=loop(noise(i+215)*5,5),y=loop(noise(i)*1.105-(day?0:.014*t*noise(i+9)),1.095);
        if(Math.abs(loop(x,2.4))>1.03)continue;
        const r=.002+.016*noise(i+11)**4;
        if(t>106&&noise(i)>.44){
          const v=fract(t*1.5-i*.63);
          star(x,y,s*1.31,.005+.021*sin(v*PI),cream);
        }else place(globe,x,y,s*1.31,r,r*(1+.14*sin(i+t*2)),.006,pink,6);
      }
    }
  }

  function bulkhead(){
    // Central crew door and two windows, looking into the passenger saloon.
    // Keep solid panels outside the openings, including at the jambs.
    group(at(0,0,partition,180),()=>{
      box(0,.917,0,2.72,.55,.143,night,36);
      box(0,-.824,0,2.72,.789,.149,plum,36);
      box(0,1.041,.093,2.628,.138,.134,ink,24);
      box(0,-1.122,.088,2.625,.133,.074,ink,24);
      for(const s of sides){
        box(s*1.289,.07,0,.134,2.34,.18,night,36);
        box(s*.527,0,0,.16,2.35,.178,night,36);
        pane(s*.912,.104,.045,.323,.538);
        box(s*.917,-.46,.102,.648,.062,.13,ink,24);
        box(s*.892,-.704,.087,.686,.078,.029,iris,36);
        box(s*.896,-.638,.087,.682,.018,.028,peach);
        // Flush service cabinet, louvres and fasteners.
        place(panel,s*.909,-.911,.092,.272,.117,.02,ink,36);
        for(let j=0;j<5;j++)box(s*.909,-.979+j*.034,.119,.422,.012,.026,plum,24);
        for(const k of sides)place(bolt,s*.909+k*.243,-.916,.114,.011,.007,.011,peach,24,[90,0,0]);
        box(s*.479,-.064,.117,.063,2.151,.089,ink,24);
        box(s*.428,-.07,.094,.066,2.126,.073,iris,36);
        box(s*.397,-.06,.137,.01,2.054,.019,peach,24);
        box(s*.528,.827,.129,.042,.285,.076,iris,24);
      }
      box(0,.805,.102,.839,.326,.073,violet,36);
      box(0,-.772,.102,.849,.694,.073,violet,36);
      pane(0,.105,.126,.395,.537);
      box(0,.984,.121,1.093,.086,.131,ink,24);
      lamp(0,.943,.185,.866,.019,.025,peach);
      // Destination plate, brass latch, kick plate and threshold.
      place(panel,0,.794,.147,.309,.108,.021,ink,36);
      label([8,9],0,.787,.171,.153,.218,cream);
      for(const s of sides)place(bolt,.26*s,.794,.173,.011,.005,.011,peach,24,[90,0,0]);
      place(panel,0,-.761,.146,.312,.199,.014,plum,36);
      box(0,-1.062,.144,.824,.118,.029,ink,24);
      box(0,-1.149,.152,1.008,.041,.209,iris,24);
      place(drum,.301,-.612,.192,.018,.122,.018,peach,24);
      for(const y of [-.728,-.496])place(bolt,.301,y,.159,.033,.051,.033,night,24,[90,0,0]);
      for(const y of [-.68,.48])place(drum,-.451,y,.161,.022,.076,.022,peach,24);
      // Small illuminated route strips flank the destination plate.
      for(const s of sides){
        place(panel,.896*s,.795,.086,.267,.072,.015,ink,36);
        box(.896*s,.797,.104,.429,.008,.012,iris);
        for(let j=-2;j<=2;j++)place(bolt,.896*s+.09*j,.797,.118,.017,.009,.017,j===0?gold:rose,1,[90,0,0]);
      }
    });
  }

  function cab(){
    const center=.104,halfWidth=1.309;
    box(0,-1.256,center,2.69,.182,2.745,night,30);
    box(0,1.206,center,2.69,.152,2.745,plum,36);
    // Ceiling fittings and recessed ventilation grille.
    for(let j=-1;j<=1;j++){
      place(panel,0,1.112,center+.83*j,.319,.029,.387,ink,31);
      for(const s of sides)box(0,1.099,center+.83*j+s*.39,2.595,.047,.046,night,24);
    }
    for(const s of sides){
      place(panel,s*.764,1.076,center,.131,.047,1.128,ink,36);
      for(const k of sides)
        place(drum,s*.764+.051*k,1.024,center,.027,1.016,.027,peach,1,[90,0,0]);
      box(s*1.188,1.011,center,.248,.224,2.664,night,36);
      box(s*.58,-1.16,center,.022,.013,2.657,iris,24);

      // A large sliding window over a recessed panel on either side.
      group(at(s*halfWidth,0,center,-90*s),()=>{
        box(0,.931,0,2.716,.454,.143,plum,36);
        box(0,-.855,0,2.715,.741,.151,night,36);
        for(const k of sides)box(k*1.233,.042,0,.257,2.362,.157,night,36);
        pane(0,.109,.032,1.12,.604);
        box(.45*s,.111,.063,.049,1.22,.058,night,24);
        box(.455*s,.111,.096,.017,1.197,.016,iris,24);
        box(.383*s,-.289,.123,.132,.047,.048,peach,24);
        box(0,-.535,.106,2.31,.071,.217,plum,24);
        box(0,-.503,.206,2.292,.014,.024,rose);
        box(0,-1.093,.116,2.324,.133,.116,ink,24);
        place(panel,0,-.794,.083,1.064,.16,.024,plum,36);
        place(drum,1.133*s,.053,.213,.019,.446,.019,peach,24);
        for(const y of [-.374,.478])box(1.133*s,y,.146,.063,.043,.143,iris,24);
      });
    }
    bulkhead();
    windscreen();
    dashboard();
    // Rotate the same carriage as the opening shot. Its aisle runs down
    // +Z, starting at the partition and ending at a closed gangway.
    group(at(0,0,partition+6,-90),carriage);
  }
  function windscreen(){
    box(0,1.002,-1.209,2.703,.385,.182,night,36);
    for(const s of sides){
      box(1.234*s,.009,-1.209,.224,2.297,.181,night,36);
      box(1.116*s,.012,-1.107,.044,1.748,.06,iris,24);
    }
    box(0,-.978,-1.216,2.701,.553,.145,night,36);
    // Keep the forward composition clear; the sill and visor are seen
    // from the sides or when the viewer looks up or down.
    place(shapes.sash,0,.055,-1.163,1.091,1.371,.87,ink,18);
    place(drum,0,.896,-1.048,.071,1.088,.071,plum,36,[0,0,90]);
    box(0,.802,-1.021,2.143,.073,.045,night,24);
    box(0,.772,-.984,2.14,.012,.026,rose);
  }
  function dashboard(){
    // A sloping instrument bank. The centre dial follows the line speed.
    box(0,-1.016,-.909,2.378,.411,.509,ink,36);
    place(panel,0,-.85,-.847,1.2,.059,.371,plum,36);
    box(0,-.844,-.472,2.371,.024,.027,rose,24);
    group(at(0,-.719,-.922).rotateSelf(-32,0,0),()=>{
      place(panel,0,0,0,.595,.155,.072,ink,36);
      place(panel,0,0,.068,.574,.136,.018,plum,36);
      for(let j=-1;j<=1;j++){
        const r=j===0?.12:.087,x=.224*j;
        place(drum,x,0,.099,r,.016,r,ink,24,[90,0,0]);
        place(drum,x,0,.117,r*.91,.006,r*.91,ink,37,[90,0,0]);
        place(shapes.ring,x,0,.115,.966*r,.966*r,.041,iris,24);
        const speed=t>=44&&t<68?8:24;
        const reading=j===0?speed*3.6/100:.48+.19*j+.029*sin(t*1.83+j);
        const a=(230-280*reading)*PI/180;
        bar([x,0,.127],[x+.8*r*cos(a),.8*r*sin(a),.127],.005,rose,1);
        place(drum,x,0,.129,.012,.006,.012,gold,1,[90,0,0]);
      }
      for(const s of sides){
        for(let i=0;i<3;i++){
          const x=s*(.381+i*.064);
          lamp(x,.071,.094,.041,.024,.013,i===1?peach:rose);
          for(const y of [-.011,-.072]){
            place(bolt,x,y,.09,.022,.011,.022,night,24,[90,0,0]);
            place(bolt,x,y,.111,.014,.017,.014,i===1?iris:peach,24,[90,0,0]);
          }
        }
      }
    });
    for(const s of sides){
      const x=s*.741;
      place(drum,x,-.772,-.714,.127,.042,.127,ink,24);
      place(drum,x,-.721,-.714,.107,.016,.107,iris,36);
      place(drum,x,-.682,-.714,.047,.039,.047,peach,24);
      bar([x,-.649,-.714],[x-s*.18,-.603,-.594],.043,iris,24);
      place(drum,x-s*.18,-.551,-.594,.042,.081,.042,night,29);
      place(drum,x-s*.18,-.468,-.594,.038,.008,.038,rose,24);
      for(let j=0;j<5;j++){
        box(s*.996,-.792,-.936+j*.089,.142,.045,.052,night,36);
        lamp(s*.996,-.763,-.936+j*.089,.096,.014,.024,j===3?rose:gold);
      }
    }
    // Flush footwell and ribbed tread plates.
    for(const s of sides){
      place(panel,s*.267,-1.148,-.244,.203,.02,.197,ink,36);
      for(let j=-4;j<=4;j++)box(s*.267,-1.128,-.244+.039*j,.348,.008,.012,plum,24);
    }
  }
  if(behindCab)cab();
  else carriage();
}
