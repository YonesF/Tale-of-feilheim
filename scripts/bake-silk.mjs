// Widow of Hooks. Original PixelFX silk, baked at game resolution. Run node scripts/bake-silk.mjs.
import { writeFileSync } from 'node:fs';
import { hex, createFrame, createFx, composite } from '../../pixelfx/src/core/index.js';
import './lib/spell.mjs'; // what fades tears away in clumps
import { SILK as S } from '../src/game/data/arts.ts';
import { Pixmap } from './lib/pixmap.ts';
import { encodePNG } from './lib/png.ts';

const { sin, cos, PI, round, max, min } = Math;
const frames = S.unfold + S.shimmer + S.snap;
const sheet = new Pixmap(S.cell * frames, S.high * (S.rows + 1));
const ink = hex('#1d172b'), dim = hex('#8290ac'), light = hex('#cadbe4'), pearl = hex('#faffff');
const mix = (a, b, t) => a + (b - a) * t;
function weave(p, row, f) {
  const phase = (f - S.unfold) * 2 * PI / S.shimmer;
  const grow = min(1, (f + 1) / S.unfold);
  const tear = max(0, 1 - (frames - f - 1) / S.snap);
  const open = 1 - (1 - grow) ** 2;
  const hub = [[-4,-8], [5,-7], [-1,-9]][row];
  // Each snare hangs between two tufts of silk. The short bottom ribs stick to the sand.
  const pins = [[-27,-1],[-24,-9],[-26,-18],[-15,-12],[-6,-19],[6,-13],[18,-19],[22,-11],[27,-6],[27,0],[13,-1],[4,0],[-9,-1],[-18,0]];
  const point = (i, r) => {
    const [x,y] = pins[i % pins.length];
    const lift = y < -5 ? 3 * sin(i * 3 + row * 4) + 2 * sin(grow * PI) : 0;
    return [round(mix(hub[0],x,r) * open), round(mix(hub[1], y + lift,r) * grow * (1 - tear ** 2))];
  };
  function strand([x,y], [u,v], c, alpha) {
    p.line(x,y+1,u,v+1,ink,0.66 * alpha);
    p.line(x,y,u,v,c,alpha);
  }
  p.ellipse(0,0,27 * open,1.7,ink,0.55 * (1-tear));
  for (let i=0;i<pins.length;i++) {
    const alpha = max(0, 1 - tear * (1.1 + 0.7 * sin(i) ** 2));
    strand(point(i,tear), point(i,1), i%2 ? light : dim, alpha);
    if (i>=10) continue;
    for (let j=2;j<=3;j++) {
      const r = j * 0.31 + 0.035 * sin(i * 9 + row);
      if (grow < r || (j===3 && (i+row)%4===1) || tear > 0.13 * ((i+j)%6)) continue;
      const a = point(i,r), b = point(i+1,r);
      const m = [round((a[0]+b[0])/2),round((a[1]+b[1])/2 + r*2.8)];
      const shine = cos(phase - i * 0.55 - j * 0.6);
      const c = shine > 0.83 ? pearl : shine > 0.1 ? light : dim;
      strand(a,m,c,alpha);
      strand(m,b,c,alpha);
      if (j===3 && shine>0.90) {

        p.line(m[0]-1,m[1],m[0]+1,m[1],pearl,alpha);
        p.line(m[0],m[1]-1,m[0],m[1]+1,pearl,alpha);
      }
    }
  }
  if (tear || grow < 1) for (let i=0;i<8;i++) {
    const k = tear || grow;
    const x = round(29 * sin(i*7) * k);
    const y = -round((10 + 12 * sin(i) ** 2) * sin(k*PI));
    p.line(x,y,x+1,y-1,pearl,1-k);
  }
}
function knot(p,f) {
  p.ellipse(0,-8,5,5,ink,0.85);
  for (let i=0;i<6;i++) {
    const a = (i+f/4)*PI/3;
    const x = round(5*cos(a)), y = round(5*sin(a));
    p.line(x,y-8,-y,x-8,i%2 ? light : dim,1);
    p.line(x,y-8,-x,-y-8,pearl,0.8);
  }

}
for (let row=0;row<=S.rows;row++) for (let f=0;f<frames;f++) {
  const frame = createFrame(S.cell,S.high), cell = new Pixmap(S.cell,S.high);
  createFx({
    meta: { name: 'widow-silk', size: [S.cell,S.high], origin: [32,25], duration: 1, fps: frames, loop: false },
    draw(p) { if (row===S.rows) knot(p,f); else weave(p,row,f); },
  }, { x:S.cell/2, y:S.high-3, light:0.5 }).draw(frame);
  composite(frame,cell.data);
  sheet.blit(cell,f*S.cell,row*S.high);
}
writeFileSync(new URL('../src/game/world/widow-silk.png',import.meta.url),encodePNG(sheet));
