/** Native pixels. One static strip for the current street, then smoke, sparks and beacons. */
import { streetLife } from './street-life.ts';
import { drawFixture } from './fixtures.ts';
import { HAVENS, px, services, sites, type Haven } from './havens.ts';

const palettes = [
  ['#19152d','#743a53','#ff9853','#3c2541','#222034','#572239','#ad3a35','#ffe2ac','#f89549'],
  ['#10172c','#30546a','#71b7af','#1b3548','#172339','#104346','#397572','#9affde','#48debe'],
  ['#130f30','#453871','#f19c92','#332752','#201e40','#353875','#6255a4','#efe0ff','#bc9cff'],
  ['#2a152d','#9f4b4b','#ffc260','#582e44','#291d31','#713035','#bf5140','#fff5b7','#ffcf63'],
];
const ink='#0e0c1b', shadow='#1c1729', stone='#484057', edge='#716076', gold='#c18044', light='#ffda82', oak='#663833';
let cache:{id:Haven;litCount:number;sheet:HTMLCanvasElement;fronts?:HTMLImageElement}|undefined;

function street(id:Haven,litCount:number,fronts?:HTMLImageElement) {
  const canvas=document.createElement('canvas');
  canvas.width=864;canvas.height=240;
  const g=canvas.getContext('2d')!;
  const {n,night,dusk,haze,far,near,tile,lit,shine,gem,rand,rect,line,oval,halo,ring,star,wall,beam,post,roof,arch,lamp,cloth,door,tower,wings,crest}=finework(g,id);
  const sky=g.createLinearGradient(0,12,0,155);
  [night,dusk,haze].forEach((c,i)=>sky.addColorStop(i/2,c));
  g.fillStyle=sky;g.fillRect(0,0,864,240);
  for(let i=0;i<380;i++){
    const x=rand(864),y=rand(112);
    if(i%19===0)star(x,y,2,shine);else rect(x,y,1,1,i%4?lit:shine);
  }
  const moon=n===1?265:251;
  halo(moon,61,60,haze);oval(moon,61,21,21,haze);oval(moon,60,20,20,shine);
  if(n===2)oval(moon+6,55,17,18,dusk);
  for(let i=0;i<70;i++){
    const x=rand(860),y=50+rand(75);
    g.globalAlpha=.38;
    for(let j=0;j<8;j++)rect(x+rand(50),y+rand(7),rand(40),1+rand(3),i%3?dusk:haze);
  }
  g.globalAlpha=1;
  for(const [j,c] of [far,near].entries()){
    for(let x=0;x<864;x++){
      const y=Math.floor(125+j*25+12*Math.sin(x/43+j)+6*Math.cos(x/12)+rand(3));
      rect(x,y,1,190-y,c);
      if(rand(23))continue;
      const k=13+rand(33);
      if(n===0||j===1){
        rect(x,y-k,2,k+5,c);
        for(let l=2;l<k;l++)rect(x-l/6-rand(3),y-k+l,l/3+rand(5),2,c);
      }else{
        rect(x,y-k,10,k+10,c);line(x+5,y-k-21,x+5,y-k,c);
        for(let l=0;l<14;l++)rect(x+5-l/2,y-k-14+l,l,1,c);
        for(let l=6;l<k;l+=7)rect(x+3,y-k+l,1,3,lit);
      }
    }
  }
  if(n===1){
    rect(0,145,864,47,near);
    for(let i=0;i<750;i++)rect(rand(864),145+rand(47),rand(18),1,i%5?far:lit);
  }
  for(let x=0;x<864;x+=16){
    rect(x,169,3,23,ink);rect(x-1,168,5,2,stone);
    rect(x,175,16,2,ink);
    for(let j=0;j<5;j++)line(x+rand(14),192,x+rand(16),182-rand(8),j%2?tile:ink);
  }
  const [hall,smith,shop,library]=sites.map(px);
  if(fronts){
    // The carved fronts (T-170), each on the spot its old outline stood on, and their light on the air about them.
    const x0=[px(2),px(51)];
    for(const x of x0){halo(x,158,40,gem);rect(x-15,143,31,49,near);halo(x,160,30,gem);}
    halo(library,114,58,gem);
    for(const x of x0)drawFixture(g,fronts,`town.${id}.arch`,x,193);
    [hall,smith,shop,library].forEach((x,i)=>drawFixture(g,fronts,`town.${id}.${services[i]}`,x,193));
    for(const x of x0){const d=x===x0[0]?-1:1;for(const s of [-1,1])line(x+4*d,163,x-3*d,163+s*6,shine,2);}
    const slots=n===3?9:3;
    for(let i=0;i<slots;i++){
      const x=hall+(i-(slots-1)/2)*(n===3?8:20);
      if(i<litCount)lamp(x,130);
      else{rect(x-2,128,5,8,ink);rect(x-1,129,3,6,stone);rect(x,130,1,4,shadow);}
    }
    // Light lies thinly on the stone it comes out of, or the carving would drown in it.
    g.globalAlpha=.5;
    for(const d of [-1,1]){halo(hall+d*33,174,22,lit);halo(library+d*25,172,20,lit);halo(shop+d*30,156,24,'#ff9a40');}
    g.globalAlpha=.16;halo(library,114,34,gem);
    g.globalAlpha=.7;halo(smith+29,172,46,'#ff6616');
    for(let i=0;i<3;i++)halo(smith+19+i*15,72+((i+n)%3)*16,15,'#ff6022');
    g.globalAlpha=1;
    return canvas;
  }
  // Lodge. Each outline is built around its relic.
  wall(hall-48,114,96,78);
  for(const d of [-1,1]){
    tower(hall+d*49,n===1?92:116,12,n===2?40:29);
    arch(hall+d*30,134,6,12,shine);
    cloth(hall+d*31,151,34);
  }
  if(n===0)roof(hall,59,46,59);
  if(n===1){
    for(const d of [-1,1])post(hall+d*31,58,67);
    roof(hall,29,39,27,.7);
    beam(hall-37,115,75);
  }
  if(n===2){
    oval(hall,110,44,42,ink);oval(hall,110,41,40,tile);
    for(let r=10;r<46;r+=10)ring(hall,110,r,41,gold);
    rect(hall-44,110,89,30,shadow);
  }
  if(n===3){
    roof(hall,35,27,66);
    for(const d of [-1,1])roof(hall+28*d,70,18,42);
  }
  beam(hall-42,119,85);beam(hall-44,141,89);
  crest(hall,n===1?86:90);door(hall);
  const slots=n===3?9:3;
  for(let i=0;i<slots;i++){
    const x=hall+(i-(slots-1)/2)*(n===3?8:14);
    rect(x-3,127,7,12,ink);rect(x-2,128,5,10,stone);
    if(i<litCount)lamp(x,130);
    else rect(x-1,130,3,6,shadow);
  }
  // Charcoal furnace, chain-slung anvil and tiered flues.
  wall(smith-57,136,115,56);
  for(let i=0;i<3;i++){
    const x=smith+19+i*15, y=72+((i+n)%3)*16;
    wall(x-6,y,12,82);beam(x-9,y,19);beam(x-8,y+10,16);
    rect(x-5,y-2,11,2,light);halo(x,y,17,'#ff6022');
  }
  if(n===1){
    // Upturned prow over the kiln, with paired lanterns on chains.
    for(let i=-44;i<=44;i++){
      const y=109-Math.floor(20*(i/44)**4);
      rect(smith-16+i,y,1,137-y,tile);
      rect(smith-16+i,y,1,2,light);
      rect(smith-16+i,y+6,1,2,gold);
    }
    for(const d of [-1,1]){
      line(smith-16+d*44,92,smith-16+d*44,118,ink);
      lamp(smith-16+d*44,119);
    }
  }else if(n===2){
    oval(smith-16,135,44,44,ink);oval(smith-16,135,41,41,tile);
    for(let j=1;j<6;j++)ring(smith-16,135,j*8,42,gold);
    rect(smith-58,137,85,51,near);
    star(smith-16,89,9,light);
  }else {
    roof(smith-19,86,46,48);
    if(n===3)wings(smith-16,111);
  }
  for(const d of [-1,1])post(smith+d*54,137,55);
  beam(smith-60,136,120);
  arch(smith+29,161,16,30,'#f54312');
  for(let i=-10;i<=10;i++)rect(smith+29+i,169+rand(8),1,15,light);
  halo(smith+29,170,37,'#ff6616');
  const ax=smith-18;
  for(const d of [-1,1])line(ax+20*d,101,ax+20*d,117,gold);
  for(let i=0;i<21;i++){
    const r=i<7?23-i*2:i<14?7:7+(i-14)*2;
    rect(ax-r,110+i,r*2,1,ink);rect(ax-r+2,110+i,r,1,stone);
    if(i===0||i===18)rect(ax-r,110+i,r*2,2,light);
  }
  star(ax,118,4,gem);lamp(smith-45,145);
  for(let k=0;k<4;k++)beam(smith-48+k*3,186-k*5,34-k*5,4);
  for(let j=0;j<9;j++)rect(smith-26+j*2,160-j,2,2,light);
  for(const d of [-1,1])cloth(smith+49*d,140,25);
  // Narrow public doors between the kiln and stock, distinct from the road arches.
  function threshold(x:number){
    arch(x,163,12,29,shadow);
    ring(x,163,11,11,gold);rect(x-10,163,21,29,ink);
    for(const d of [-1,1]){
      rect(x+d*11,163,1,28,gold);
      rect(x+d*9,164,1,24,oak);
    }
    beam(x-12,188,25,3);
    star(x,153,3,shine);halo(x,154,11,gem);
  }
  threshold(smith);
  // Market hung under a crescent sail.
  wall(shop-42,141,85,51);
  for(const d of [-1,1])post(shop+41*d,131,61);
  for(let j=0;j<47;j++){
    const r=Math.floor(12+41*Math.pow(j/46,1.6));
    for(let i=-r;i<=r;i++){
      const k=Math.floor(i/r*6);
      rect(shop+i,96+j,1,1,k%2?tile:gold);
      if(j===46)oval(shop+i,143,1,4+Math.round(3*Math.cos(i*.7)),k%2?lit:light);
    }
    rect(shop-r,96+j,1,1,shine);
  }
  if(n===1){
    line(shop,64,shop,108,ink,3);
    for(let j=1;j<28;j++)rect(shop+2,65+j,j,1,j%7===0?gold:shine);
    for(let j=-21;j<=21;j++)rect(shop+j,96,1,9-Math.abs(j)/3,oak);
    beam(shop-21,95,44,2);
  }else if(n===2){
    ring(shop,89,22,8,light,-.55);oval(shop,89,11,11,lit);star(shop,89,6,shine);
  }else{
    oval(shop,95,14,14,light);oval(shop+5,91,13,13,near);star(shop+5,90,6,gem);
  }
  for(const d of [-1,1]){
    lamp(shop+32*d,151);beam(shop+26*d-13,177,27,16);
    for(let i=0;i<5;i++){const x=shop+26*d-10+i*5;oval(x,173,2,3,[lit,gem,light][i%3]);rect(x,168,1,3,gold);}
  }
  threshold(shop);
  // Scriptorium. Books flank a lit rose window.
  wall(library-40,110,80,82);
  if(n===1){
    wall(library-15,52,30,64);roof(library,24,28,30);
    for(let j=-1;j<=1;j++)arch(library+j*9,66,5,10,shine);
    beam(library-22,79,45);
    roof(library,81,43,30,.8);
  }else if(n===2){
    for(const d of [-1,1])tower(library+d*24,103,11,55);
    roof(library,67,27,46);ring(library,66,24,9,shine,.32);
  }else roof(library,50,47,61);
  for(const d of [-1,1]){
    tower(library+36*d,130,10,41);
    for(let i=0;i<10;i++)rect(library+23*d+i%2,145+i*4,5,3,[gold,lit,stone][i%3]);
  }
  oval(library,112,25,25,ink);ring(library,112,23,23,gold);
  for(let j=0;j<8;j++){
    const a=j*Math.PI/4;
    ring(library+10*Math.cos(a),112+10*Math.sin(a),10,4,gem,a);
  }
  star(library,112,8,shine);halo(library,112,30,gem);door(library);
  // Twin open arches towards the previous and next roads.
  for(const x of [px(2),px(51)]){
    arch(x,146,18,47,near);rect(x-15,147,31,46,near);
    for(const d of [-1,1]){post(x+d*18,142,50);lamp(x+d*18,151);}
    ring(x,144,20,20,gold);rect(x-15,147,31,46,near);
    star(x,124,5,gem);halo(x,158,36,gem);
    const d=x===px(2)?-1:1;
    for(const s of [-1,1])line(x+4*d,151,x-3*d,151+s*6,shine,2);
  }
  return canvas;
}

