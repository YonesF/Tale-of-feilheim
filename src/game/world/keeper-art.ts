/** T-115. Native pixels, 16 poses per second. Origin at the keeper's feet, work to the right. */
import { HAVENS, services, type Counter } from './havens.ts';

const ink='#100e1c', deep='#24192a', brass='#ba703b', gold='#ffcb68', ivory='#fff1bd';
const steel='#70738b', silver='#c6d1d9', oak='#764030';
const skin=[
  ['#96432f','#f39465','#ffcc91'], ['#6b3536','#b86549','#eda473'],
  ['#a45555','#e69481','#ffddaf'], ['#583046','#97504b','#d58460'],
];
// Hair shadow, hair, rim. Rows follow the town order, columns follow services.
const hair=[
  ['#662133','#ba4232','#ff9152'],['#552337','#9d3823','#fa7c33'],['#584659','#988079','#dfca99'],['#655278','#ddd0bb','#fff5d7'],
  ['#18172a','#373252','#70718f'],['#3a3450','#818493','#d6ece1'],['#602939','#a84743','#e58958'],['#493149','#8d6857','#ceb086'],
  ['#584069','#b6a2de','#fff0fc'],['#161933','#38345c','#7171a0'],['#7d432b','#d78131','#ffde73'],['#443159','#9462a9','#edbfea'],
  ['#65213a','#c8503d','#ffb068'],['#5b2937','#a55029','#ffb452'],['#4f3647','#97817a','#f3d691'],['#352137','#98705a','#ffe5a0'],
];
const cloth=[
  ['#491c30','#932d35','#e8583e'],['#46212b','#834429','#d76e31'],['#183235','#336050','#9baf60'],['#342445','#684470','#be80a6'],
  ['#153042','#21546a','#5bb9ae'],['#1c263f','#275459','#519486'],['#0a3842','#137981','#52d6b8'],['#303140','#535470','#9996a0'],
  ['#372450','#62419a','#ab89fc'],['#2c213d','#433564','#8871b6'],['#471f43','#9c375b','#f57681'],['#1e2457','#404f99','#8d9cfc'],
  ['#522434','#9b3945','#f7975f'],['#3a1e2e','#763334','#c77043'],['#553049','#873c53','#d27e69'],['#42253a','#814359','#da8974'],
];
const sparks=['#ff8738','#62ffce','#c2a1ff','#ffce50'];
const rates=[16,15,18,14];
const cycle=64;
const clamp=(x:number)=>Math.max(0,Math.min(1,x));

/** Wrist and head centre keys. The downstroke is brief, with a two-frame hold at contact. */
const swing=[
  [0, 7,18,15,12], [4, 7,10,10,1], [8,3,6,0,-4], [10,4,6,3,-4],
  [11,8,9,15,2], [12,9,14,18,11], [14,9,14,18,11],
  [16,9,14,17,8], [20,7,18,15,12],
];
export function hammer(frame:number){
  const t=frame<40?frame%20:0;
  const j=swing.findIndex(row=>row[0]>t);
  const a=swing[j-1],b=swing[j],u=(t-a[0])/(b[0]-a[0]);
  const key=(k:number)=>Math.round(a[k]+u*(b[k]-a[k]));
  return {wristX:key(1),wristY:key(2),headX:key(3),headY:key(4),age:frame>=32?frame-32:frame-12};
}

