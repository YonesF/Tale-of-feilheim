// Original choreography. Only the PixelFX core painter is used, never the effect catalogue.
import { writeFileSync } from 'node:fs';
import { createFrame, createFx, clearFrame, composite, fit } from '../../pixelfx/src/core/index.js';
import { SIGIL, POWERS } from '../src/game/data/set-boons.ts';
import { Pixmap } from './lib/pixmap.ts';
import { encodePNG } from './lib/png.ts';

const ramps = [
  ['#470f38','#a11547','#ff2845','#ff9067','#fff7d2'],
  ['#17234b','#116486','#14d6c0','#91ffdf','#f2ffff'],
  ['#681939','#da3617','#ff8f1c','#ffe470','#fffde6'],
  ['#361960','#8440c9','#ce93ff','#ffd36a','#fffae7'],
];
const {w,h,feet,frames,fps,impact,second}=SIGIL;
const ids=POWERS;
const duration=frames/fps;
const sheet=new Pixmap(w*frames,h*ids.length);
const preview=new Pixmap(w*6,h*ids.length);
const samples=[2,5,7,12,16,20];

function paint(p,id,f,c) {
  const age=f-impact, fade=Math.min(1,(frames-f)/9);
  const flash=age===0 || (id==='regent' && f===second);
  const ox=id==='dawn'?25:id==='regent'?22:0;
  const star=(x,y,r,a=1)=>{
    p.line(x-r,y,x+r,y,c[2],a);
    p.line(x,y-r*1.7,x,y+r*1.7,c[3],a);
    p.px(x,y,c[4],a);
    p.glow(x,y,r*3,c[2],.5*a);
  };
  const ring=(x,y,rx,ry,angle,alpha)=>{
    for(let i=0;i<150;i++){
      const a=i*Math.PI/75;
      const dx=rx*Math.cos(a), dy=ry*Math.sin(a);
      p.px(x+dx*Math.cos(angle)-dy*Math.sin(angle),y+dy*Math.cos(angle)+dx*Math.sin(angle),c[i%25<6?4:2],alpha);
    }
  };
  if(age<0){
    const r=5-age*3;
    for(let i=0;i<4;i++){
      const a=f*.33+i*Math.PI/2;
      star(ox+r*Math.cos(a),-19+r*.75*Math.sin(a),1+f*.36);
    }
    ring(ox,-19,r,r*.35,f*.4,.8);
    return;
  }
  if(flash) star(ox,-19,9);
  if(id==='regent'){
    // Two opposing edges sweep out an X, leaving ruby splinters.
    for(const side of [1,-1]){
      const t=side===1?age:f-second;
      if(t<0 || t>=10) continue;
      const a=1-t/10;
      ring(23,-17,21*a,13*a,side*t*.18,.6*a);
      for(let j=0;j<=80;j++){
        const u=j/80, x=1+46*u, y=-20+side*(37*u-18)+Math.sin(u*Math.PI)*(5+t*.55);
        const width=Math.sin(Math.PI*u)*a*9;
        for(let k=0;k<width;k++)p.px(x,y+k,c[k<1?4:k<2?3:k<4?2:1],Math.min(1,a*2));
        if(j%8===0)p.glow(x,y,8,c[2],a*.5);
      }
      star(45-t,-20+side*16,5*a,a);
    }
  } else if(id==='harrier'){
    // Fanned pinions sweep down, then break into lightning.
    for(const s of [-1,1]){
      for(let i=5;i>=0;i--){
        const x=s*(47-i*3-age*.55),y=-45+i*6+Math.sin(age*.33-i*.16)*6+age*.65;
        const k=s*(21-i*1.35), b=-27+i*3;
        p.tri(s*6,-10,k,b,x,y,c[1],fade);
        p.tri(k,b,k+s*4,b+7,x,y+2,c[0],fade);
        p.tri(k,b,k+s*3,b+5,x,y,c[2],fade);
        p.line(k,b,x,y,c[3],fade);
        p.glow(k,b,11,c[2],.32*fade);
        p.line(k,b,k-s*9,-12,c[4],fade);
        if(i%2===0)star(x,y,2*fade,fade);
      }
      for(let i=1;i<=40;i++){
        const y=-14+Math.sin(i*.22+age*.4)*4;
        p.px(s*i,y+Math.sin(i*4+f)*1.4,c[4],fade);
      }
    }
  } else if(id==='dawn'){
    // Seven tapered tongues under a suspended solar crown.
    for(let i=-3;i<=3;i++){
      const x=25+i*4,top=-(43-Math.abs(i)*7+6*Math.sin(i*12+age*.9))*fade;
      for(let j=0;j<3;j++){
        const r=6-j*1.8;
        p.tri(x-r,0,x+r,0,x+4*Math.sin(age+i),top*(1-j*.25),c[j+1],fade);
      }
    }
    const y=-40-age*.43;
    for(let i=-2;i<=2;i++){
      const x=25+6*i, h=i===0?13:i%2?7:10;
      p.tri(x-4,y,x+4,y,x+i*2,y-h,c[3],fade);
      star(x+i*2,y-h,2.4,fade);
    }
    p.line(10,y+2,40,y+2,c[4],fade);
    ring(25,-2,17,4,0,fade);
    p.glow(25,-20,30,c[2],.8*fade);
  } else {
    // Gilded reliquary with a turning rose window and pointed arches.
    const y=-32-age*.27;
    ring(0,y,13,13,0,fade);
    for(let j=0;j<8;j++){
      const a=j*Math.PI/4+age*.07;
      ring(6*Math.cos(a),y+6*Math.sin(a),6,2.5,a,fade*.7);
    }
    star(0,y,5,fade);
    for(const s of [-1,1]){
      for(let i=0;i<3;i++){
        const x=s*(16+i*6), top=-39+i*6-age*.3;
        p.line(x,top,x,-6,c[1],fade);
        p.line(x+s,top,x+s,-10,c[3],fade);
        p.line(x,top,x-s*6,top-6,c[2],fade);
        star(x,top,3,fade);
      }
      p.line(s*29,-8,0,2,c[3],fade);
    }
    ring(0,-5,31,6,0,fade);
  }
  // Fragments follow a ballistic path with staggered lifetimes.
  for(let i=0;i<28;i++){
    const u=age-i%5;
    if(u<0)continue;
    const x=ox+Math.sin(i*17)*(4+u*(ox?1.23:2.44));
    const y=-6-(2+i%7*.4)*u+.127*u*u;
    const a=Math.min(fade,1-u/18);
    if(i%6===0)star(x,y,2*a,a);
    else p.line(x,y,x+Math.sin(i),y+2*a,c[2+i%3],a);
  }
}
for (const [row, id] of ids.entries()) {
  const c = fit(ramps[row % 4], 5);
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


