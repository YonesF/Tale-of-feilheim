/** The last blow in the ring. All positions are visual, in native pixels from the champion's feet. */
import type { Foe } from '../combat/foes.ts';
import type { Renderer } from '../engine/core.ts';
import type { Sfx } from '../../scripts/sound.ts';
import { entrances } from './entrances.ts';
import { seatRandom as random } from './gallery.ts';

// Moment of rupture (seconds), centre of the effect above the feet, sound of the break.
export const endings = {
  'ghoul-warden': [.42, 23, 'crumble'],
  hart: [.67, 49, 'caw'],
  'stalker-warden': [.48, 28, 'blade'],
  'lantern-warden': [.74, 40, 'toll'],
  moorking: [.72, 47, 'undertow'],
  'flayer-warden': [.56, 36, 'clang'],
  rime: [.61, 44, 'break'],
  guardian: [.84, 47, 'plate'],
  colossus: [.92, 54, 'slam'],
  maw: [.55, 30, 'spikes'],
  wyrm: [.64, 28, 'fire'],
  maera: [.89, 42, 'answerBell'],
  seraph: [.83, 62, 'lightCast'],
  bride: [.66, 48, 'undertow'],
  gallows: [.77, 56, 'bellChain'],
  sorenna: [.73, 44, 'chime'],
  choir: [.68, 50, 'break'],
  marrow: [.69, 48, 'bones'],
  god: [1.01, 60, 'portalEnter'],
  cricket: [.51, 44, 'chirr'],
  spider: [.78, 50, 'shriek'],
  maggot: [.59, 62, 'squelch'],
  fly: [.54, 52, 'buzz'],
  centipede: [.76, 54, 'rattle'],
  aldric: [1.12, 42, 'deepBell'],
} as const satisfies Record<string, readonly [number, number, Sfx]>;

type Kind = keyof typeof endings;
export interface Fall {
  kind: Kind;
  x: number;
  y: number;
  impact: number;
  cue: Sfx;
  color: string;
  portrait?: HTMLCanvasElement;
}

const W = 480, H = 208, X = W / 2, Y = H - 24;

/** Capture once, before cleanup. A guest can already have lost the foe snapshot when victory arrives. */
export function captureFall(r: Renderer, name: string, boss: Foe | undefined, x: number, y: number, time: number): Fall {
  const kind = name as Kind;
  const [impact, , cue] = endings[kind];
  const color = entrances.find(e => e.kind === kind)!.color;
  const fall: Fall = { kind, impact, cue, color, x: boss?.x ?? x, y: boss?.y ?? y };
  if (boss) {
    const canvas = document.createElement('canvas');
    canvas.width = W;
    canvas.height = H;
    const ctx = canvas.getContext('2d')!;
    ctx.imageSmoothingEnabled = false;
    // Delegate atlas lookups to the live renderer without ever swapping its context.
    const layer: Renderer = Object.assign(Object.create(r), { canvas, ctx, w: W, h: H });
    // A lethal hit also flashes the sprite white. Keep that single-frame tint out of the portrait.
    const pose: Foe = Object.assign(Object.create(boss), { flash: 0, t: 0 });
    pose.draw(layer, boss.x - X, boss.y - Y, time);
    fall.portrait = canvas;
  }
  return fall;
}

const unit = (k: number) => Math.max(0, Math.min(1, k));
const tau = 2 * Math.PI;
const { sin, cos, round, abs } = Math;
type Ink = CanvasRenderingContext2D;