export function drawHaven(g:CanvasRenderingContext2D,id:Haven,cx:number,cy:number,time:number,litCount:number,fronts?:HTMLImageElement){
  if(cache?.id!==id || cache.litCount!==litCount || cache.fronts!==fronts)cache={id,litCount,fronts,sheet:street(id,litCount,fronts)};
  g.fillStyle=palettes[HAVENS.indexOf(id)][0];g.fillRect(0,0,g.canvas.width,g.canvas.height);
  g.drawImage(cache.sheet,-cx,-cy);
  const n=HAVENS.indexOf(id);
  for(let i=0;i<30;i++){
    const u=(i*.37+time*.52)%1;
    const x=px(22)+19+i%3*15+Math.sin(i+u*5)*4+u*12;
    const y=72+((i%3+n)%3)*16-u*51;
    // Smoke in round puffs, lit from the fire below it and the moon to its left; a spark in every third (T-171).
    const r=1+Math.floor(u*5), X=Math.round(x)-cx, Y=Math.round(y)-cy;
    g.globalAlpha=(1-u)*(u<.2?.42:.3);g.fillStyle=u<.2?'#c98a5c':'#8d7f95';
    g.fillRect(X-r,Y-r+1,r*2+1,Math.max(1,r*2-1));
    g.fillRect(X-r+1,Y-r,Math.max(1,r*2-1),r*2+1);
    g.fillStyle='#c4b6c4';g.globalAlpha*=.6;
    g.fillRect(X-r+1,Y-r,r,1);g.fillRect(X-r,Y-r+1,1,r);
    if(i%3===0&&u<.6){g.globalAlpha=1-u*1.5;g.fillStyle='#ffab42';g.fillRect(X+(i%5)-2,Y-3,1,1);}
  }
  g.fillStyle=palettes[n][7];
  for(let i=0;i<110;i++){
    const x=(i*137+time*7)%864,y=186-(i*39+time*11)%113;
    g.globalAlpha=.4+.35*Math.sin(i+time*3);
    g.fillRect(Math.round(x)-cx,Math.round(y)-cy,1,1);
  }
  g.globalAlpha=1;
  streetLife(g,n,cx,cy,time);
}


