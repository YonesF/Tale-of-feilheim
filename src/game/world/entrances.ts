/** T-161. Stage directions for the gong-to-bell interval. All displacements are visual only. */
import { drawRoadSprite, drawAshMound } from './road-art.ts';
import type { Sfx } from '../../scripts/sound.ts';
import type { Pose } from './gallery.ts';
import { COLOSSEUM } from '../data/colosseum.ts';

export interface Entrance {
  kind: string;
  color: string;
  cue: Sfx;
  answer: 'galleryGasp' | 'galleryClap' | 'galleryStamp' | 'cheer' | 'rattle';
  anticipation: Pose;
  reaction: Pose;
  dissent: Pose;
  impact: number;
}

function scene(kind:string, color:string, cue:Sfx, answer:Entrance['answer'], anticipation:Pose,
  reaction:Pose, dissent:Pose, impact:number): Entrance {
  return {kind,color,cue,answer,anticipation,reaction,dissent,impact};
}

// The last number is the landing beat, in seconds from the fade. Leave time for the silhouette to settle.
export const entrances: readonly Entrance[] = [
  scene('ghoul-warden','#c1e474','crumble','rattle','lean','gasp','point',1.05),
  scene('hart','#ffc477','caw','galleryClap','still','salute','cup',1.21),
  scene('stalker-warden','#bd99ff','blade','galleryGasp','point','duck','cover',1.08),
  scene('lantern-warden','#ffe98d','toll','rattle','lean','bow','cover',1.32),
  scene('moorking','#a6edbf','undertow','galleryStamp','bow','shield','salute',1.24),
  scene('flayer-warden','#ff6149','metal','galleryStamp','shield','stamp','point',1.02),
  scene('rime','#abf2ff','break','galleryGasp','still','cover','lean',1.25),
  scene('guardian','#ffc46f','gate','galleryClap','salute','shield','clap',1.34),
  scene('colossus','#ffe6b5','slam','galleryStamp','lean','duck','shield',1.16),
  scene('maw','#e77385','spikes','galleryGasp','duck','gasp','cover',1.19),
  scene('wyrm','#ff8b3b','roar','cheer','duck','raise','point',1.14),
  scene('maera','#68eadc','answerBell','galleryClap','bow','open','cup',1.29),
  scene('seraph','#fff096','lightCast','galleryGasp','cover','bow','salute',1.33),
  scene('bride','#93dcff','undertow','rattle','bow','lean','gasp',1.26),
  scene('gallows','#ff9869','bellChain','galleryStamp','point','bow','duck',1.12),
  scene('sorenna','#ccaaff','charge','cheer','point','wave','salute',1.16),
  scene('choir','#8ef6ff','chime','galleryClap','open','clap','raise',1.24),
  scene('marrow','#ffbad0','bones','galleryStamp','bow','salute','flag',1.28),
  scene('god','#df6fa1','portalEnter','galleryGasp','gasp','cover','bow',1.36),
  scene('cricket','#eff87a','chirr','cheer','lean','stamp','wave',1.18),
  scene('spider','#bfd8ff','skitter','galleryGasp','point','gasp','duck',1.31),
  scene('maggot','#d1e584','squelch','rattle','cover','lean','point',1.09),
  scene('fly','#ccff65','buzz','galleryGasp','duck','cover','shield',1.22),
  scene('centipede','#ffd166','rattle','galleryStamp','shield','duck','gasp',1.32),
  scene('aldric','#ffcf65','aldricPhase','cheer','bow','raise','flag',1.39),
];

const clamp = (v:number) => Math.max(0,Math.min(1,v));
const tau = Math.PI*2;

