// Original choreography. Only the PixelFX core painter is used, never the effect catalogue.
import { writeFileSync } from 'node:fs';
import { createFrame, createFx, clearFrame, composite, fit } from '../../pixelfx/src/core/index.js';
import { Heat, cracks, flare, slash } from './lib/spell.mjs';
import { SIGIL, POWERS } from '../src/game/data/set-boons.ts';
import { Pixmap } from './lib/pixmap.ts';
import { encodePNG } from './lib/png.ts';

const ramps = [
  ['#1e0614','#6a1032','#c8203e','#ff5a4e','#ffb48c','#fff8e0'],
  ['#0a1228','#14406a','#1494a0','#34e6c8','#a8ffe6','#f8ffff'],
  ['#240a10','#7e1c1c','#de4a16','#ff9a24','#ffe07a','#fffde8'],
  ['#160c30','#432074','#8646d0','#ce96ff','#ffdc84','#fffcec'],
];
const {w,h,feet,frames,fps,impact,second}=SIGIL;
const ids=POWERS;
const duration=frames/fps;
const sheet=new Pixmap(w*frames,h*ids.length);
const preview=new Pixmap(w*6,h*ids.length);
const samples=[2,5,7,12,16,20];

const {sin,cos,PI,abs,max,min}=Math;
const cl=v=>max(0,min(1,v));
const out=v=>1-(1-cl(v))**3;
/** A long feather from its root along `g`. */
function pinion(p,x,y,g,L,wide,c,a){
  const ca=cos(g), sa=sin(g), q=(u,v)=>[x+ca*u-sa*v,y+sa*u+ca*v];
  p.poly([q(-1,0),q(L*.3,-wide-1),q(L+1.5,0),q(L*.45,wide+1)],c[0],a);
  p.poly([q(0,0),q(L*.3,-wide),q(L,0),q(L*.45,wide)],c[1],a);
  p.poly([q(0,0),q(L*.3,-wide),q(L,0),q(L*.4,0)],c[2],a);
  p.line(...q(1,0),...q(L*.96,0),c[4],a);
  for(let i=2;i<6;i++)p.line(...q(L*i/7,0),...q(L*i/7+2.6,wide*.7),c[3],a);
}
/** A pointed arch of leaded light, its foot on the floor. */
function lancet(p,x,wide,tall,c,a){
  const top=v=>-tall+(v/wide)**2*wide*1.5;
  for(let v=-wide;v<=wide;v++){
    const y=top(v), edge=abs(v)>wide-1;
    for(let q=y;q<=-1;q++){
      const lead=(Math.round(q)+Math.round(v)*(v<0?1:-1)+300)%7===0;
      p.dot(x+v,q,edge||q<y+1?c[4]:lead?c[0]:q>-tall*.4?c[1]:v<0?c[3]:c[2],edge?a:a*.86);
    }
  }
  p.dot(x,-tall-2,c[5],a);
}

