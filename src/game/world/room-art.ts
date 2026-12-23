/** Gate-town interiors, T-114. Paint masonry and furniture once, light moving details separately. */
import type { Counter } from './havens.ts';
import { finework } from './haven-art.ts';
import { SCENERY } from '../../generated/scenery.ts';
import { flutter, type Firelight, type Tone } from './firelight.ts';

interface Flame { x:number; y:number; size:number; color:string }
function furnish(room:Counter, count:number) {
  const canvas=document.createElement('canvas');
  canvas.width=416;
  canvas.height=240;
  const g=canvas.getContext('2d')!;
  const {n,night,dusk,haze,near,tile,lit,shine,gem,rand,rect,line,oval,halo,ring,star,
    beam,post,lamp,cloth,door,crest,ink,shadow,stone,edge,gold,light,oak}=finework(g,room.home);
  const {service}=room;
  const flames:Flame[]=[];
  const amber='#ff8b31';
  function fire(x:number,y:number,size=4,color=amber){
    halo(x,y,size*4,color);
    flames.push({x,y,size,color});
  }
  function candles(x:number,y:number,num:number){
    for(let i=0;i<num;i++){
      const h=4+rand(8);
      rect(x+i*5-1,y-h,3,h,light);
      rect(x+i*5+1,y-h,1,h,oak);
      fire(x+i*5,y-h-1,3);
    }
  }
  function chain(x:number,top:number,end:number){
    for(let y=top;y<end;y+=5){
      rect(x-1,y,3,5,ink);rect(x,y,1,3,edge);rect(x+1,y+2,1,2,gold);
    }
  }
  function window(x:number,bottom:number,r:number,height:number){
    const y=bottom-height;
    // Pointed openings with a glimpse of the district outside.
    const glass=g.createLinearGradient(0,y-r,0,bottom);
    glass.addColorStop(0,night);glass.addColorStop(.5,dusk);glass.addColorStop(1,haze);
    for(let j=-r;j<height;j++){
      const w=j<0?Math.round(Math.sqrt((j+r)*r)):r;
      rect(x-w-5,y+j,2*w+11,1,ink);
      rect(x-w-3,y+j,2*w+7,1,j%8===0?shadow:stone);
      rect(x-w-1,y+j,2*w+3,1,gold);
      g.fillStyle=glass;g.fillRect(x-w,y+j,2*w+1,1);
    }
    for(let i=0;i<24;i++)rect(x-r+rand(2*r),y+rand(height),1,1,shine);
    if(n===0){
      for(let i=-r+4;i<=r-4;i+=7){
        const h=8+rand(16);
        for(let k=0;k<h;k++)rect(x+i-k/5,bottom-h+k,1+k*.39,1,near);
      }
    }else if(n===1){
      rect(x-r,bottom-14,2*r+1,14,near);
      for(let i=0;i<22;i++)rect(x-r+rand(2*r-4),bottom-1-rand(13),4,1,i%3?lit:gem);
    }else if(n===2){
      star(x+5,y+9,4,shine);ring(x,y+12,r-2,5,gem,-.5);
    }else{
      oval(x,y+6,8,8,shine);
      for(let i=-r+2;i<r;i+=4){
        const h=8+rand(16);rect(x+i-1,bottom-h,4,h,near);rect(x+i,bottom-h-5,1,7,near);
      }
    }
    rect(x-1,y-r+1,3,height+r,ink);rect(x-r,y+2,2*r,2,ink);
    for(const d of [-1,1])line(x+d*(r-1),y+2,x,y+15,ink,2);
    beam(x-r-6,bottom,2*r+13);
    halo(x,y+14,2*r+10,gem);
  }
  function casework(x:number,y:number,w:number,h:number){
    rect(x-2,y-1,w+4,h+1,ink);rect(x,y,w,h,oak);
    for(let i=2;i<w;i+=6){
      rect(x+i,y,2,h,shadow);
      if(i+3<w)rect(x+i+2,y,1,h,'#864435');
    }
    beam(x-3,y,w+6,4);beam(x-2,y+h-4,w+4,3);
    for(const j of [x+3,x+w-7]){rect(j,y+4,4,h-8,ink);rect(j+1,y+6,2,2,gold);}
  }
  function bookcase(x:number,w:number,rows:number){
    const y=189-rows*20;
    rect(x-2,y-4,w+4,196-y,ink);
    for(let j=0;j<rows;j++){
      const b=186-j*20;
      for(let i=4;i<w-6;){
        const a=3+rand(4),h=9+rand(8);
        rect(x+i,b-h,a,h,[tile,lit,oak,'#73504c',stone,'#673238'][rand(6)]);
        rect(x+i,b-h,a-1,1,edge);
        rect(x+i,b-h+3,a-1,1,gold);
        rect(x+i,b-3,a-1,1,rand(2)?gold:shadow);
        i+=a+1;
      }
      beam(x,b,w,3);
    }
    beam(x-3,y-4,w+6,4);
    for(const k of [x,x+w-2])rect(k,y,3,192-y,oak);
  }
  function ledger(x:number,y:number){
    for(const d of [-1,1]){
      for(let i=0;i<14;i++){
        const top=y-7-Math.floor(Math.sin(i/5)*3);
        rect(x+i*d,top,1,y-top,light);rect(x+i*d,y,1,2,oak);
        if(i>2&&i<12)rect(x+i*d,top+3,1,1,gold);
      }
    }
    rect(x,y-6,1,9,shadow);rect(x+6,y-2,2,7,'#bc3131');
  }
  function pot(x:number,y:number,r:number,c:string){
    oval(x,y-r,r,r,ink);oval(x,y-r,r-1,r-1,c);rect(x-2,y-2*r-3,5,5,c);
    rect(x-3,y-2*r-4,7,2,gold);rect(x-r+2,y-r-2,1,3,shine);rect(x-r+1,y-r+1,2*r-1,1,gold);
  }
  function board(x:number,y:number,w:number){
    casework(x,y,w,48);
    for(let i=0;i<6;i++){
      const a=x+10+(i%3)*Math.floor((w-18)/3)+rand(4),b=y+7+Math.floor(i/3)*17+rand(3);
      rect(a+1,b+2,13,14,ink);rect(a,b,13,14,i%3?light:'#d49a61');
      rect(a+4,b-1,3,3,oak);rect(a+2,b+4,9,1,oak);rect(a+2,b+7,6,1,gold);
      oval(a+9,b+11,2,2,'#9c3434');
    }
  }
  function wares(x:number,y:number,j:number){
    if(n===0 && j!==1){
      // Pine market herb baskets and bundles of split timber.
      if(!j){
        for(let k=-2;k<=2;k++){
          const a=x+k*2,b=y-10-rand(6);
          line(x,y-4,a,b,'#567547');oval(a,b,1,2,k%2?'#b5ae59':'#809054');
        }
        rect(x-5,y-7,11,7,oak);rect(x-5,y-7,11,2,gold);
      }else{
        for(let k=0;k<3;k++){
          const a=x+[0,-3,3][k],b=y-[10,4,4][k];
          oval(a,b,3,3,oak);oval(a,b,2,2,gold);rect(a,b,1,1,shadow);
        }
      }
    }else if(n===1 && j!==2){
      // The ferry trades in lamp oil and sealed casks.
      if(j===0){lamp(x,y-10);return;}
      oval(x,y-8,6,8,oak);rect(x-4,y-15,9,14,'#99583e');
      for(const b of [y-13,y-5])rect(x-5,b,11,2,stone);
      rect(x-1,y-10,3,3,gem);
    }else if(n===2 && j!==0){
      const h=8+rand(9);
      for(let a=0;a<h;a++){
        const w=Math.min(4,a,h-a);
        rect(x-w,y-h+a,w+1,1,shine);rect(x,y-h+a,w+1,1,j===1?lit:gem);
      }
      beam(x-5,y-3,11,2);halo(x,y-7,11,gem);
    }else if(n===3 && j!==1){
      for(let a=0;a<3;a++){
        rect(x-5+a,y-4-a*4,11-2*a,4,oak);
        rect(x-5+a,y-4-a*4,10-2*a,2,j===0?light:edge);
      }
    }else pot(x,y,4+rand(3),[lit,gem,'#bf4844',gold,stone][rand(5)]);
  }
  // Trusses and the deep wall behind the playable floor.
  rect(0,0,416,240,ink);
  for(let y=18;y<192;y+=9)for(let x=8-y%2*9;x<410;x+=18){
    rect(x,y,17,8,rand(4)?near:shadow);
    if(!rand(3))rect(x,y,16,1,stone);
    rect(x+rand(10),y+rand(6),5,1,shadow);
  }
  for(let x=18;x<400;x+=13)rect(x,149,11,43,shadow);
  beam(16,148,384);beam(16,42,384,8);
  for(const x of [23,83,153,270,391]){
    post(x,45,148);
    for(const d of [-1,1]){
      line(x,83,x+d*35,48,ink,7);
      line(x,82,x+d*35,47,n===0?oak:stone,4);
      line(x,82,x+d*35,47,gold);
    }
  }
  if(n===0){
    for(let x=18;x<400;x+=14){
      const h=rand(24);
      for(let i=0;i<h;i++)rect(x+Math.sin(i*.5)*2,49+i,2+rand(5),2,i%3?tile:lit);
    }
  }else if(n===1){
    for(let x=18;x<389;x+=63){
      for(let i=0;i<=63;i++)rect(x+i,45+Math.sin(i*.05)*22,2,2,i%5?oak:gold);
      for(let i=5;i<60;i+=10)line(x+i,45+Math.sin(i*.05)*22,x+i+3,75+rand(11),lit);
    }
  }else if(n===2){
    for(let x=40;x<400;x+=39){
      const y=55+rand(21);chain(x,43,y);star(x,y,3,gem);
    }
  }else{
    for(const x of [53,119,211,310,363]){
      for(let i=-21;i<=21;i++)rect(x+i,45,1,38-Math.abs(i),i%7===0?tile:lit);
      for(const d of [-1,1])line(x,82,x+d*20,62,light);
    }
  }
  door(120);
  for(const d of [-1,1])line(115,175,123,175+d*6,light,2);
  window(120,131,15,36);
  for(const x of [83,153,270,391]){cloth(x,86,41);lamp(x,132);}
  // The clear central bay belongs to the keeper and visitor.
  window(210,151,28,62);
  halo(211,178,44,'#ffbd62');
  if(service==='guild'){
    rect(170,60,81,75,ink);
    for(let i=-37;i<=37;i++)rect(210+i,62,1,83-Math.floor(Math.abs(i)*.42),i%9===0?near:tile);
    beam(168,59,85);crest(210,101);
    board(294,92,78);
    casework(275,171,103,21);ledger(306,170);candles(340,170,4);
    for(const x of [40,62])cloth(x,72,78);
    casework(29,161,46,30);
    if(n===0)pot(52,160,10,lit);
    if(n===1){
      for(let j=0;j<3;j++){
        const x=38+j*14;chain(x,75,135);oval(x,141,6,7,gold);
        beam(x-8,146,17,2);oval(x,150,2,2,light);
      }
    }
    if(n===2){
      for(let j=0;j<3;j++)ring(52,137,21,10,light,j*Math.PI/3);
      star(52,137,6,shine);beam(43,157,19,2);
    }
    if(n===3)candles(36,159,7);
    const total=n===3?9:3;
    for(let i=0;i<total;i++){
      const x=332+(i-(total-1)/2)*9;
      chain(x,48,76);rect(x-3,76,7,10,ink);
      if(i<count)lamp(x,77);else rect(x-1,78,3,6,stone);
    }
  }else if(service==='smith'){
    // Tall firebox, iron grate, paired bellows and a suspended workpiece.
    for(let i=0;i<58;i++){
      const w=22+Math.floor(i*.52);
      rect(330-w,46+i,2*w,1,i%9===0?gold:shadow);
      rect(330-w,46+i,3,1,stone);
    }
    casework(277,103,106,89);
    oval(330,148,39,39,ink);rect(291,148,79,44,ink);
    ring(330,148,36,36,gold);
    rect(295,149,71,43,ink);
    for(let i=-29;i<=29;i++){
      const h=rand(13)+12;rect(330+i,188-h,1,h,'#b32d1b');
      if(i%6===0)fire(330+i,179,9+rand(9),n===1?'#42e8ba':n===2?'#ab80ff':amber);
    }
    beam(290,182,80);
    if(n===1){
      // Heavy copper pipes and riveted pressure gauge on the tide kiln.
      for(const x of [289,367]){
        rect(x,52,9,90,oak);rect(x+2,52,3,90,gold);
        for(let y=62;y<140;y+=21)beam(x-2,y,13,3);
      }
      oval(330,86,14,14,ink);ring(330,86,13,13,gold);
      line(330,86,338,79,gem,2);oval(330,86,2,2,light);
    }else if(n===2){
      for(let j=0;j<3;j++)ring(330,85,33,10,gem,j*Math.PI/3);
      star(330,85,10,shine);
    }else if(n===3){
      for(let i=-27;i<=27;i++)rect(330+i,85-Math.abs(i%9),1,15+Math.abs(i%9),i%9===0?oak:gold);
      for(let i=-2;i<=2;i++)star(330+i*9,90,3,shine);
    }else{
      star(330,91,8,gem);ring(330,91,12,12,gold);
    }
    for(let x=34;x<80;x+=16){chain(x,48,103);rect(x-6,102,13,10,stone);rect(x-6,102,13,2,edge);rect(x-1,111,3,29,oak);}
    casework(30,155,46,37);
    for(let i=0;i<4;i++)beam(34+i*4,151-i*4,36-i*5,3);
    // Work face at y=177. The hammer lands on the billet at (234,176).
    for(let i=0;i<15;i++){
      const w=i<5?15-i*2:i<10?6:i-3;
      rect(241-w,177+i,w*2,1,ink);
      rect(242-w,177+i,w*2-3,1,i===0?shine:i===1?edge:stone);
    }
    const billet=n===1?'#62ffce':n===2?'#c2a1ff':amber;
    rect(230,175,15,2,billet);rect(232,175,9,1,shine);halo(235,175,14,billet);
    for(const x of [176,244]){chain(x,49,101);lamp(x,102);}
  }else if(service==='market'){
    for(const x of [52,327]){
      const w=x===52?22:50;
      rect(x-w,85,w*2,106,ink);
      for(let j=0;j<3;j++){
        const y=106+j*26;
        for(let k=x-w+9;k<x+w-4;k+=13)wares(k,y,j);
        beam(x-w,y,w*2,4);
      }
      casework(x-w,165,w*2,27);
    }
    for(let i=-61;i<62;i++){
      const h=21+Math.sin(i*.26)**2*10;
      rect(211+i,63,1,h,Math.floor((i+61)/12)%2?lit:gold);
      rect(211+i,63+h,1,2,light);
    }
    for(const x of [166,256]){chain(x,90,123);lamp(x,124);}
    casework(231,174,64,18);
    for(let i=0;i<6;i++)oval(241+i*8,169-rand(3),4,4,i%2?gold:lit);
    // Brass scales.
    rect(260,137,2,37,gold);beam(243,137,35,2);
    for(const x of [246,274]){
      for(const d of [-1,1])line(x,141,x+7*d,156,light);
      oval(x,157,8,2,gold);
    }
  }else{
    bookcase(28,48,6);bookcase(277,50,6);bookcase(330,50,5);
    casework(235,172,95,20);ledger(266,171);candles(302,171,3);
    for(const d of [-1,1]){chain(210+47*d,51,132);lamp(210+47*d,133);}
    if(n===1){
      // Suspended lighthouse lens, coastlines below.
      for(const x of [179,241]){chain(x,48,85);lamp(x,85);}
      for(let j=0;j<5;j++)ring(210,100+j*4,26-j*2,7,gem);
      for(let i=-22;i<=22;i++)rect(210+i,128+Math.sin(i*.27)*3,1,1,shine);
      oval(210,104,8,8,gem);star(210,104,12,shine);
    }else if(n===2){
      oval(210,101,41,41,night);
      for(let j=0;j<3;j++)ring(210,101,39-j*10,39-j*10,gold);
      for(let j=0;j<48;j++)rect(186+rand(48),75+rand(49),1,1,edge);
      for(const d of [-1,1])ring(210,101,50,10,lit,d*.5);
      oval(210,101,14,14,shine);oval(217,96,13,13,night);
      star(221,95,4,gem);star(240,85,4,shine);star(189,115,3,shine);
    }else if(n===3){
      rect(171,63,78,77,ink);
      for(let i=-36;i<=36;i++)rect(210+i,64,1,75-Math.abs(i)*.7,i%9?tile:lit);
      crest(210,102);beam(168,58,84);
    }else{
    oval(210,101,42,42,ink);
    for(const r of [39,35,28])ring(210,101,r,r,gold);
    for(let i=0;i<12;i++){
      const a=i*Math.PI/6;
      star(210+32*Math.cos(a),101+32*Math.sin(a),2,shine);
      ring(210+15*Math.cos(a),101+15*Math.sin(a),12,5,lit,a);
    }
    halo(210,101,46,gem);
    star(210,101,10,shine);
    }
  }
  // District-specific craft: winter branches, moored boats, celestial instruments or reliquaries.
  if(service!=='guild'){
    const x=service==='smith'?209:service==='market'?328:354;
    const y=service==='smith'?95:68;
    if(n===0){
      for(const d of [-1,1]){
        line(x,y+10,x+d*24,y-8,oak,3);
        for(let j=1;j<=5;j++){
          const a=x+d*j*4,b=y+10-3*j;
          line(a,b,a+d*4,b-9,gold);
          oval(a+d*3,b-7,2,4,lit);rect(a,b+3,2,2,amber);
        }
      }
      lamp(x,y+9);
    }else if(n===1){
      for(let i=-24;i<=24;i++)rect(x+i,y+7,1,10-Math.abs(i)*.4,oak);
      beam(x-23,y+6,47,2);line(x,y-19,x,y+7,gold,2);
      for(let i=0;i<20;i++)rect(x+2,y-16+i,i,1,i%6?shine:lit);
    }else if(n===2){
      ring(x,y,22,8,light,.5);ring(x,y,22,8,gem,-.5);
      oval(x,y,7,7,lit);star(x,y,6,shine);
    }else{
      for(let i=-15;i<=15;i++)rect(x+i,y-Math.abs(i),1,25+Math.abs(i),Math.abs(i)%7?gold:light);
      oval(x,y+8,9,9,tile);star(x,y+8,8,shine);
    }
  }
  for(const x of [90,151,261,377])candles(x,191,2);
  rect(0,192,416,48,ink);
  for(let j=0;j<5;j++)for(let i=0;i<416;i+=31){
    const x=i-j%2*15;
    rect(x,192+j*9,30,8,j===0?stone:shadow);
    rect(x,192+j*9,29,1,j===0?edge:near);
  }
  for(let j=0;j<23;j++){
    const r=72+j;
    rect(210-r,192+j,r*2,1,j%16===2?lit:tile);
    for(const d of [-1,1])rect(210+d*(r-4),192+j,2,1,gold);
  }
  for(let j=0;j<4;j++)ring(210,202,28-j*6,8-j*2,gold);
  for(const d of [-1,1])for(let j=0;j<4;j++)star(210+d*(42+j*11),202,j%2?2:3,lit);
  rect(0,0,16,240,ink);rect(400,0,16,240,ink);
  const shade=g.createLinearGradient(0,0,0,240);
  shade.addColorStop(0,ink);shade.addColorStop(.32,ink+'00');shade.addColorStop(.8,ink+'00');shade.addColorStop(1,ink);
  g.fillStyle=shade;g.fillRect(0,0,416,240);
  return {room,count,canvas,flames,shine};
}

