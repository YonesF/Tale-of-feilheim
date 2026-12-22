/** Vaulted reliquary. Each bay is painted once on entry, lights run only in view. */
import { BOUTS, RINGS } from '../data/colosseum.ts';
import { TROPHIES } from '../data/trophies.ts';
import { honours, winLabel, type Honours } from '../systems/honours.ts';
import { BAY, HALL_FLOOR, hallWidth, mountX } from './champions.ts';
import { seatRandom as noise } from './gallery.ts';

type Ink = CanvasRenderingContext2D;
const { round, sin, cos, PI } = Math;
const black = '#0c0916', gold = '#c28746', rim = '#ffdd91', shadow = '#553039';
const lettering = ['#ff9380','#d1a5ff','#7ef1e3','#a3caff','#ffaf62'];
const glass = ['#ba4344','#965fd0','#35bcb7','#517ccc','#be642e'];

function box(g: Ink, x: number, y: number, w: number, h: number, colour: string) {
  g.fillStyle = colour;
  g.fillRect(round(x),round(y),round(w),round(h));
}
function line(g: Ink, x: number, y: number, a: number, b: number, c: string, w = 1) {
  const n = Math.max(1, Math.ceil(Math.max(Math.abs(x-a), Math.abs(y-b))));
  for (let i=0;i<=n;i++) box(g, x+(a-x)*i/n, y+(b-y)*i/n, w,w,c);
}
function glow(g: Ink, x: number, y: number, radius: number, colour: string) {
  const grad = g.createRadialGradient(x,y,0,x,y,radius);
  grad.addColorStop(0,colour);
  grad.addColorStop(1,colour.slice(0,7)+'00');
  g.fillStyle = grad;
  g.fillRect(x-radius,y-radius,2*radius,2*radius);
}
function label(g: Ink, text: string, x: number, y: number, c: string, size=12, width=104) {
  g.textAlign = 'center';
  g.font = size+'px "Jersey 10", monospace';
  g.fillStyle = black;
  g.fillText(text,x,y+1,width);
  g.fillStyle = c;
  g.fillText(text,x,y,width);
}
function jewel(g: Ink, x: number, y: number, n: number, colour: string) {
  for(let j=-n;j<=n;j++) {
    const w=n-Math.abs(j);
    box(g,x-w,y+j,2*w+1,1,colour);
  }
}
function flame(g: Ink,x: number,y: number,t: number) {
  const f = sin(13*t + x) + sin(7*t + y);
  glow(g,x,y,26+f*2,'#ff7b2859');
  for(let i=0;i<9+f;i++) {
    const w=round(2-i*.22);
    box(g,x-w+sin(i*.7+t*7),y-i,2*w+1,1,i<3?'#fff8b8':i<6?'#ffaf42':'#d94e21');
  }
  box(g,x-4,y+1,9,2,gold);
  box(g,x-3,y+3,7,2,shadow);
  box(g,x-1,y+5,3,4,gold);
}

/** Open vellum register on an iron lectern, with a trailing crimson marker. */
function register(g: Ink, t: number) {
  g.save();
  g.translate(118,HALL_FLOOR);
  box(g,-11,-3,22,3,black);
  box(g,-9,-3,18,1,gold);
  box(g,-4,-18,8,15,black);
  box(g,-3,-16,6,12,shadow);
  box(g,-2,-16,1,12,gold);
  for (const d of [-1,1]) {
    for (let i=0;i<12;i++) {
      const y = -18 - round(2*sin(i*.24));
      box(g,i*d,y-7,1,11,black);
      box(g,i*d,y-6,1,9,'#8e3f3a');
      if (i>9) continue;
      box(g,i*d,y-7,1,8,gold);
      box(g,i*d,y-7,1,6,i===0?'#846044':rim);
      if(i>1 && i<9) for(const j of [3,5]) box(g,i*d,y-j,1,1,'#ad7046');
    }
    line(g,10*d,-15,3*d,-7,gold);
  }
  box(g,3,-21,2,11,'#c13546');
  box(g,3,-11,2,1,rim);
  glow(g,0,-25,23,'#ffb34840');
  for(let i=0;i<4;i++) box(g,sin(i*4+t)*7,-27-(i*7+t*5)%16,1,1,rim);
  g.restore();
}

