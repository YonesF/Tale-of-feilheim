import { VIGILS, type Vigil } from '../data/vigils.ts';
import { SCENERY } from '../../generated/scenery.ts';
import type { ScenerySheets } from './scenery.ts';
const WALLS = SCENERY.walls.at as unknown as Readonly<Record<string, readonly number[]>>;

// One wide plate for the active road. Keep the silhouettes under the playfield
// dark enough for the ivory edge on a warning to survive at low brightness.
let plate: HTMLCanvasElement | undefined;
let current: string | undefined;
function paint(id: Vigil, cities?: HTMLImageElement) {
  const carved = Boolean(cities);
  const canvas = document.createElement('canvas');
  const w = canvas.width = 960;
  canvas.height = 240;
  const g = canvas.getContext('2d')!;
  const { hue, ridge } = VIGILS[id];
  const deep = '#100f20', ink = '#171525';
  const dusk = {charnel:'#ad4839',soundings:'#338583',orbits:'#7155aa',eclipse:'#c77a44'}[id];
  let seed = 376;
  const roll = (n:number) => Math.floor((seed = seed * 16807 % 2147483647) / 2147483647 * n);
  function box(x:number,y:number,b:number,h:number,c:string) {
    g.fillStyle=c;
    g.fillRect(Math.round(x),Math.round(y),Math.round(b),Math.round(h));
  }
  function disc(x:number,y:number,r:number,c:string) {
    for(let j=-r;j<=r;j++) {
      const half=Math.floor(Math.sqrt(r*r-j*j));
      box(x-half,y+j,half*2+1,1,c);
    }
  }
  function ring(x:number,y:number,r:number,c:string,step=1) {
    for(let a=0;a<6.29;a+=step/r) box(x+Math.cos(a)*r,y+Math.sin(a)*r,1,1,c);
  }
  const sky=g.createLinearGradient(0,0,0,200);
  sky.addColorStop(0,deep); sky.addColorStop(.35,ridge); sky.addColorStop(.68,dusk); sky.addColorStop(1,ink);
  g.fillStyle=sky; g.fillRect(0,0,w,240);
  for(let i=0;i<800;i++) {
    const x=roll(w), y=roll(145);
    box(x,y,1,1,hue+'80');
    if(i%31===0){box(x-1,y,3,1,hue);box(x,y-2,1,5,hue);}
  }
  // Where the city stands low, so that nothing covers what hangs over it.
  for(let x=carved?242:115;x<w;x+=carved?480:320) {
    const y=92;
    const halo=g.createRadialGradient(x,y,3,x,y,92);
    halo.addColorStop(0,hue+'b0'); halo.addColorStop(1,hue+'00');
    g.fillStyle=halo; g.fillRect(x-92,0,184,184);
    if(id==='orbits') {
      for(const r of [21,38,42,59]) ring(x,y,r,hue+'a0');
      ring(x,y,54,hue,4);
      for(const [dx,dy,r] of [[0,0,14],[35,-23,6],[-56,-18,4],[14,36,3]]) {
        disc(x+dx,y+dy,r,hue);disc(x+dx-2,y+dy-1,r-1,ridge);
      }
      box(x,y-73,1,142,hue+'80'); box(x-74,y,148,1,hue+'80');
    } else if(id==='eclipse') {
      for(let j=0;j<82;j++) {
        const a=j*.077;
        for(let i=29,n=32+roll(24);i<n;i++) box(x+i*Math.cos(a),y+i*Math.sin(a),1,1,hue+'60');
      }
      disc(x,y,26,hue);disc(x-1,y-2,24,ink);ring(x,y,30,hue);
    } else if(id==='soundings') {
      disc(x,y,19,hue);disc(x+5,y-4,17,'#437175');
    } else {
      ring(x,y,28,hue+'80');ring(x,y,23,hue,3);
      if(carved) {
        // The moon over the pyres: a dull ember, smoke drawn across it.
        disc(x,y,17,'#a8482c');disc(x-1,y-1,16,'#d8784a');disc(x-3,y-4,11,'#ee9c62');
        for(const [dx,dy,r] of [[-6,4,3],[5,-3,4],[2,8,2],[-9,-5,2],[8,6,2]]) disc(x+dx,y+dy,r,'#bc5c38');
        for(let j=0;j<5;j++) box(x-26+j*5,y-7+j*5,34-(j%2)*9,1,ridge+'90');
      } else for(let j=-2;j<=2;j++) {
        const base=y+28+Math.abs(j)*6;
        box(x+j*9-2,base,5,46,ridge);box(x+j*9,base-9,1,9,hue);disc(x+j*9,base-4,2,hue);
      }
    }
  }
  for(let i=0;i<180;i++) box(roll(w),90+roll(56),roll(56),1+roll(3),ridge+'38');
  function tower(x:number,y:number,r:number,c:string) {
    box(x-r,y,r*2,190-y,c);box(x-r-2,y,2*r+4,3,c);
    for(let i=0;i<r*4;i++) {
      const b=Math.floor(i/4);
      box(x-b,y-r*4+i,b*2+1,1,c);
    }
    box(x,y-r*4-6,1,8,c);box(x-2,y-r*4-3,5,1,c);
    for(let j=y+6;j<168;j+=9) for(let i=x-r+2;i<x+r-1;i+=4)
      if(roll(3)) box(i,j,1,4,hue+'99');
  }
  if(cities) {
    const [sx,sy,sw,sh]=(SCENERY.cities.at as unknown as Readonly<Record<string, readonly number[]>>)['city.'+id]!;
    for(let x=0;x<w;x+=sw!) g.drawImage(cities,sx!,sy!,sw!,sh!,x,22,sw!,sh!);
  } else for(let x=0;x<w;x+=5+roll(12)) tower(x,135+roll(27),2+roll(5),ridge);
  if(!carved) for(let x=35;x<w;x+=160) {
    tower(x,94+roll(24),10,ink);
    for(const sign of [-1,1]) tower(x+sign*14,122+roll(15),6,ink);
    if(id==='charnel') {
      for(let j=0;j<160;j++) {
        const rise=Math.floor(75-Math.sqrt(6400-(j-80)**2)*.75);
        box(x+j,0,1,rise,deep);box(x+j,rise,1,2,ridge);
      }
      box(x-7,0,14,172,deep);
      for(const dx of [-6,-3,3,6]) box(x+dx,0,1,162,ridge);
      for(let j=0;j<3;j++) box(x-12,61+j*4,24,2,ink);
    } else if(id==='soundings') {
      for(let j=0;j<160;j++) {
        const rise=154-Math.sqrt(6400-(j-80)**2)*.42;
        box(x+j,rise,1,4,ink);
        if(j%10===0) box(x+j,rise-7,2,8,ink);
      }
      {box(x+25,8,1,69,ink);disc(x+25,81,5,ink);box(x+18,85,15,2,ink);box(x+24,87,3,2,hue);}
    } else if(id==='eclipse') {
      box(x+18,26,2,125,ink);box(x+14,32,27,2,ink);
      for(let j=0;j<17;j++) box(x+21+j,34,1,39+roll(19),'#692032');
      for(let j=-6;j<=6;j++) box(x+29+j,51-Math.abs(j),1,2,'#de945a');
      box(x+29,42,1,24,'#de945a');
    } else {
      for(let j=-20;j<=20;j++) box(x+j,51,1,25-Math.abs(j)+roll(6),ink);
      box(x-20,50,41,2,dusk);box(x-2,19,5,31,ink);disc(x,19,3,hue);
    }
  }
  if(id==='soundings') {
    box(0,154,w,45,ridge);
    for(let i=0;i<600;i++) box(roll(w),154+roll(29),1+roll(13),1,roll(3)?ink:hue+'55');
  }
  for(let x=0;x<w;x+=7+roll(11)) {
    const y=166+roll(19);
    box(x,y,4,30,deep);box(x-2,y+4,8,2,deep);
    if(id==='charnel') { box(x+1,y-7,1,7,hue);box(x,y-4,3,3,hue); }
  }
  return canvas;
}