function paint(p,id,f,c) {
  const age=f-impact, u=cl(age/(frames-impact)), fade=min(1,(frames-f)/8);
  const flash=age===0 || (id==='regent' && f===second);
  const ox=id==='dawn'?25:id==='regent'?22:0;
  if(age<0){
    // The relic takes a breath: what it is made of comes in out of the air.
    const k=(f+1)/impact, h=new Heat();
    for(let i=0;i<4;i++){
      const g=f*.7+i*PI/2, r=20*(1-k*.8), pts=[];
      for(let q=0;q<=4;q++)pts.push([ox+cos(g-q*.34)*(r+q*1.6),-19+sin(g-q*.34)*(r+q*1.6)*.7,2.6*(1-q/4)+.3]);
      h.limb(pts);
    }
    h.blob(ox,-19,1.4+k*3.4).draw(p,c,{grain:.3,gain:1.2});
    return;
  }
  if(id==='regent'){
    // The tithe: two cuts from a hand that has never been refused, and what they are owed.
    for(const side of [1,-1]){
      const t=side===1?age:f-second;
      if(t<0||t>=11)continue;
      const k=cl((11.5-t)/8), g=side>0?[-2.5,.55]:[2.5,-.55], a1=g[0]+(g[1]-g[0])*out((t+1.6)/3.4), a0=g[0]+(g[1]-g[0])*out((t-3)/8);
      slash(p,17,-19,24,a0,a1,7.4*k+.6,c,k,.84,side+4);
      slash(p,17,-19,16,a0,a1-side*.2,2.6*k,c,k,.84,side+8);
      const h=new Heat(); for(let i=0;i<5;i++){const m=a0+(a1-a0)*(.35+i*.14); h.limb([[17+cos(m)*25,-19+sin(m)*21,1.8*k+.3],[17+cos(m)*26,-19+sin(m)*21+(5+(i%3)*3)*(.4+t*.16),1.3*k+.2]]);}
      h.draw(p,c.slice(0,5),{grain:.3,gain:1.2,eat:(1-k)*.5});
    }
  } else if(id==='harrier'){
    // Wings that were cut off a storm. They come down once.
    const beat=out(age/5), a=fade;
    for(const s of [-1,1]){
      for(let i=6;i>=0;i--){
        const g=-1.36+i*.2+beat*.62-sin(age*.4-i*.3)*.06, x=s*(5+i*.7), y=-19+i*1.8;
        pinion(p,x,y,s>0?g:PI-g,(41-i*3.6)*(.55+.45*out((age+2)/4)),3.4,c,a);
      }
      for(let i=0;i<4;i++)pinion(p,s*4,-18+i*2.4,s>0?-.5+i*.24+beat*.4:PI+.5-i*.24-beat*.4,15-i*1.6,2.4,[c[0],c[2],c[3],c[4],c[5],c[5]],a);
    }
    if(age<7) for(const s of [-1,1]){ let X=s*7, Y=-8; for(let i=0;i<7;i++){const nx=X+s*6, ny=-6+((i*7+age*5)%9)-5; p.line(X,Y+1,nx,ny+1,c[1]); p.line(X,Y,nx,ny,c[5]); X=nx; Y=ny;} }
    p.glow(0,-18,20,c[2],.3*fade);
  } else if(id==='dawn'){
    // A bonfire with a king's crown standing in the heat of it.
    const h=new Heat();
    for(let i=-3;i<=3;i++)h.lick(25+i*4.4,1,(46-abs(i)*8+5*sin(i*12+age*.9))*out((age+1.5)/3)*fade,5.4-abs(i)*.5,-i*1.8,age*.9+i*1.4);
    h.draw(p,c,{grain:.38,rise:age*5,eat:(1-fade)*.55,gain:1.2,seed:7});
    cracks(p,25,0,24,cl((age+1)/3),c,{seed:3,arms:8,sy:.14,hot:fade});
    const y=-43-age*.4, a=fade;
    p.poly([[11,y+5],[39,y+5],[38,y-1],[12,y-1]],c[0],a);
    for(let i=-2;i<=2;i++){const x=25+6*i, l=i===0?14:i%2?8:11, tx=x+i*1.6; p.poly([[x-4,y],[tx,y-l-1.4],[x+4,y]],c[0],a); p.poly([[x-3,y],[tx,y-l],[x+3,y]],c[2],a); p.poly([[x-3,y],[tx,y-l],[x,y]],c[4],a); p.circle(tx,y-l-1,1.3,c[5],a);}
    p.rect(12,y,27,4,c[2],a); p.line(12,y,38,y,c[5],a); p.line(12,y+3,38,y+3,c[1],a);
    for(let i=-2;i<=2;i++){p.circle(25+i*5,y+1.8,1.3,c[1],a); p.dot(25+i*5,y+1.4,i%2?c[5]:'#ff5a4e',a);}
    p.glow(25,-20,26,c[2],.4*fade);
  } else {
    // The reliquary: seven lancets of leaded glass rise round you, and the rose window turns over them.
    const rise=out((age+1.4)/4), a=fade;
    for(const i of [3,-3,2,-2,1,-1])lancet(p,i*9.4,4,(41-abs(i)*7)*rise,c,a);
    const y=-33-age*.24, r=13.5*rise;
    p.circle(0,y,r+1.6,c[0],a); p.circle(0,y,r,c[1],a);
    for(let i=0;i<8;i++){const g=i*PI/4+age*.06; p.poly([[cos(g)*3,y+sin(g)*3],[cos(g+.3)*r*.66,y+sin(g+.3)*r*.66],[cos(g)*r*.94,y+sin(g)*r*.94],[cos(g-.3)*r*.66,y+sin(g-.3)*r*.66]],c[i%2?3:2],a); p.line(cos(g)*4,y+sin(g)*4,cos(g)*r*.8,y+sin(g)*r*.8,c[5],a); p.circle(cos(g+PI/8)*r*.8,y+sin(g+PI/8)*r*.8,1.3,c[4],a);}
    for(let i=0;i<70;i++){const g=i*PI/35; p.dot(cos(g)*r,y+sin(g)*r,sin(g)>.3?c[3]:c[5],a);}
    p.circle(0,y,3,c[4],a); p.circle(0,y,1.4,c[5],a);
    p.line(-33,0,33,0,c[4],a); p.line(-33,1,33,1,c[1],a);
  }
  if(flash) flare(p,ox,-19,20,1,c,id.length);
  // What is left falls, or drifts, and goes out one by one.
  for(let i=0;i<22;i++){
    const v=age-i%5; if(v<0)continue;
    const x=ox+sin(i*17)*(4+v*(ox?1.23:2.44)), y=-6-(2+i%7*.4)*v+.127*v*v, a=min(fade,1-v/18);
    p.line(x,y,x+sin(i)*2,y+2*a,c[2+i%4],a);
  }
  if(f===frames-1) for(let i=0;i<4;i++)p.px(ox-14+i*9,-10-((i*13)%30),c[4]);
}
for (const [row, id] of ids.entries()) {
  const c = fit(ramps[row % 4], 6);
  const mod = {
    meta: { name: id, duration, loop: false, size: [w, h], origin: [w / 2, feet], fps },
    draw(p, t) {
      if (t < duration - 1e-6) paint(p, id, Math.floor(t * fps + 1e-6), c);
    },
  };
  const fx = createFx(mod, { x: w / 2, y: feet, light: 0.4 });
  const frame = createFrame(w, h),
    tile = new Pixmap(w, h);
  for (let f = 0; f <= frames; f++) {
    if (f) fx.update(1 / fps);
    fx.draw(clearFrame(frame));
    composite(frame, tile.data);
    if (f === frames) {
      if (tile.data.some((v) => v)) throw new Error(id + ' has no clean ending');
      break;
    }
    const ink = frame.color;
    if (!ink.some((v) => v)) throw new Error(id + ' blank ' + f);
    sheet.blit(tile, w * f, row * h);
    if (samples.includes(f)) preview.blit(tile, w * samples.indexOf(f), row * h);
  }
}
writeFileSync(new URL('../src/game/world/rites.png', import.meta.url), encodePNG(sheet));
if (process.argv[2]) writeFileSync(process.argv[2], encodePNG(preview));