export function hallDoor(g: Ink,x: number,y: number,t: number, exit=false) {
  g.save();
  g.translate(round(x),round(y));
  for(const [w,c] of [[24,black],[22,gold],[21,shadow],[19,'#936049'],[17,black]] as const) {
    box(g,-w,-38,w*2,38,c);
    for(let j=0;j<w;j++) box(g,-w+j,-38-j,2*(w-j),1,c);
  }
  for(let i=-14;i<=14;i+=4) {
    const h=49-Math.abs(i);
    box(g,i,-h,3,h,'#352135');
    box(g,i,-h,1,h,'#633641');
  }
  for(const s of [-1,1]) {
    for(const j of [-31,-12]) box(g,s*10-6,j,13,2,gold);
    flame(g,s*23,-27,t+s);
  }
  jewel(g,0,-38,8,black);
  jewel(g,0,-38,6,gold);
  jewel(g,0,-38,4,'#74232e');
  jewel(g,0,-38,2,rim);
  box(g,-17,-3,34,3,'#ed9b48');
  glow(g,0,-1,24,'#ffc3576a');
  box(g,-30,-59,60,13,black);
  box(g,-30,-59,60,1,gold);
  label(g,exit?'Colosseum':'Champions',0,-49,rim,12,56);
  g.restore();
}

// A matched pair of arms behind the boss shield.
function arm(g: Ink, type: typeof TROPHIES[number]['arms'], side: number) {
  g.save();
  g.scale(side,1);
  line(g,13,28,32,-19,black,4);
  line(g,14,28,33,-19,gold,2);
  line(g,15,28,34,-19,shadow);
  jewel(g,15,29,3,rim);
  if(type==='blade' || type==='spear') {
    const h = type==='spear'?15:26;
    for(let i=0;i<h;i++) {
      const w = round((type==='spear'?4:3)*Math.min(1,(h-i)/9));
      const x = 29+i*.39;
      box(g,x-w,-6-i,w*2+2,1,black);
      box(g,x-w+1,-6-i,w,1,'#8893b2');
      box(g,x,-6-i,w+1,1,'#fff2d7');
    }
    if(type==='blade') line(g,21,-10,36,-4,rim,2);
  } else if(type==='bow' || type==='hook' || type==='scythe') {
    const bow=type==='bow';
    const radius=bow?27:13;
    for(let j=0;j<34;j++) {
      const a= j/33 * (bow?2.6: type==='hook'?4.6:2.25) - 1.55;
      box(g,27+cos(a)*13,(bow?0:-15)+sin(a)*radius,Math.max(1,4-j*.11),2,j%6?rim:gold);
    }
    if (bow) line(g,27,-26,34,23,'#c9a890');
  } else if(type==='axe') {
    for(let j=-10;j<=10;j++) {
      const x=round(j*j*.043);
      box(g,32-x,-17+j,12+x,1,'#7b6b77');
      box(g,43-x,-17+j,3,1,'#ffefc3');
    }
    jewel(g,32,-17,4,gold);
  } else if(type==='bell') {
    for(let j=0;j<14;j++) {
      const w=round(2+Math.sqrt(j)*1.4);
      box(g,34-w,-24+j,2*w+1,1,j%5?gold:rim);
      box(g,34-w+2,-24+j,2,1,rim);
    }
    jewel(g,34,-9,2,rim);
  } else {
    for(let i=0;i<8;i++) line(g,33,-18,33+10*cos(i*PI/4),-18+10*sin(i*PI/4),rim,2);
    jewel(g,33,-18,8,gold);
    jewel(g,33,-18,5,shadow);
    jewel(g,33,-18,3,rim);
  }
  g.restore();
}