let cached:ReturnType<typeof furnish>|undefined;
export function drawRoom(g:CanvasRenderingContext2D,room:Counter,cx:number,cy:number,t:number,count:number){
  if(cached?.room!==room || cached.count!==count)cached=furnish(room,count);
  g.fillStyle='#0e0c1b';g.fillRect(0,0,g.canvas.width,g.canvas.height);
  g.drawImage(cached.canvas,-cx,-cy);
  for(const {x,y,color,size} of cached.flames){
    const h=Math.max(2,Math.round(size*(1+.26*Math.sin(10*t+x)+.14*Math.cos(17*t+x))));
    g.fillStyle=color;
    for(let i=0;i<h;i++){
      const w=Math.floor((h-i)*.24);
      g.fillRect(x-cx-w+Math.round(i*.11*Math.sin(t*7+x+i*.3)),y-cy-i,1+2*w,1);
    }
    g.fillStyle='#fff2ae';g.fillRect(x-cx,y-cy-Math.floor(h*.44),1,Math.ceil(h*.44));
  }
  g.fillStyle=cached.shine;
  for(let i=0;i<18;i++){
    g.globalAlpha=.38+.27*Math.sin(i+t*2);
    g.fillRect(160+Math.round(100*((i*.61+t*.029)%1))-cx,151-Math.round((i*23+t*6)%70)-cy,1,1);
  }
  g.globalAlpha=1;
}