/** Each slice follows the anatomy of the victim. No per-frame pixel reads or generated textures. */
function remains(g: Ink, fall: Fall, age: number, height: number): void {
  const { portrait, kind, impact } = fall;
  if (!portrait) return;
  const wind = unit(age / impact);
  const t = Math.max(0, age - impact);
  const up = kind === 'spider' ? 53 : kind === 'cricket' ? 38 : kind === 'seraph' ? 18 : kind === 'gallows' ? 29 : 0;
  g.save();
  g.translate(round(sin(age * 53) * wind * 2), -round(up * sin(wind * 1.57)));
  if (kind === 'stalker-warden' || kind === 'hart' || kind === 'ghoul-warden') g.rotate(-.42 * wind ** 2);
  if (kind === 'bride' || kind === 'moorking' || kind === 'maw') g.translate(0, round(height * .62 * wind ** 2));
  if (kind === 'seraph' || kind === 'lantern-warden' || kind === 'sorenna') g.translate(0, -round(16 * wind));
  if (kind === 'fly') g.rotate(wind * wind * .76);
  if (kind === 'colossus' || kind === 'guardian' || kind === 'aldric') {
    g.scale(1, 1 - wind * wind * (kind === 'colossus' ? .58 : .32));
  }
  if (kind === 'maggot') g.scale(1 + wind * wind * .29, 1 - wind * .12);
  if (!t) {
    g.drawImage(portrait, -X, -Y);
    g.restore();
    return;
  }
  const vertical = ['centipede','choir','spider','maw','hart','flayer-warden','gallows','marrow'].includes(kind);
  const step = vertical ? 12 : 8;
  for (let i = 0; i < (vertical ? W : H); i += step) {
    const n = i / step;
    const side = n % 2 ? 1 : -1;
    const offset = vertical ? i + step / 2 - X : i + step / 2 - Y;
    const seed = random(n, 311);
    const k = Math.max(0, t - seed * .12);
    let dx = 0, dy = 0, sx = 1;
    let fade = k;
    switch (kind) {
      case 'ghoul-warden': dx = sin(n) * k * 22; dy = Math.min(-offset, 245 * k * k); break;
      case 'hart': dx = Math.sign(offset) * k * 54; dy = -k * abs(offset) * 2; break;
      case 'stalker-warden': dx = side * k * 175; dy = -dx * .46; break;
      case 'lantern-warden': sx = unit(1 - k * 2.3); dy = -95 * k * k; break;
      case 'moorking': dx = 16 * sin(n + 15 * k) * k; dy = 90 * k; break;
      case 'flayer-warden': dx = Math.sign(offset) * 68 * k; dy = 225 * k * k; break;
      case 'rime': dx = side * seed * 155 * k; dy = 215 * k * k - 112 * seed * k; break;
      case 'guardian': dx = side * 34 * k; dy = Math.min(-offset, 340 * k * k); break;
      case 'colossus': dx = side * 75 * k; dy = Math.min(-offset, 640 * k * k - seed * k * 136); break;
      case 'maw': dx = -offset * unit(k * 2); dy = 200 * k * k; break;
      case 'wyrm': dx = 24 * k * sin(12 * k + n * .4); dy = -k * (75 + seed * 110); break;
      case 'maera': dy = -k * (35 + 90 * (n % 3)); sx = 1 + k; break;
      case 'seraph': dx = side * 84 * k; dy = -180 * k * k; break;
      case 'bride': dy = 156 * k * k; dx = 20 * k * sin(n * .7 + k * 7); break;
      case 'gallows': dy = n % 3 ? -170 * k : 230 * k * k; break;
      case 'sorenna': dx = side * sin(5 * k) * 50; dy = -175 * k; break;
      case 'choir': dy = -sin(n * 8) * k * 130; dx = offset * 1.9 * k; break;
      case 'marrow': dx = offset * sin(4 * k); dy = -seed * 147 * k + k * k * 164; break;
      case 'god': sx = unit(1 - 2 * k); dy = -(offset + height) * (1 - sx); break;
      case 'cricket': dy = 310 * k * k; dx = side * 114 * k; break;
      case 'spider': dy = n % 3 ? 380 * k * k : -140 * k; dx = offset * k; break;
      case 'maggot': sx = 1 + k * 1.6; dy = 280 * k * k; break;
      case 'fly': dx = 65 * sin(9 * k); dy = 180 * k; break;
      case 'centipede': fade = Math.max(0, k - abs(offset) / 380); dy = 425 * fade * fade - 158 * fade; break;
      case 'aldric': fade = Math.max(0, k - unit(-offset / 90) * .45); dy = -180 * fade * fade; sx = unit(1 - fade); break;
    }
    g.globalAlpha = unit(1 - fade * 1.65);
    if (!g.globalAlpha) continue;
    if (vertical) g.drawImage(portrait, i, 0, step, H, round(i - X + dx), round(-Y + dy), step, H);
    else g.drawImage(portrait, 0, i, W, step, round(-X * sx + dx), round(i - Y + dy), round(W * sx), step);
  }
  g.restore();
}