function mount(g:Ink,i:number,h:Honours) {
  const piece=TROPHIES[i]!;
  for(const s of [-1,1]) arm(g,piece.arms,s);
  for(let j=-24;j<=30;j++) {
    const w=Math.min(22,18+(j+24),round((31-j)*1.45));
    box(g,-w,j,w*2+1,1,j%6===0?rim:gold);
    if(w>2 && j>-23) box(g,2-w,j,w*2-3,1,'#241425');
  }
  glow(g,0,0,28,piece.light+'63');
  const palette:Record<string,string>={w:'#fff5da',h:'#e5c7a2',m:piece.metal,s:'#4c3545',x:black,g:gold,y:rim,e:piece.light};
  for(const outline of [true,false]) for(const [j,row] of piece.rows.entries()) {
    for(let k=0;k<row.length;k++) {
      const c=row[k]!;
      if(c==='.') continue;
      for(const s of [-1,1]) {
        const x=s*(row.length-1-k)*2-1, y=2*j-16;
        if(outline) box(g,x-1,y-1,4,5,black);
        else {
          box(g,x,y,2,2,palette[c]!);
          if(c==='m') box(g,x,y+1,2,1,'#190e234d');
          if(c==='e') box(g,x,y,1,1,'#fff6cd');
        }
      }
    }
  }
  // The two sockets are filled only with gifts carried through a victorious bout.
  for(const s of [-1,1]) {
    const lit=s<0?h.ruby:h.azure;
    const x=s*34;
    jewel(g,x,24,7,shadow);
    jewel(g,x,24,6,lit?rim:gold);
    jewel(g,x,24,5,black);
    if(!lit) continue;
    const c=s<0?'#ff4561':'#4de5f9';
    glow(g,x,24,14,c+'87');
    if(s<0) {
      jewel(g,x,25,3,c);
      box(g,x-1,20,3,3,rim);
      box(g,x-1,24,1,2,'#fff');
    } else {
      for(let j=-3;j<=3;j++) box(g,x-Math.abs(j),24+j,1+2*Math.abs(j),1,Math.abs(j)===3?rim:c);
    }
  }
}

function bay(g:Ink,i:number,h:Honours) {
  const b=BOUTS[i]!, colour=glass[b.ring]!;
  g.save();
  g.translate(mountX(i),HALL_FLOOR);
  // Lancet glass, narrow stone ribs, a velvet swallowtail and a little rose window.
  for(let j=0;j<147;j++) {
    const w=Math.min(56,round(Math.sqrt(j)*6.5));
    box(g,-w,-199+j,2*w,1,'#423244');
    if(w>4) box(g,3-w,-199+j,2*w-6,1,black);
    if(w>8) box(g,6-w,-199+j,2*w-12,1,'#22203a');
  }
  for(let j=0;j<76;j++) {
    const x=(noise(j,i)-.5)*94,y=-191+noise(i,j)*116;
    if(x*x<(y+196)*35) box(g,x,y,1,1,colour);
  }
  for(const s of [-1,1]) {
    for(const x of [17,38,48]) box(g,x*s,-184+x,2,134-x,black);
    const pole=s*45;
    box(g,pole-8,-174,17,2,gold);
    for(let j=-6;j<=6;j++) {
      box(g,pole+j,-172,1,115-Math.abs(j),colour+'75');
      if (j%4===0) box(g,pole+j,-172,1,113-Math.abs(j),'#0d0d233d');
    }
    box(g,s*45-6,-139,1,82,gold);
    box(g,s*45+6,-139,1,82,shadow);
    jewel(g,s*45,-124,4,gold);
    jewel(g,s*45,-124,2,black);
  }
  glow(g,0,-155,70,colour+'60');
  for(let j=0;j<12;j++) {
    const a=j*PI/6;
    jewel(g,16*cos(a),-155+16*sin(a),5,black);
    jewel(g,16*cos(a),-155+16*sin(a),4,colour);
    jewel(g,16*cos(a),-155+16*sin(a),2,rim);
  }
  jewel(g,0,-155,11,gold);
  jewel(g,0,-155,10,black);
  label(g,String(i+1),0,-151,rim,12);
  box(g,-42,-137,84,13,black);
  label(g,RINGS[b.ring]!.name,0,-127,lettering[b.ring]!,12,80);
  g.save();
  g.translate(0,-94);
  if(h.wins) mount(g,i,h);
  else {
    jewel(g,0,0,25,'#15121f');
    jewel(g,0,0,22,'#564050');
    jewel(g,0,0,21,'#221b2a');
    for(const s of [-1,1]) for(let j=-5;j<=5;j++) {
      const x=j*5*s;
      box(g,x-3,j*4-1,6,4,'#776170');
      box(g,x-2,j*4,4,2,black);
    }
    box(g,-4,-9,9,9,'#957353');
    box(g,-2,-7,5,6,black);
    box(g,-7,-3,15,12,shadow);
    box(g,-6,-3,13,10,gold);
    jewel(g,0,1,2,black);
    box(g,-1,2,3,4,black);
  }
  g.restore();
  for(const [j,w] of [51,49,46,44,43,44,48,50].entries()) {
    box(g,-w,-26+3*j,w*2,3,j%2?'#231927':'#433041');
    box(g,-w,-26+3*j,w*2,1,j%2?'#392536':'#735244');
  }
  box(g,-54,-60,108,35,h.wins?gold:'#504050');
  box(g,-53,-59,106,33,black);
  box(g,-51,-57,102,29,'#291c29');
  label(g,b.name,0,-46,h.wins?'#ffe3ae':'#c3aebb',13,98);
  label(g,winLabel(h),0,-33,h.wins?'#ffbd58':'#96879c',12,94);
  g.restore();
}

