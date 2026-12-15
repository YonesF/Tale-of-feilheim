/** Painted animatic. Each four-up plate is sampled directly, keeping its original pixels editable. */
import { action } from './action.js';
import { actors } from './actors.js';
import { W,H,canvas } from './cel.js';
import { particles, fogBand } from './fx.js';
import { title, subtitleLine, captions } from './hud.js';
import { SHOTS, VO, CUES, T, DUR, seg, smooth } from './story.js';
import { sfxEvents } from './sound-events.js';

const qs = new URLSearchParams(location.search);
const screen = document.getElementById('gl');
const g = screen.getContext('2d',{alpha:false});
const [,e] = canvas(W,H), [sub,c] = canvas(W,H);
const sheets = await Promise.all(Array.from({length:6},async (_,i)=>{
  const im = new Image();
  im.src = 'plates/'+i+'.png';
  await im.decode();
  return im;
}));
await Promise.all(['400 60px "IM Fell English"','italic 400 54px "IM Fell English"','700 52px "Alegreya Sans"'].map(f=>document.fonts.load(f)));
const seconds = str => str.split(':').reduce((a,v)=>60*a+Number(v),0);
const spans = (await (await fetch('subtitles_en.vtt')).text()).trim().split(/\r?\n\r?\n/).slice(1).map(block=>{
  const [id,time,...lines] = block.split(/\r?\n/);
  const [a,b] = time.split(' --> ').map(seconds);
  return {id:id.split(':')[0],a,b,text:lines.join(' '),nocap:id.endsWith(':title')};
});
// In, plate, initial and final scale, focal point, dissolve length.
const shots = [
  [1.6,0,1.23,1,.18,.53,0],[8.6,1,1,1.12,.51,.58,.35],
  [11.6,2,1.16,1,.82,.48,0],[17.6,3,1,1.17,.53,.47,.48],
  [23.6,4,1,1.26,.5,.38,.48],[28.6,5,1,1.26,.62,.31,0],
  [T.eyeCut,6,1.06,1.3,.55,.46,0],[33.6,7,1.18,1,.83,.27,0],
  [38.6,8,1.18,1.2,.52,.52,.32],[43.6,9,1.15,1,.72,.3,0],
  [46.6,10,1,1.25,.49,.55,0],[52.6,11,1,1.17,.63,.28,0],
  [T.clash1-4/24,12,1.25,1,.58,.4,0],[T.fragB,13,1.04,1.23,.52,.44,0],
  [T.fragC,12,1.74,1.37,.55,.38,0],[T.fragD,14,1.25,1,.46,.38,0],
  [T.fragE,15,1,1.1,.42,.64,0],[65.6,16,1,1.15,.48,.45,0],
  [68.6,17,1.39,1,.21,.25,0],[72.6,16,1.15,1,.56,.42,.6],
  [75,18,1,1.12,.52,.42,2.6],[81.6,19,1,1.26,.84,.69,.65],
  [86.6,19,1.8,1.94,.85,.75,0],[88.85,20,1.16,1,.33,.75,.8],
];
function wash(color,alpha) {
  g.save(); g.globalAlpha=Math.min(1,Math.max(0,alpha)); g.fillStyle=color; g.fillRect(0,0,W,H); g.restore();
}
function plate(i,t,alpha) {
  const [start,id,z0,z1,x,y] = shots[i];
  const u=seg(t,start,shots[i+1]?.[0]??DUR);
  if(actors(g,id,t,u,alpha))return;
  const im=sheets[Math.floor(id/4)], n=id===20?1:2;
  const w=im.width/n,h=im.height/n;
  const zoom=z0+(z1-z0)*(.6*u+.4*smooth(u));
  const sw=Math.min(w-26,(h-20)*W/H)/zoom, sh=sw*H/W;
  const pan=id===8?.88-.75*u:x;
  g.globalAlpha=alpha;
  g.drawImage(im,w*(id%2)+12+(w-24-sw)*pan,h*(Math.floor(id/2)%2)+9+(h-18-sh)*y,sw,sh,0,0,W,H);
  g.globalAlpha=1;
}
function light(x,y,r,col,a) {
  const grd=g.createRadialGradient(x,y,0,x,y,r);
  grd.addColorStop(0,col); grd.addColorStop(1,col+'00');
  g.save(); g.globalCompositeOperation='screen'; wash(grd,a); g.restore();
}
const shade=g.createLinearGradient(0,0,0,H);
shade.addColorStop(0,'#09091944'); shade.addColorStop(.54,'#09091900'); shade.addColorStop(1,'#030415a0');
let texts=[];
function render(t) {
  texts=[];
  const i=shots.findLastIndex(s=>s[0]<=t);
  wash('#050609',1);
  if(i<0)return;
  e.clearRect(0,0,W,H);
  const [start,id,,,,,fade]=shots[i];
  const a=fade?smooth(seg(t,start,start+fade)):1;
  if(a<1)plate(i-1,t,1);
  plate(i,t,a);
  action(g,id,t);
  if(id<4) particles(g,e,'petal',{n:id===3?36:16,t,vx:65,vy:46,size:[4,12],a:.77,seed:id+1});
  if(id>=7 && id<=17) particles(g,e,'ember',{n:id>=12?74:24,t,vx:47,vy:-83,size:[2,6],a:.69});
  if(id>=16) fogBand(g,790,240,'#869fc8',.12,t,24);
  if(id===6)light(1060,485,360,'#ff1232',.66*Math.exp(-5*Math.abs(t-T.glint)));
  if(id===2)light(710,262,155,'#fff2c6',.53*Math.exp(-7*Math.abs(t-16.55)));
  if(id===19) light(1700,690,250,'#ff9e30',(.26+.045*Math.sin(t*13))*seg(t,86.6,88.2));
  for(const hit of [T.clash1,T.clash2,T.fragC]) {
    if(t>=hit && t<hit+.27) light(1070,hit===T.clash2?630:320,990,'#ffe2a3',.78*Math.exp(-13*(t-hit)));
  }
  wash(shade,1);
  if(id===16 && t<69) wash('#050609',smooth(seg(t,66.6,68.3)));
  if(id===17) wash('#050609',1-seg(t,68.6,69));
  if(t>=9 && t<11.6) texts.push(title(g,e,'AURELHEIM',{mode:'gold',size:124,y:195,k:smooth(seg(t,9,10.1))}));
  if(t>=T.title2) {
    const out=seg(t,93,93.8);
    texts.push(title(g,e,'FEILHEIM',{mode:'silver',size:150,y:300,k:smooth(seg(t,90.4,91.6)),out}));
    texts.push(subtitleLine(g,e,'The Forgotten Oath',{size:54,y:420,a:smooth(seg(t,90.9,91.7))*(1-out)}));
  }
  if(qs.has('poster')) {
    wash('#120a2160',1);
    subtitleLine(g,e,'The Fall of the',{y:340,size:74});
    title(g,e,'GOLDEN CROWN',{mode:'gold',size:146,y:480});
  }
  wash('#050609',1-smooth(seg(t,1.6,2.7))+smooth(seg(t,93.6,94.2)));
  if(!qs.has('nosub'))window.drawCaptions(t);
}
Object.assign(window,{render,DUR,SPANS:spans,LOAD_ERRORS:[],TEXTS:t=>{render(t);return texts;},
  drawCaptions(t){if(captions(c,t,spans))g.drawImage(sub,0,0);},
  EV:[...VO.map(v=>({...v,type:'vo'})),...CUES.map(v=>({...v,type:'cue'})),...sfxEvents()].sort((a,b)=>a.t-b.t)});
render(Number(qs.get('t')??10));
window.READY=true;