export function drawFall(g: Ink, fall: Fall, age: number, camX: number, camY: number): void {
  if (age > 2.8) return;
  const { kind, color, impact } = fall;
  const h = endings[kind][1];
  const t = Math.max(0, age - impact);
  const wind = unit(age / impact);
  const white = '#fff5cf', dark = '#1b1023', gold = '#f5ac47';
  g.save();
  g.translate(round(fall.x - camX), round(fall.y - camY));
  g.imageSmoothingEnabled = false;
  g.beginPath();
  g.rect(-260, -280, 520, 285);
  g.clip();
  const dot = (x: number, y: number, c = color, w = 1, depth = w) => {
    g.fillStyle = c;
    g.fillRect(round(x), round(y), w, depth);
  };
  const line = (x:number, y:number, u:number, v:number, c = color, width = 1) => {
    const steps = Math.max(1, Math.ceil(Math.max(abs(u-x), abs(v-y))));
    for (let i=0; i<=steps; i++) dot(x+(u-x)*i/steps, y+(v-y)*i/steps, c, width);
  };
  const arc = (x:number, y:number, r:number, scale=1, c=color, start=0, length=tau) => {
    const steps = Math.ceil(r * length);
    for (let j=0;j<steps;j++) {
      const a = start + j / steps * length;
      dot(x + cos(a)*r, y + sin(a)*r*scale, c);
    }
  };
  const star = (x:number,y:number,r:number,c=color) => {
    dot(x-r,y,c,r*2+1,1); dot(x,y-r,c,1,r*2+1); dot(x-1,y-1,white,3);
  };
  // Backlight grows behind the silhouette, then breaks out along the sand.
  const light = g.createRadialGradient(0,-h,0,0,-h,92);
  light.addColorStop(0,color); light.addColorStop(1,color+'00');
  g.globalAlpha = (.12 + .61 * wind ** 3) * unit(1 - t * 1.8);
  g.fillStyle = light;
  g.fillRect(-92,-h-92,184,184);
  g.globalAlpha = 1;
  remains(g, fall, age, h);
  const lift = -h - wind * 24;
  const surge = 1 - (1 - unit(t * 1.4)) ** 3;
  const r = 7 + 30 * wind + surge * 48;
  g.globalAlpha = unit(age * 5) * unit((1.55 - t) * 1.8);
  switch (kind) {
    case 'ghoul-warden': // Hands reach through the sand and drag him down.
      for (let i=-2;i<=2;i++) {
        const x=i*14, y=-wind*(21+11*cos(i*5))*(1-surge);
        line(x,0,x+4,y,'#847554',3);
        for(let j=-1;j<=1;j++) line(x+4,y,x+j*5+4,y-8,color);
      }
      break;
    case 'hart':
      for(const s of [-1,1]) for(let i=0;i<5;i++) {
        const x=s*(5+i*8+64*t), y=lift-i*6+85*t*t-55*t;
        line(x,y,x+s*8,y-6,gold,2);
        line(x,y,x-s*3,y-9-i,white);
      }
      break;
    case 'stalker-warden':
      for (const s of [-1,1]) {
        const a=unit(wind*2-(s>0?.72:0));
        line(-r,-h+s*r*.66,-r+2*r*a,-h+s*r*.66*(1-2*a),color,2);
        star(-r+2*r*a,-h+s*r*.66*(1-2*a),3);
      }
      break;
    case 'lantern-warden': {
      const y = lift - t*55;
      for(const s of [-1,1]) line(s*6,y+8,s*6+s*56*t,y-9,gold,2);
      arc(0,y-10,5,1,white); star(0,y,4+round(sin(age*26)*2));
      break;
    }
    case 'moorking':
      for(let i=0;i<7;i++) {
        const a=i*tau/7+age*3;
        const x=cos(a)*r,y=-h+sin(a)*r*.36-t*32;
        arc(x,y,4,.85); star(x,y,2,white);
      }
      break;
    case 'flayer-warden': {
      const y = -128 + 122*wind**3;
      line(0,y-50,0,y,gold,3);
      for(let i=-26;i<=26;i++) dot(i,y-8+round(5*cos(i*.06)),white,1,4);
      for(const s of [-1,1]) line(0,y,s*r,y-22*surge);
      break;
    }
    case 'rime':
      for(let i=0;i<6;i++) {
        const a=i*tau/6, x=cos(a)*r, y=sin(a)*r;
        line(x*surge,y*surge-h,x,y-h);
        for (const s of [-1,1]) line(x*.66,y*.66-h,x*.66+cos(a+s*.86)*14,y*.66-h+sin(a+s*.86)*14,white);
      }
      break;
    case 'guardian': // The sword stays embedded as its bearer falls.
      dot(-2,-70+wind*26,white,4,65);
      dot(-14,-60+wind*26,gold,28,3);
      dot(-1,-78+wind*26,gold,3,18);
      star(0,-78+wind*26,3);
      break;
    case 'colossus':
      for (const s of [-1,1]) for(let i=0;i<5;i++) {
        const x=s*(5+i*9+t*(40+17*i)), y=-8-32*wind+30*surge+130*t*t-85*t;
        arc(x,y,11+i*2,1.3,color,s>0?-1.4:1.74,2.8);
        dot(x,y-14,white,3);
      }
      break;
    case 'maw':
      for(const s of [-1,1]) for(let j=0;j<3;j++) {
        let x=0,y=-4;
        for(let i=1;i<9;i++) {
          const u=s*i*(4+j)*wind,v=-4-i*(2+j)+sin(i+age*6)*7+surge*i*6;
          line(x,y,u,v,color,2); line(u,v,u+s*2,v-6,white);
          x=u;y=v;
        }
      }
      break;
    case 'wyrm':
      for(let i=0;i<7;i++) {
        const x=(i-3)*14, y=-wind*(97-abs(x)*1.5)-t*92;
        line(x,-surge*94,x+sin(i+age*7)*8,y,'#b63821',4);
        line(x,-surge*94,x+sin(i+age*7)*8,y,white);
      }
      break;
    case 'maera':
      for(let i=0;i<3;i++) arc(0,lift,5+((age*38+19*i)%57),.43,i===0?white:color);
      for(const s of [-1,1]) line(s*4,lift-6,s*11,lift+7,gold,2);
      line(-12,lift+7,12,lift+7,white,2); dot(-1,lift+10,gold,3);
      break;
    case 'seraph':
      arc(0,lift,r*.65,1,white);
      for(let i=0;i<16;i++) {
        const a=tau*i/16+age*.4;
        const l=r*(i%2?1:1.6);
        line(cos(a)*r*.65,lift+sin(a)*r*.65,cos(a)*l,lift+sin(a)*l);
      }
      break;
    case 'bride':
      for(let i=0;i<4;i++) arc(0,-4-i*3,r*(.45+i*.22),.13);
      for(const s of [-1,1]) for(let i=0;i<4;i++) {
        const x=s*(12+i*6+surge*45);
        line(x,-5,x+sin(age*7+i)*6,lift+surge*88,i%2?white:color);
      }
      break;
    case 'gallows':
      for(let i=0;i<14;i++) {
        const y=-166+8*i+ (i<9?-86*t:155*t*t);
        arc(i<9?0:sin(age*7)*i,y,i%2?2:3,1.5,gold);
      }
      break;
    case 'sorenna':
      for(const s of [-1,1]) for(let j=0;j<4;j++)
        arc(s*surge*32,-h,r-j,.84,j?color:white,age*3+s*1.57,2.1-j*.28);
      break;
    case 'choir':
      for(let i=-4;i<=4;i++) {
        const x=i*(10+surge*13), y=-h+sin(i*4+age*4)*18;
        line(x-4,y,x,y-25,color); line(x,y-25,x+4,y,white); line(x+4,y,x,y+24,color);
      }
      break;
    case 'marrow':
      for(let i=0;i<10;i++) {
        const a=tau*i/10+age*.6;
        const x=r*cos(a),y=-h+r*sin(a);
        line(x*.6,-h+r*sin(a)*.6,x,y,white,2); dot(x-2,y-2,color,5); dot(x,y,white);
      }
      break;
    case 'god': {
      const radius=round(37*wind*(1-surge));
      for(let j=-radius;j<=radius;j++) {
        const w=round(Math.sqrt(radius*radius-j*j));
        dot(-w,-h+j,dark,w*2+1,1);
      }
      arc(0,-h,radius+1,1,white);
      for(let i=0;i<4;i++) arc(0,-h,radius+8,.72,color,i*1.57-age*5,1.2);
      break;
    }
    case 'cricket':
      for(const s of [-1,1]) for(let i=0;i<3;i++)
        arc(0,lift,r+10*i,.68,i===1?white:color,s*1.57+.76,1.62);
      break;
    case 'spider':
      for(let i=-3;i<=3;i++) {
        const x=i*22;
        line(x,-190,x*.4+sin(i)*t*55,-60-40*wind-125*t,white);
        if(i<3) line(x,-150,x+22,-150+sin(i)*6,color);
      }
      break;
    case 'maggot':
      for(let i=0;i<15;i++) {
        const y=-h+21*sin(i*17)-t*(36+i*3);
        arc(cos(i*4)*r*.62,y,2+(i%5),1.1); dot(cos(i*4)*r*.62-1,y-2,white,2);
      }
      break;
    case 'fly':
      for(let i=0;i<34;i++) {
        const a=i*7+age*(i%2?6:-5), x=r*cos(a)*(1+t), y=-h+r*sin(i+a)*.55-35*t;
        dot(x-2,y-1,dark,5,3); dot(x-2,y-2,color,2); dot(x+1,y-2+round(sin(age*50+i)),white,2);
      }
      break;
    case 'centipede':
      for(let i=0;i<14;i++) {
        const k=unit((age-i*.06)*2);
        if(!k) continue;
        const x=(i-7)*15, y=-8-sin(k*3.14)*45;
        arc(x,y,6,.8,color,age*6,4.7); dot(x,y,white,2);
      }
      break;
    case 'aldric': {
      const y=round(-h-24-wind*16+Math.min(76,192*t*t-42*t));
      for(const s of [-1,1]) {
        line(s*14,y-6,s*10,y+5,gold,2);
        line(s*14,y-6,s*5,y,white);
        line(s*5,y,0,y-11,white,2);
      }
      dot(-10,y+3,gold,21,4); dot(-2,y+3,'#dc3447',4);
      star(0,y-11,3);
      if (t) line(0,y,0,-195,gold,2);
      break;
    }
  }

  if (t > 0) {
    g.globalAlpha = unit(1-t*2);
    arc(0,-3,12+140*surge,.12,white);
    star(0,-h,round(19*unit(1-4*t)),white);
    for (let i=0;i<62;i++) {
      const a = random(i,91)*tau;
      const speed = 42+random(i,92)*138;
      const k = t - random(i,93)*.19;
      if (k<=0 || k>1.6) continue;
      const x = cos(a)*k*speed, y = -h+sin(a)*k*speed+(i%3?104:-31)*k*k;
      if (y>0) continue;
      g.globalAlpha = unit((1.6-k)*1.1);
      const c = i%5===0 ? white : color;
      if (k<.32) line(x,y,x*.82,y*.82-h*.18,c);
      else if (i%9===0) star(x,y,2,c);
      else dot(x,y,c,i%2+1);
    }
  }
  g.restore();
}