/** Stone, timber and enamel shared by both faces of each door. */
export function finework(g:CanvasRenderingContext2D,id:Haven){
  const n=HAVENS.indexOf(id);
  const [night,dusk,haze,far,near,tile,lit,shine,gem]=palettes[n];
  let seed=532+n;
  const rand=(v:number)=>Math.floor(((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296)*v);
  function rect(x:number,y:number,w:number,h:number,c:string){
    g.fillStyle=c;g.fillRect(Math.round(x),Math.round(y),Math.round(w),Math.round(h));
  }
  function line(x:number,y:number,u:number,v:number,c:string,b=1){
    const d=Math.max(1,Math.ceil(Math.max(Math.abs(x-u),Math.abs(y-v))));
    for(let i=0;i<=d;i++)rect(x+(u-x)*i/d,y+(v-y)*i/d,b,b,c);
  }
  function oval(x:number,y:number,w:number,h:number,c:string){
    for(let j=-h;j<=h;j++){
      const a=Math.round(w*Math.sqrt(1-j*j/(h*h)));
      rect(x-a,y+j,2*a+1,1,c);
    }
  }
  function halo(x:number,y:number,r:number,c:string){
    const a=g.createRadialGradient(x,y,0,x,y,r);
    a.addColorStop(0,c+'99');a.addColorStop(1,c+'00');
    g.fillStyle=a;g.fillRect(x-r,y-r,r*2,r*2);
  }
  function ring(x:number,y:number,w:number,h:number,c:string,angle=0){
    for(let j=0;j<360;j++){
      const dx=w*Math.cos(j*Math.PI/180),dy=h*Math.sin(j*Math.PI/180);
      rect(x+dx*Math.cos(angle)-dy*Math.sin(angle),y+dy*Math.cos(angle)+dx*Math.sin(angle),1,1,c);
    }
  }
  function star(x:number,y:number,r:number,c:string){
    rect(x-r,y,r*2+1,1,c);rect(x,y-r,1,r*2+1,c);rect(x-1,y-1,3,3,c);rect(x,y,1,1,'#fffde0');
  }
  function wall(x:number,y:number,w:number,h:number){
    rect(x-2,y-1,w+4,h+1,ink);
    rect(x,y,w,h,shadow);
    for(let i=0;i<h-4;i+=5)for(let j=(i%2)*5;j<w-8;j+=10){
      rect(x+j,y+i,9,4,rand(4)?near:stone);
      if(!rand(3)) rect(x+j,y+i,6,1,edge);
    }
  }
  function beam(x:number,y:number,w:number,h=5){
    rect(x-1,y-1,w+2,h+2,ink);rect(x,y,w,h,oak);
    rect(x,y,w,1,gold);rect(x,y+h-1,w,1,shadow);
    for(let k=2;k<w;k+=10)rect(x+k,y+1,1,1,light);
  }
  function post(x:number,y:number,h:number){
    rect(x-4,y,9,h,ink);rect(x-3,y,6,h,stone);rect(x-3,y,1,h,edge);
    for(const k of [y,y+6,y+h-8])beam(x-5,k,11,3);
  }
  function roof(x:number,y:number,r:number,h:number,curve=.3){
    for(let j=0;j<=h;j++){
      const k=j/h, a=Math.round(r*k*(1-curve+curve*k));
      rect(x-a-3,y+j,2*a+7,1,ink);
      rect(x-a,y+j,a,1,j%5===0?shadow:tile);
      rect(x,y+j,a+1,1,j%5===0?ink:near);
      for(let i=-a+1;i<a-2;i+=6){
        if(j%5===1)rect(x+i,y+j,4,1,i<0?lit:tile);
        if(j%5===3)rect(x+i+2,y+j,1,1,ink);
      }
      rect(x-a-1,y+j,2,1,j%5===0?light:gold);
      rect(x+a,y+j,1,1,oak);
    }
    beam(x-r-2,y+h,r*2+5,4);
    line(x,y,x,y-12,ink,2);star(x,y-9,2,light);
  }
  function arch(x:number,y:number,r:number,h:number,c:string){
    oval(x,y,r,r,ink);rect(x-r,y,r*2+1,h,ink);
    oval(x,y,r-2,r-2,c);rect(x-r+2,y,r*2-3,h-2,c);
    for(let j=-r+4;j<r-2;j+=4)rect(x+j,y-r+3,1,h+r-4,shadow);
    rect(x-r,y+2,r*2+1,2,ink);
    if(c!==shadow)halo(x,y+3,r*3,c);
  }
  function lamp(x:number,y:number){
    rect(x-3,y-2,7,10,ink);rect(x-2,y,5,6,gold);rect(x-1,y,3,5,light);
    rect(x,y+1,1,3,'#fffddc');halo(x,y+3,17,'#ff8f30');
  }
  function cloth(x:number,y:number,len:number){
    for(let j=-6;j<=6;j++)rect(x+j,y,1,len-Math.abs(j),Math.abs(j)===5?gold:j<0?lit:tile);
    star(x,y+9,4,shine);
    beam(x-8,y,17,2);
  }
  function door(x:number){
    arch(x,162,15,30,shadow);ring(x,162,13,13,gold);
    rect(x-12,163,25,29,ink);
    for(const side of [-1,1]){
      post(x+side*16,158,34);lamp(x+side*23,158);
    }
    for(let k=0;k<3;k++)rect(x-14-k,186+k*2,29+2*k,2,k%2?stone:edge);
    star(x,152,3,shine);
  }
  function tower(x:number,y:number,w:number,h:number){
    wall(x-w,y,2*w,192-y);
    roof(x,y-h,w+6,h,.55);
    arch(x,y+16,6,13,shine);
    beam(x-w-2,y+32,2*w+4);
    cloth(x,y+39,24);
  }
  function wings(x:number,y:number){
    for(const d of [-1,1])for(let i=7;i>=0;i--){
      const tx=x+d*(48-i*3),ty=y-28+i*7;
      line(x+13*d,y+12,tx,ty,ink,5);
      line(x+13*d,y+12,tx,ty,gold,3);
      line(x+13*d,y+12,tx,ty,shine);
    }
  }
  function crest(x:number,y:number){
    halo(x,y,42,gem);
    if(n===0){
      for(const d of [-1,1]){
        for(let i=0;i<4;i++){
          const a=x+(7+i*7)*d,b=y-7-i*i*1.5;
          line(a,b,a+7*d,b-3-3*i,oak,5);line(a,b,a+7*d,b-3-3*i,light,2);
          line(a,b,a-d*3,b-10-i,gold,3);line(a,b,a-d*3,b-10-i,shine);
        }
        line(x,y,x+14*d,y-6,shine,3);
      }
      for(let j=0;j<20;j++){
        const a=9-Math.floor(j/3);
        rect(x-a,y-4+j,2*a,1,shine);rect(x,y-4+j,a,1,gold);
      }
      for(const d of [-1,1])line(x+d*6,y+1,x+d*3,y+4,ink,2);
      star(x,y-7,4,gem);rect(x-2,y+12,5,3,ink);
    }else if(n===1){
      for(const d of [-1,1])line(x+d*29,y-32,x+d*9,y-17,gold,2);
      oval(x,y+16,5,5,light);
      for(let j=0;j<31;j++){
        const a=Math.round(12+Math.pow(j/31,4)*10-Math.max(0,6-j));
        rect(x-a,y-17+j,a*2,1,oak);rect(x-a,y-17+j,a,1,gold);rect(x-a+3,y-17+j,2,1,light);
        if([6,9,25,29].includes(j))rect(x-a,y-17+j,a*2,1,light);
      }
      star(x,y,5,shine);
    }else if(n===2){
      ring(x,y,30,30,gold);ring(x,y,28,28,light);
      for(const a of [-.7,.7])ring(x,y,37,12,shine,a);
      for(let j=0;j<12;j++)star(x+29*Math.cos(j*Math.PI/6),y+29*Math.sin(j*Math.PI/6),j%3?1:3,light);
      oval(x,y,10,10,gem);star(x,y,15,shine);
    }else{
      wings(x,y);
      for(const d of [-1,1]){
        beam(x-16,y+d*19,33);
        for(let i=0;i<18;i++){
          const a=Math.floor(i*.7);
          rect(x-a,y+i*d,2*a+1,1,i>9||d>0?gold:shadow);
          rect(x-a,y+i*d,1,1,shine);rect(x+a,y+i*d,1,1,shine);
        }
      }
      star(x,y,5,shine);
    }
  }

  return {n,night,dusk,haze,far,near,tile,lit,shine,gem,rand,rect,line,oval,halo,ring,star,wall,beam,post,roof,arch,lamp,cloth,door,tower,wings,crest,ink,shadow,stone,edge,gold,light,oak};
}