// ── The carved rooms (T-171, scripts/art/scenery/shops.ts) ──
type Lit = readonly [number, number, number];
const FORGE: Readonly<Record<Counter['home'], Tone>> = { hartgate: 'ember', lastbell: 'drowned', meridian: 'soul', vigil: 'gold' };
const EMBERS: Readonly<Record<Counter['home'], string>> = { hartgate: '#ffb04a', lastbell: '#8cf4cc', meridian: '#d8b0ff', vigil: '#ffe08a' };
const FLAME = ['#c8501e', '#f39436', '#ffe9a0'];
/** A candle's flame on its wick at (x, y): five pixels tall at most, a pale heart in an orange skin, leaning as it likes. */
function wick(g: CanvasRenderingContext2D, x: number, y: number, t: number): void {
  const tall = 4 + (t ? Math.round(Math.sin(t * 8.3 + x * 1.7) * 0.6 + Math.sin(t * 13 + x) * 0.5) : 0);
  const lean = t ? Math.round(Math.sin(t * 2.9 + x) * 0.8) : 0;
  g.fillStyle = FLAME[0];
  g.fillRect(x + lean, y - tall, 1, 1);
  g.fillStyle = FLAME[1];
  g.fillRect(x, y - tall + 1, 1, tall);
  g.fillRect(x - 1, y - 2, 3, 2);
  g.fillStyle = FLAME[2];
  g.fillRect(x, y - 2, 1, 2);
}
/** A room behind one of the town's doors: the carved picture, then everything in it that burns, drifts or is counted. */
export function drawShop(g: CanvasRenderingContext2D, sheet: HTMLImageElement, room: Counter, F: Firelight, cx: number, cy: number, t: number, count: number): void {
  const id = `${room.home}.${room.service}` as keyof typeof SCENERY.shops.at;
  const [sx, sy] = SCENERY.shops.at[id];
  const flames = SCENERY.shops.flames[id] as readonly Lit[];
  g.fillStyle = '#08070c';
  g.fillRect(0, 0, g.canvas.width, g.canvas.height);
  g.drawImage(sheet, sx, sy, 416, 240, -cx, -cy, 416, 240);
  // One lamp on the rail for every contract kept.
  const total = room.home === 'vigil' ? 9 : 3;
  const lamps = room.service === 'guild' ? Math.min(total, count) : 0;
  const lampX = (i: number) => 332 + (i - (total - 1) / 2) * 9;
  for (let i = 0; i < lamps; i++) {
    g.fillStyle = '#f08a34';
    g.fillRect(lampX(i) - 1 - cx, 72 - cy, 3, 6);
    g.fillStyle = '#ffe49a';
    g.fillRect(lampX(i) - cx, 73 - cy, 1, 4);
  }
  for (const [x, y, kind] of flames) if (kind === 0) wick(g, x - cx, y - cy + 1, t);
  F.begin(g);
  for (let i = 0; i < lamps; i++) F.fall(g, 'fire', lampX(i) - cx, 75 - cy, 32, 0.5 + flutter(t, i));
  flames.forEach(([x, y, kind], i) => {
    if (kind === 2) { F.fall(g, FORGE[room.home], x - cx, y - 14 - cy, 104, 0.72 + flutter(t, 3) * 2.2); F.fall(g, FORGE[room.home], x - 60 - cx, 194 - cy, 88, 0.42 + flutter(t, 5) * 2); }
    else F.fall(g, 'fire', x - cx, y - 2 - cy, kind === 1 ? 48 : 24, (kind === 1 ? 0.46 : 0.42) + flutter(t, i + x) * 1.2);
  });
  F.end(g);
  if (!t) return;
  // Sparks go up from the forge; dust turns over in the light from the window.
  const forge = flames.find((f) => f[2] === 2);
  if (forge) for (let i = 0; i < 9; i++) {
    const u = (t * (0.34 + (i % 4) * 0.07) + i * 0.37) % 1;
    g.globalAlpha = (1 - u) * 0.9;
    g.fillStyle = EMBERS[room.home];
    g.fillRect(Math.round(forge[0] - 22 + ((i * 17) % 45) + Math.sin(t * 2 + i) * 4 * u - cx), Math.round(forge[1] - 4 - u * 46 - cy), 1, u < 0.3 ? 2 : 1);
  }
  g.fillStyle = EMBERS[room.home];
  for (let i = 0; i < 14; i++) {
    g.globalAlpha = 0.2 + 0.18 * Math.sin(i * 2 + t * 1.3);
    g.fillRect(168 + Math.round(84 * ((i * 0.61 + t * 0.013 * (1 + (i % 3) * 0.4)) % 1)) - cx, 172 - Math.round((i * 23 + t * 3) % 84) - cy, 1, 1);
  }
  g.globalAlpha = 1;
}