function paint(g:CanvasRenderingContext2D,room:Counter,f:number,lookLeft:boolean){
  const n=HAVENS.indexOf(room.home),role=services.indexOf(room.service),id=n*4+role;
  const [dark,dye,trim]=cloth[id], [root,lock,rim]=hair[id];
  const [shade,face,cheek]=skin[[0,1,0,2,3,0,1,3,2,3,1,2,0,1,0,3][id]];
  const hot=sparks[n],smith=role===1;
  const breathe=Math.round(Math.sin(f*Math.PI/16)*.65);
  const glance=f>=48&&f<=60,blink=f===46||f===61;
  const hit=hammer(f);
  const dip=smith&&hit.age>=0&&hit.age<4?2:role===0&&f>=29&&f<34?1:0;
  const lean=dip+(glance&&lookLeft?-1:0);
  const bob=breathe+dip;
  const r=(x:number,y:number,w:number,h:number,c:string)=>{
    g.fillStyle=c;g.fillRect(Math.round(x),Math.round(y),w,h);
  };
  function line(x:number,y:number,a:number,b:number,c:string,w=1){
    const m=Math.max(Math.abs(a-x),Math.abs(b-y),1);
    for(let i=0;i<=m;i++)r(x+(a-x)*i/m,y+(b-y)*i/m,w,w,c);
  }
  function flash(x:number,y:number,k:number,c:string){
    r(x-k,y,k*2+1,1,c);r(x,y-k,1,k*2+1,c);r(x,y,1,1,ivory);
  }
  function arm(x:number,y:number){
    const ex=Math.round((x-4+lean)/2),ey=Math.round((y+18+bob)/2)+2;
    for(const [w,color] of [[5,ink],[3,smith?face:dye]] as const){
      const d=(w-1)/2;
      line(-4+lean-d,17+bob-d,ex-d,ey-d,color,w);
      line(ex-d,ey-d,x-d,y-d,color,w);
    }
    r(ex-1,ey-1,3,1,smith?cheek:trim);
    r(x-2,y-2,4,4,oak);r(x-2,y-2,3,1,gold);r(x,y-1,3,3,face);r(x,y-1,2,1,cheek);
  }
  function desk(x:number,y:number,w:number){
    r(x,y,w,32-y,ink);r(x+2,y+1,w-4,29-y,oak);
    for(let j=4;j<w-3;j+=4)r(x+j,y+3,2,27-y,deep);
    r(x-1,y,w+2,2,brass);r(x,y,w,1,gold);
    r(x+2,y+4,2,2,gold);
  }
  // Boots, split cloak, belt, buckle and trade-specific shoulders.
  r(-10,30,21,2,'#0a0814a0');
  for(const d of [-1,1]){
    const x=d*(smith?5:3);
    r(x-2,24,5,8,ink);r(x,30,4,2,ink);r(x-1,26,3,3,oak);r(x,29,3,1,brass);
  }
  const tail=role===3?30:smith?26:28;
  for(let y=15;y<tail;y++){
    const w=5+Math.floor((y-15)/4);
    r(-w-1,y,w*2+2,1,ink);r(-w,y,w*2,1,dark);
    r(-w+1,y,3,1,dye);r(2,y,w-2,1,dye);
    if(y===tail-2)r(-w,y,w*2,1,role===3?gold:trim);
  }
  const w=smith?8:6;
  r(lean-w,14+bob,2*w+1,8,ink);r(lean-w+1,15+bob,2*w-1,6,dye);
  r(lean-2,15+bob,6,7,dark);r(lean+2,16+bob,1,5,trim);
  r(-5,21,12,3,deep);r(0,21,3,3,gold);r(1,22,1,1,oak);
  if(smith){
    r(-3,16+bob,8,11,oak);r(-3,17+bob,1,9,brass);r(3,17+bob,1,9,brass);
    r(-2,21,6,2,deep);r(1,21,2,2,gold);r(5,16+bob,3,5,shade);
  }else if(role===0){
    r(-7,14+bob,6,4,steel);r(-7,14+bob,5,1,silver);r(-7,17+bob,6,1,gold);
    r(-5,23,3,4,steel);r(-5,23,3,1,ivory);
  }else if(role===2){
    r(-6,22,5,5,oak);r(-6,22,5,1,gold);r(-4,24,1,1,gold);
  }else{
    for(const d of [-1,1])line(3*d,15+bob,5*d,28,brass);
    flash(1,18+bob,2,hot);
  }
  // The head turns separately from the work hand. Keep hair, masks and headwear in local space.
  g.save();g.translate(lean,13+bob);if(glance&&lookLeft)g.scale(-1,1);
  r(-5,-10,10,11,ink);r(-4,-11,7,1,ink);r(-4,-9,9,8,root);
  r(-2,-7,7,7,shade);r(0,-7,5,6,face);r(5,-5,1,3,face);r(4,-4,1,1,cheek);
  r(-3,-8,4,7,lock);r(-4,-8,2,5,rim);r(-1,-5,2,2,face);
  r(1,-6,4,1,root);r(3,-5,1,blink?1:2,blink?shade:ink);r(1,-2,2,1,shade);
  r(-5,0,10,2,trim);r(-5,1,7,1,dye);r(3,1,2,2,gold);
  switch(id){
    case 0: case 12: // Hilda, a plait and a ceremonial mantle at the Vigil.
      for(let i=0;i<5;i++){
        const x=-6-i%2;
        r(x,-5+i*2,3,3,root);r(x,-5+i*2,2,2,lock);r(x,-5+i*2,1,1,rim);
      }
      r(-6,5,2,2,gold);r(-5,-10,9,3,lock);r(-4,-10,6,1,rim);
      r(-3,-8,8,1,gold);
      if(n===3){for(let i=-4;i<=4;i+=4)r(i,-13,1,5,gold);flash(0,-9,2,ivory);}
      else r(-4,-9,2,2,brass);
      break;
    case 1: case 13: // Brand's ginger beard and iron goggles.
      r(-4,-10,8,3,face);r(-3,-11,6,1,cheek);r(-5,-9,10,2,deep);
      for(const x of [0,4]){r(x-1,-10,4,4,brass);r(x,-9,2,2,n===3?gold:steel);r(x,-9,1,1,ivory);}
      r(0,-3,6,5,root);r(1,-2,4,6,lock);r(3,-1,1,4,rim);
      if(n===3){r(-6,-7,3,6,gold);r(-7,-5,2,4,ivory);}
      break;
    case 2: case 14: // Orri's floppy hat, plume and moustache.
      r(-7,-9,11,3,dye);r(-5,-12,7,4,trim);r(-8,-8,15,2,ink);
      r(-5,-9,11,1,gold);line(-5,-9,-9,-13,n===3?gold:ivory,2);
      r(0,-3,7,2,rim);r(-1,-1,3,2,lock);
      if(n===3)r(-6,-6,3,6,brass);
      break;
    case 3: case 7: case 11: case 15: {
      // The order's veils range from linen to the Witness's closed sun mask.
      const veil=[rim,trim,dye,ivory][n];
      r(-4,-12,7,4,veil);r(-6,-9,5,10,veil);r(-7,-4,3,8,dye);
      line(-2,-11,5,-8,veil,2);r(-5,-8,2,7,trim);
      if(n===0){r(-5,-10,9,2,ivory);r(-4,-8,1,9,ivory);}
      if(n===1){r(1,-2,5,4,lock);r(2,-2,2,5,rim);r(-4,-11,8,2,brass);}
      if(n===2){line(-6,-8,-10,-13,trim,2);flash(1,-9,3,hot);r(-4,0,2,4,rim);}
      if(n===3){r(0,-8,6,8,gold);r(1,-5,5,1,ink);r(3,-7,1,7,ivory);ringHalo();}
      break;
    }
    case 4: // Mara's sea captain cap.
      r(-6,-11,11,4,dye);r(-6,-10,12,1,trim);r(-4,-8,11,2,ink);flash(2,-10,2,gold);
      r(-5,-4,3,7,root);r(-2,-2,1,2,gold);
      break;
    case 5:
      r(-4,-11,7,4,lock);r(-5,-9,10,2,dye);r(0,-3,6,5,lock);
      r(1,0,4,5,rim);r(1,2,4,1,brass);r(1,-6,3,2,ink);
      break;
    case 6:
      r(-6,-10,10,4,trim);r(-5,-12,7,3,dye);r(-6,-8,12,1,gold);
      r(-6,-4,3,8,lock);flash(-2,-2,2,gold);break;
    case 8:
      r(-6,-10,9,3,rim);r(-6,-8,3,13,lock);r(-5,-7,1,11,rim);
      line(-5,-11,0,-7,gold);line(0,-7,4,-10,gold);flash(0,-8,2,hot);break;
    case 9:
      r(-5,-12,5,4,root);r(-5,-10,6,1,trim);r(-5,-8,10,2,steel);
      r(1,-6,5,3,deep);r(2,-5,4,1,hot);r(-3,-5,2,4,brass);break;
    case 10:
      r(-6,-10,10,4,lock);r(-4,-11,7,2,rim);r(-5,-8,11,1,brass);
      r(-7,-6,3,5,lock);r(1,-5,5,2,steel);r(2,-5,2,1,ivory);break;
  }
  function ringHalo(){
    for(let i=0;i<24;i++)r(-1+8*Math.cos(i*Math.PI/12),-6+8*Math.sin(i*Math.PI/12),1,1,gold);
  }
  g.restore();

  if(smith){
    const {wristX:x,wristY:y,headX:h,headY:k,age}=hit;
    // Tongs stay on the billet through the backswing.
    line(6,20,16,15,ink,2);line(6,19,16,15,steel);
    r(5,18,4,3,oak);r(6,18,3,1,gold);
    arm(x,y);
    line(x-1,y+1,h,k,ink,3);line(x,y+1,h,k,brass);
    // The hammer face stays perpendicular to the haft throughout the swing.
    const angle=Math.atan2(k-y,h-x);
    const dx=Math.round(-3*Math.sin(angle)),dy=Math.round(3*Math.cos(angle));
    for(const [width,c] of [[5,ink],[3,steel]] as const){
      const offset=width>>1;
      line(h-dx-offset,k-dy-offset,h+dx-offset,k+dy-offset,c,width);
    }
    line(h-dx-1,k-dy-1,h+dx-1,k+dy-1,silver);
    r(h-1,k-1,3,3,brass);r(h,k-1,1,2,gold);
    if(age===-1||age===19){
      line(10,-3,16,0,hot);line(16,0,19,5,hot);
    }
    if(age>=0&&age<8){
      if(age<2)flash(18,15,3,hot);
      for(let i=0;i<10;i++){
        const u=age*.125;
        const a=18+u*(i*3-9),b=15-u*(11+(i*13)%15)+17*u*u;
        if(b<16)r(a,b,i%3===0?2:1,1,i%3?hot:ivory);
      }
    }
  }else if(role===0){
    desk(9,21,32);
    r(11,19,19,2,gold);r(12,18,17,2,ivory);r(21,18,5,1,brass);
    if(f<22){
      const x=12+Math.floor(f/5),y=17-(f%5<2?1:0);
      arm(x-4,y-2);line(x-5,y-6,x,y+1,ink);
      line(x-7,y-10,x-3,y-5,silver,2);line(x-6,y-10,x-4,y-7,ivory);
      r(12,18,x-11,1,oak);
    }else{
      // Lift, press, leave a red wax seal.
      const y=f<30?14-Math.round(6*clamp((f-22)/5)):f<34?15:15-Math.round(5*clamp((f-34)/4));
      if(f>=30){r(13,18,5,2,'#d63629');r(14,17,3,1,'#ff7141');}
      if(f<43){
        arm(10,y);r(13,y-3,4,5,oak);r(12,y+1,6,2,gold);r(13,y-3,4,1,brass);
      }else arm(4,20+bob);
    }
    r(32,14,6,7,deep);r(33,14,4,1,gold);
  }else if(role===2){
    desk(10,23,17);
    const u=clamp((f-9)/16),lift=Math.round(5*Math.sin(Math.PI*u));
    const y=f<9?19-Math.floor(f/2):f<25?15+Math.round(4*u):19;
    if(f<32){
      arm(8+lift,y);
      const cy=Math.round(y-3-40*u*(1-u));
      r(9+lift,cy-2,5,6,ink);r(10+lift,cy-1,3,4,brass);
      r(10+lift,cy,3,2,gold);r(11+lift,cy-1,1,1,ivory);
      if(f%5===0)flash(11+lift,cy,2,ivory);
    }else{
      arm(6,18+bob);r(12,20,4,3,brass);r(12,20,4,1,gold);
    }
    for(let j=0;j<3;j++){r(18,17+j*2,6,2,brass);r(18,17+j*2,5,1,gold);}
  }else{
    // The spine stays fixed while the page curls across it.
    desk(9,22,20);
    const u=clamp((f-15)/18),x=14+Math.round(6*Math.cos(Math.PI*u));
    const y=17-Math.round(8*Math.sin(Math.PI*u));
    const reach=clamp((f-9)/6)*clamp((40-f)/7);
    arm(Math.round(5+reach*(Math.min(x-2,12)-5)),Math.round(19+bob+reach*(y-18)));
    r(7,20,19,2,oak);r(8,17,17,3,gold);r(8,16,17,2,ivory);
    r(14,16,1,5,brass);r(12,19,2,6,dye);
    r(9,17,4,1,brass);r(16,17,7,1,brass);
    r(17,19,5,1,oak);
    if(u>0&&u<1){
      line(14,16,x,y,ivory,2);line(14,17,x,y+1,brass);
      r(Math.min(12,x-1),y,3,2,face);
      if(n===2||n===3)flash(16,4+Math.floor(u*3),2,hot);
    }
  }
}

// Lazy raster cache for the current keeper only, including the short glance at the visitor.
let current:Counter|undefined;
const frames=new Map<number,HTMLCanvasElement>();
export function drawKeeper(g:CanvasRenderingContext2D,room:Counter,x:number,y:number,time:number,left:boolean){
  if(current!==room){frames.clear();current=room;}
  const f=Math.floor(time*rates[HAVENS.indexOf(room.home)])%cycle;
  const key=f+(left&&f>=48&&f<=60?cycle:0);
  let tile=frames.get(key);
  if(!tile){
    tile=document.createElement('canvas');
    tile.width=72;tile.height=56;
    const ctx=tile.getContext('2d')!;
    ctx.translate(16,20);
    paint(ctx,room,f,left);
    frames.set(key,tile);
  }
  g.drawImage(tile,Math.round(x)-16,Math.round(y)-52);
}
