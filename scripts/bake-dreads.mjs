// The dreads themselves are sculpted in art/dreads.ts (T-172); the casts are PixelFX, drawn here. No stock modules.
import { writeFileSync } from 'node:fs';
import { createFrame,createFx,composite,fit,sparkle } from '../../pixelfx/src/core/index.js';
import { Pixmap,hex } from './lib/pixmap.ts';
import { encodePNG } from './lib/png.ts';
import { DREAD_H,DREAD_W,paintDread } from './art/dreads.ts';
import { RUN_FRAMES } from '../src/game/world/gait.ts';
import { RITES,RITE_KEYS } from '../src/game/data/dreads.ts';

const sheet=new Pixmap(12*DREAD_W,4*DREAD_H+RITE_KEYS.length*88);
const ramps=[
  ['#20151f','#503039','#98503a','#d98646','#ffb943','#fff2ac'],
  ['#171532','#313262','#455a96','#699bd2','#83f4ff','#eeffff'],
  ['#241225','#512038','#932649','#de3556','#ff8059','#fff1bb'],
  ['#24132c','#58213d','#9f3f47','#d78235','#ffcf53','#fffbc1'],
];
const sin=Math.sin,cos=Math.cos;
for(let row=0;row<4;row++)for(let f=0;f<12;f++)sheet.blit(paintDread(row,f),f*DREAD_W,row*DREAD_H);
// The two that have legs, running, and the two that fly, on the wing (T-150).
const runs=new Pixmap(RUN_FRAMES*DREAD_W,4*DREAD_H);
for(const [k,row] of [0,2,1,3].entries())for(let f=0;f<RUN_FRAMES;f++)runs.blit(paintDread(row,0,f/RUN_FRAMES),f*DREAD_W,k*DREAD_H);
writeFileSync(new URL('../src/game/world/dreads-run.png',import.meta.url),encodePNG(runs));

// Rasterise each independently authored PixelFX frame at native game resolution.
function fx(w,h,x,y,title,draw) {
  const frame=createFrame(w,h);
  createFx({meta:{name:title,size:[w,h],origin:[x,y],duration:1,fps:30,loop:false},draw},{x,y,light:.36}).draw(frame);
  const cell=new Pixmap(w,h);
  composite(frame,cell.data);
  return cell;
}
for(const [row,key] of RITE_KEYS.entries()){
  const c=fit(ramps[Math.floor(row/2)],6);
  const [width,h]=RITES[key],r=width/2;
  for(let f=0;f<18;f++){
    const cell=fx(64,88,32,80,key,p=>{
      if(f<8){
        const u=(f+1)/8,H=6+(h-6)*(1-u);
        p.line(-r,0,r,0,c[3]);p.line(-r*u,-1,r*u,-1,c[5]);
        for(const s of [-1,1]){
          p.line(s*r,0,s*r,-6,c[4]);p.line(s*r,-6,s*(r-3),-3,c[5]);
          p.line(0,-H-4,s*4,-H,c[4]);p.line(s*4,-H,0,-H+4,c[5]);
          for(let i=3;i<h;i+=6)p.dot(s*(r-1),-i,c[3],.75);
        }
        p.glow(0,-3,r,c[3],u*.24);
        if(f===7)sparkle(p,0,-4,6,c[5],c[3]);
        return;
      }
      const t=f-8,u=t/10,k=Math.min(1,(10-t)/6);
      const stripe=(x,y,x2,y2,col)=>p.line(x,y,x2,y2,c[col],k);
      if(key==='antler'||key==='briar'){
        for(const s of [-1,1])for(let i=0;i<h*k;i++){
          const q=i/h,x=s*(3+q*(r-4)+sin(q*10+u*4)*2);
          stripe(x,-i,x-s*(1+4*(1-q)),-i,2);
          p.dot(x,-i,c[4],k);
          if(i%8===2)stripe(x,-i,x-s*(key==='antler'?5:10),-i-7,5);
          if(key==='briar')p.dot(-x*.6,-i,c[3],k);
        }
        if(key==='briar')for(let j=0;j<8;j++){
          const a=j*.785+u;
          stripe(0,-22,cos(a)*8,-22+sin(a)*8,4);
        }
      }else if(key==='shard'){
        for(let i=0;i<h;i++) {
          const radius=Math.min(1,(h-i)/20,i/9)*r*k;
          stripe(-radius,-i,0,-i,2);stripe(0,-i,radius,-i,4);
          p.dot(-radius,-i,c[5],k);p.dot(radius*.5,-i,c[5],k);
        }
        sparkle(p,0,-56+u*46,9*k,c[5],c[3]);
      }else if(key==='gaze'){
        for(let i=0;i<h;i++) {
          const x=cos(i*.22+u*9)*r;
          stripe(-r*k*.77,-i,r*k*.77,-i,3);
          stripe(-3*k,-i,3*k,-i,5);
          p.dot(x,-i,c[5],k);p.dot(-x,-i,c[2],k);
        }
        for(let i=0;i<36;i++)p.dot(cos(i*.175)*12,-61+sin(i*.175)*6,c[5],k);
      }else if(key==='bite'){
        for(const s of [-1,1]) for(let i=-r;i<=r;i++) {
          const y=-15+s*(15-8*sin(u*Math.PI))*(1-i*i/r/r);
          stripe(i,y,i,y-s*4,2);p.dot(i,y,c[4],k);
          stripe(i,y-s*4,i,y-s*(5+Math.abs(sin(i*.67))*6),5);
        }
      }else if(key==='halo'){
        for(let j=0;j<3;j++) for(let i=0;i<120;i++){
          const a=i*.0524+u*6;
          p.dot(cos(a)*r,-8+sin(a)*6+cos(a)*sin(j*2+u*6)*6,c[3+j],k);
        }
        sparkle(p,0,-8,10*k,c[5],c[3]);
      }else {
        for(let i=-r;i<=r;i++) {
          const y=key==='rush'?-(1-i*i/r/r)*h*k:-(4+Math.abs(sin(i*.62+u*5))*10)*k;
          stripe(i,0,i,y,2);stripe(i,y*.55,i,y,4);p.dot(i,y,c[5],k);
          if(key==='rush' && i%6===0)stripe(i,y,i-7,y+7,5);
        }
      }
      for(let j=0;j<12;j++)p.dot(sin(j*7+u)*(r+3),-((j*13+t*3)%(h+6)),c[4+j%2],k);
      p.glow(0,-7,21,c[3],k*.56);
    });
    sheet.blit(cell,f*64,4*DREAD_H+88*row);
  }
}
writeFileSync(new URL('../src/game/world/dreads.png',import.meta.url),encodePNG(sheet));

const glint=new Pixmap(480,40), gold=fit(ramps[3],6);
for(let f=0;f<12;f++){
  const u=f/12;
  glint.blit(fx(40,40,20,20,'Found',p=>{
    for(let j=0;j<8;j++){
      const a=j*Math.PI/4+.18+u*.4,r=7+u*12;
      const x=cos(a)*r,y=sin(a)*r;
      if(j%2 && f<11) sparkle(p,x,y,1+4*sin(u*Math.PI),gold[5],gold[4]);
      else p.line(x*.76,y*.76,x,y,gold[4],1-u);
    }
    p.glow(0,0,17,gold[4],.4*(1-u));
  }),40*f,0);
}
writeFileSync(new URL('../src/game/world/find-glint.png',import.meta.url),encodePNG(glint));