/** Draw at native pixel density, then restore the context before drawing other fighters. */
export function drawEntrance(g: CanvasRenderingContext2D, scene: Entrance, age:number,
  footX:number, footY:number, draw:()=>void): void {
  if (age>=COLOSSEUM.intro) { draw(); return; }
  const p=clamp((age-.18)/(scene.impact-.18));
  const left=1-p, fall=1-p*p, ease=left*left;
  const hit=clamp((age-scene.impact)/(COLOSSEUM.intro-scene.impact));
  const arc=Math.sin(Math.PI*p);
  const color=scene.color, light='#fff2cf', dark='#100b1b';
  const X=Math.round(footX), Y=Math.round(footY);
  const dot=(x:number,y:number,w:number,h:number,c=color)=>{
    g.fillStyle=c;
    g.fillRect(X+Math.round(x),Y+Math.round(y),Math.round(w),Math.round(h));
  };
  const ray=(x:number,y:number,u:number,v:number,c=color,size=1)=>{
    const steps=Math.max(1,Math.ceil(Math.max(Math.abs(u-x),Math.abs(v-y))));
    for(let i=0;i<=steps;i++) dot(x+(u-x)*i/steps,y+(v-y)*i/steps,size,size,c);
  };
  const ring=(x:number,y:number,r:number,h:number,c=color)=>{
    const n=Math.max(12,Math.ceil(tau*Math.max(r,h)));
    for(let i=0;i<n;i++) dot(x+r*Math.cos(tau*i/n),y+h*Math.sin(tau*i/n),1,1,c);
  };
  const star=(x:number,y:number,r:number)=>{
    dot(x-r,y,r*2+1,1); dot(x,y-r*1.5,1,3*r+1); dot(x,y,1,1,light);
  };
  const sides=[-1,1];
  let dx=0,dy=0,alpha=clamp(p*4),reveal=1;
  g.save();
  // Keep the fighters and the HUD bright while the stands recede.
  const strength=clamp(age*4)*(1-hit);
  g.globalAlpha=strength*.42;
  g.fillStyle=dark;
  g.fillRect(0,0,g.canvas.width,g.canvas.height);
  const lightPool=g.createRadialGradient(X,Y-35,6,X,Y-35,102);
  lightPool.addColorStop(0,color+'bf');
  lightPool.addColorStop(.52,color+'4a');
  lightPool.addColorStop(1,color+'00');
  g.globalAlpha=strength*(.55+p*.45);
  g.fillStyle=lightPool;
  g.fillRect(X-102,Y-137,204,166);
  // A pool of shadow separates the reveal from the stone. The sand is the clipping plane.
  g.globalAlpha=.34*(1-hit);
  for(let i=0;i<4;i++) dot(-40+i*4,-4-i,80-i*8,5,dark);
  g.globalAlpha=(1-hit)*clamp(age*5);
  switch(scene.kind) {
    case 'ghoul-warden': // Claws rake up through a split in the grave.
      dy=52*left; dx=Math.sin(p*20)*left*4;
      for(const s of sides) for(let i=0;i<3;i++){
        const x=s*(14+5*i);
        ray(x,0,x+s*4,-(18-i*3)*arc);
        ray(x+s*4,-(18-i*3)*arc,x-s*2,-(23-i*3)*arc,light);
      }
      break;
    case 'hart': // A vault through branching antlers.
      dx=58*ease; dy=-36*arc;
      for(const s of sides) for(let i=0;i<5;i++){
        const x=s*(13+6*i), y=-18-p*(7*i+18);
        ray(x,y,x+s*6,y-7*p); ray(x,y,x-s*2,y-12*p,light);
      }
      break;
    case 'stalker-warden': // Three knife cuts, then a lunge from the last shadow.
      dx=-65*left*left; alpha=clamp((p-.54)*3);
      for(let i=-1;i<=1;i++){
        const q=clamp(p*2.4-(i+1)*.52);
        ray(-45+i*14,-6, -45+i*14+q*54,-6-q*63,dark,4);
        ray(-45+i*14,-6,-45+i*14+q*54,-6-q*63);
      }
      break;
    case 'lantern-warden':
      dy=-66*ease; alpha=p;
      for(let i=0;i<9;i++){
        const a=i*tau/9+p*4;
        const x=Math.cos(a)*(46-29*p),y=-37+Math.sin(a)*26;
        dot(x-2,y-3,5,7,dark); dot(x-1,y-2,3,4); dot(x,y,1,2,light);
      }
      break;
    case 'moorking':
      dy=44*ease;
      for(let i=0;i<4;i++) ring(0,-4-i*4,12+((p+i*.25)%1)*46,3+i);
      for(const s of sides) ray(0,0,s*42,-25*arc,light);
      break;
    case 'flayer-warden': // The axe traces a falling crescent.
      dx=45*left;dy=-10*arc;
      for(let i=0;i<55;i++){
        const a=4.4-p*3.8+i*.021;
        dot(Math.cos(a)*39,-32+Math.sin(a)*39,3,3,i<6?light:color);
      }
      break;
    case 'rime':
      reveal=p;
      for(let i=-4;i<=4;i++){
        const x=i*11, h=(65-Math.abs(i)*7)*arc;
        ray(x-5,0,x,-h); ray(x+5,0,x,-h,light); star(x,-h,2);
      }
      break;
    case 'guardian': // Two iron leaves withdraw on teeth.
      reveal=clamp(2*p-.25);
      for(const s of sides) for(let i=0;i<4;i++){
        const x=s*(6+i*7+32*p);
        dot(x-2,-68,5,68,dark);dot(x,-66,1,64);dot(x-2,-38,5,4,light);
      }
      break;
    case 'colossus':
      dy=-115*fall;
      for(const s of sides) for(let i=0;i<6;i++) {
        const x=s*(20+i*5), y=-(9+7*i)*Math.sin(hit*Math.PI);
        dot(x,y-5,5,5,dark);dot(x,y-5,5,1);dot(x,y-4,1,3,light);
      }
      break;
    case 'maw':
      dy=70*ease;
      for(const s of sides) for(let i=0;i<3;i++){
        let x=s*12;
        for(let j=1;j<35;j++){
          const y=-j*(1+i*.4)*p;
          x+=s*(.85+Math.sin(j*.2+p*5+i)*.7);
          dot(x,y,3,3); if(j%7===0) ray(x,y,x-5*s,y-5,light);
        }
      }
      break;
    case 'wyrm':
      // Breach the sand, hang in the air and dive into the opening burrow.
      dx=42*ease;dy=85*ease-17*arc+92*hit*hit;
      for(let i=0;i<33;i++){
        const q=(i/33+p)%1;
        dot(dx+q*52,dy-18+Math.sin(q*9)*12-(i%4)*3,4,3,i%3?color:light);
      }
      break;
    case 'maera':
      dy=-21*arc;alpha=p;
      for(let i=0;i<4;i++) ring(0,-30,14+((p+i*.25)%1)*44,10+((p+i*.25)%1)*30);
      break;
    case 'seraph':
      dy=-88*ease;
      ring(0,-53,28,28,light);
      for(let i=0;i<16;i++){
        const a=i*tau/16+p*.8, r=36+(i%2?6:19)*arc;
        ray(Math.cos(a)*31,-53+Math.sin(a)*31,Math.cos(a)*r,-53+Math.sin(a)*r);
      }
      break;
    case 'bride':
      dy=46*left;alpha=p;
      for(const s of sides) for(let i=0;i<7;i++){
        const x=s*(18+i*4+Math.sin(5*p+i)*4);
        ring(x,-6-(i*11+p*48)%70,2+i%3,3+i%3);
        ray(x,-2,s*18,-56*p,color);
      }
      break;
    case 'gallows':
      dx=34*left*Math.sin(7*p);dy=-85*ease-14*Math.abs(Math.sin(2*Math.PI*p))*left;
      ray(0,-145,dx,dy-35,dark,4);ray(0,-145,dx,dy-35);
      ring(dx,dy-35,9,12,light);
      break;
    case 'sorenna':
      dy=-108*fall; dx=-35*arc;
      for(const s of sides) for(let i=0;i<9;i++)
        ray(dx+s*9,dy-24,dx+s*(57-i*4),dy-50+i*5+arc*20,i%2?light:color,2);
      break;
    case 'choir':
      alpha=clamp((p-.35)*2);
      for(let i=0;i<8;i++){
        const a=i*tau/8+3*p,x=Math.cos(a)*(48-21*p),y=-34+Math.sin(a)*27;
        for(const s of sides){ray(x,y-10,x+4*s,y);ray(x+4*s,y,x,y+10,light);}
      }
      break;
    case 'marrow':
      reveal=1-ease;
      for(let i=-3;i<=3;i++) {
        const x=i*12, y=-32-p*(i%2===0?40:26);
        ray(x,-46,x,y,color,2);star(x,y,3);
        if(i<3) ray(x,y,x+12,-32-p*(i%2===0?26:40));
      }
      break;
    case 'god':
      alpha=p*p;
      for(let i=0;i<21;i++) ring(0,-41,i*2*arc,i*1.15*arc,dark);
      for(const s of sides) for(let i=0;i<65;i++) dot(i-32,-41+s*arc*18*Math.sin(i*Math.PI/64),2,2);
      dot(-2,-41-13*arc,5,26*arc,light);
      break;
    case 'cricket':
      dx=66*ease;dy=-Math.abs(Math.sin(3*p*Math.PI))*(13+33*p);
      for(let i=0;i<3;i++)ring(66*(1-i/3)**2,-2,16,3);
      break;
    case 'spider':
      dy=-112*ease;dx=left*13*Math.sin(p*9);
      for(const s of sides) for(let i=0;i<4;i++) ray(dx,dy-14,s*(14+i*19),-141);
      break;
    case 'maggot':
      dy=55*left;
      for(const s of sides)for(let i=0;i<11;i++){
        const q=i/10;
        dot(s*(q*23+(1-q)*p*38),-q*58*arc,5,7,i%2?color:dark);
      }
      break;
    case 'fly':
      dx=left*45*Math.sin(p*12);dy=-32*left;
      for(let i=0;i<42;i++){
        const a=i*2.4+p*8,x=dx+Math.cos(a)*(21+left*(i%40)),y=dy-26+Math.sin(a*2)*29;
        dot(x,y,3,2,dark);dot(x+1,y-1,1,1);
      }
      break;
    case 'centipede':
      dy=130*ease;dx=left*14*Math.sin(14*p);
      for(const s of sides)for(let j=0;j<11;j++){
        const y=-j*9*p, x=s*(30+Math.sin(p*10+j)*8);
        ray(x,y,x+s*12,y+7);ray(x+s*12,y+7,x+s*16,y-3,light);
      }
      break;
    case 'aldric':
      dy=-42*ease;alpha=1-ease;
      for(const s of sides) for(let i=0;i<6;i++){
        const x=s*(18+i*7);
        ray(x,-150,x,-12-i*7,i%2?color:light);
        star(x,-12-i*7,3);
      }
      ring(0,-49,37,37);ring(0,-49,41,41,light);
      for(let i=-2;i<=2;i++)star(i*10,-86+Math.abs(i)*3,4);
      break;
  }
  g.restore();
  g.save();
  g.beginPath();
  g.rect(0,0,g.canvas.width,Y+1);
  g.clip();
  if(reveal<1){
    g.beginPath(); g.rect(X-90,Y-126*reveal,180,126*reveal+1); g.clip();
  }
  g.translate(Math.round(dx),Math.round(dy));
  g.globalAlpha=alpha;
  if (scene.kind==='wyrm') {
    drawRoadSprite(g,'wyrm',hit>.15?'dive':'breach',0,X,Y,true,alpha);
  } else draw();
  g.restore();
  if (scene.kind==='wyrm' && hit>.5) drawAshMound(g,X,Y,age,false);
  // Impact dust follows ballistic arcs and clears before combat.
  if(hit>0 && hit<1) {
    g.save();
    g.globalAlpha=1-hit;
    ring(0,-2,hit*72,hit*8,light);
    for(let i=0;i<26;i++){
      const x=(i%2?1:-1)*hit*(16+i*2);
      dot(x,-4*hit*(1-hit)*(4+i%7*3),i%4?2:3,1+i%2,i%3?color:light);
    }
    g.restore();
  }
}