/** The gate's sockets light in sequence as keepers fall. */
export function drawSeal(g: CanvasRenderingContext2D,id: Vigil,x:number,y:number,alive:number,t:number) {
  const {hue,ridge,guards} = VIGILS[id];
  const ink='#110e19';
  const active=alive?'#c99860':hue;
  function box(dx:number,dy:number,w:number,h:number,color:string) {
    g.fillStyle=color;
    g.fillRect(x+dx,y+dy,w,h);
  }
  for (const side of [-1,1]) {
    const u=side*17;
    box(u-4,-41,9,41,ink);
    box(u-2,-41,5,41,ridge);
    box(u-side*3,-41,1,41,active);
    for(const offset of [0,5,36,41]) {
      box(u-6,-offset-4,13,4,ink);
      box(u-5,-offset-4,11,1,active);
    }
    for(let j=0;j<18;j++) {
      const top=Math.round(-55+j*j/23);
      box(side*j,top,1,11,ink);
      box(side*j,top,1,2,active);
      box(side*j,top+8,1,1,ridge);
    }
    if (alive) for(let j=-12;j<=12;j+=3) {
      box(j-1,-22+j*side,4,4,ink);
      box(j,-21+j*side,2,2,'#b39273');
    }
  }
  for(let j=0;j<guards.length;j++) {
    const u=Math.round(7*(j-(guards.length-1)/2));
    const v=-53+Math.round(u*u/23);
    for(let d=-3;d<=3;d++) {
      const r=3-Math.abs(d);
      box(u-r,v+d,1+r*2,1,ink);
      if(r) box(u-r+1,v+d,r*2-1,1,j<guards.length-alive?hue:'#594752');
    }
  }
  if(!alive) for(let j=0;j<13;j++) {
    const v=Math.floor((t*11+j*7)%36);
    box(Math.round(Math.sin(j*17+t)*10),-v-2,1,2,hue);
  }
}

export function drawVigil(ctx: CanvasRenderingContext2D,id: Vigil,w:number,camX:number,camY:number,t:number,scenery?:Pick<ScenerySheets,'walls'|'cities'>) {
  const walls=scenery?.walls, wanted=id+(walls?' carved':'');
  if(!plate || current!==wanted) { plate=paint(id,scenery?.cities); current=wanted; }
  const start=Math.floor(camX*.22);
  for(let x=-start;x<w;x+=plate.width) ctx.drawImage(plate,x,-camY);
  if(walls) {
    // The arcade stands between the city and the road, and slips by at half its pace (T-170).
    const [sx,sy,sw,sh]=WALLS['arcade.'+id]!;
    for(let x=-(((Math.floor(camX*.5)-60)%sw!+sw!)%sw!);x<w;x+=sw!) ctx.drawImage(walls,sx!,sy!,sw!,sh!,x,-camY,sw!,sh!);
  }
  ctx.fillStyle=VIGILS[id].hue+'a0';
  for(let i=0;i<42;i++) {
    const x=Math.round((i*117+Math.sin(i+t)*5-camX*.5+w*4)%w);
    const y=Math.floor(185-(i*37+t*(6+i%8))%168);
    ctx.fillRect(x,y-camY,1,i%4===0?2:1);
  }
}