export function makeHall(flags:Record<string,boolean>) {
  const c=document.createElement('canvas');
  c.width=hallWidth;
  c.height=240;
  const g=c.getContext('2d')!;
  box(g,0,0,hallWidth,240,black);
  for(let y=0;y<208;y+=9) for(let x=-8;x<hallWidth;x+=16) {
    box(g,x+y%2*8,y,15,8,noise(x,y)>.5?'#231c2d':'#201928');
  }
  const records=BOUTS.map((_,i)=>honours(flags,i));
  records.forEach((h,i)=>bay(g,i,h));
  for(let x=BAY;x<hallWidth;x+=BAY) {
    for(const s of [-1,1]) {
      box(g,x+s*5-2,0,5,208,'#493040');
      box(g,x+s*5-2,0,1,208,'#976544');
      box(g,x+s*5,0,1,208,'#654452');
    }
    for(const y of [32,118,183,195,202]) {
      box(g,x-10,y,21,6,shadow);
      box(g,x-10,y,21,1,gold);
      box(g,x-7,y+2,15,2,'#2a1929');
    }
    jewel(g,x,135,6,gold);
    jewel(g,x,135,4,black);
  }
  for(let y=208;y<240;y+=8) for(let x=-16;x<hallWidth;x+=32) {
    box(g,x+y%16*2,y,31,7,'#382a3a');
    box(g,x+y%16*2,y,31,1,'#876152');
  }
  box(g,0,211,hallWidth,15,'#54182c');
  for(const y of [212,224]) box(g,0,y,hallWidth,1,gold);
  for(let x=0;x<hallWidth;x+=16) jewel(g,x,218,2,'#a94b3a');
  const won = records.filter(r=>r.wins).length;
  for(const x of [56,hallWidth-56]) {
    glow(g,x,100,68,'#953b3050');
    box(g,x-49,74,98,46,black);
    for (const s of [-1,1]) {
      const edge=x+s*48;
      line(g,edge,75,edge,119,gold);
      for (const y of [75,119]) {
        line(g,edge,y,x,y,gold);
        jewel(g,edge,y,3,shadow);
        jewel(g,edge,y,1,rim);
      }
      line(g,x+s*21,105,x+s*35,105,gold);
      jewel(g,x+s*37,105,2,rim);
      line(g,x+s*33,39,x+s*33,74,shadow,2);
      for(let j=39;j<74;j+=5) box(g,x+s*33,j,1,3,gold);
    }
    jewel(g,x,75,7,shadow);
    jewel(g,x,75,5,gold);
    jewel(g,x,75,3,'#a93036');
    label(g,'Champions',x,94,rim,18);
    label(g,won+' / '+records.length,x,110,'#fff3cc',14);
  }
  return (ctx:Ink,camX:number,camY:number,w:number,t:number) => {
    ctx.save();
    ctx.translate(-camX,-camY);
    ctx.drawImage(c,0,0);
    for(let x=BAY;x<hallWidth;x+=BAY) {
      if(x<camX-40 || x>camX+w+40) continue;
      flame(ctx,x,142,t ? t+x : 0);
      glow(ctx,x,205,32,'#ff933428');
    }
    for(let i=0;i<records.length;i++) {
      const x=mountX(i);
      if(!records[i]!.wins || x<camX-64 || x>camX+w+64) continue;
      for(let k=0;k<10;k++) {
        const u=(noise(i,k)+t*.21)%1;
        ctx.globalAlpha=sin(u*PI);
        box(ctx,x+noise(k,i)*88-44+3*sin(u*7),145-62*u,1,1,k%3?rim:glass[BOUTS[i]!.ring]!);
      }
    }
    ctx.globalAlpha=1;
    if(camX < 142) register(ctx,t);
    for(const x of [56,hallWidth-56]) if(x>=camX-48 && x<=camX+w+48) hallDoor(ctx,x,208,t,true);
    ctx.restore();
  };
}
