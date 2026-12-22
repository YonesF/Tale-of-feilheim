import { Favour } from '../systems/favour.ts';
import type { Fall } from './falls.ts';
import type { Entrance } from './entrances.ts';
import { COLOSSEUM } from '../data/colosseum.ts';

/** The gallery observes the local fight. No combat RNG or network events. */
export type Call = 'quiet' | 'arrival' | 'strike' | 'hurt' | 'rally' | 'victory' | 'mourning' | 'dodge' | 'guard' | 'flurry' | 'peril' | 'recovery';

export const STEP = 19;
export const STANDS = .82;
export const seatRandom = (a: number, b = 0) => {
  let n = Math.imul(a + 17, 374761393) + Math.imul(b + 5, 668265263);
  n = Math.imul(n ^ (n >>> 13), 1274126177);
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
};

export function occupied(seat:number, bank:number): boolean {
  const x = (seat + (bank%2)*.5)*STEP;
  const aisle = (x - 70 + 1680) % 168;
  return aisle >= 13 && aisle <= 155 && seatRandom(seat,bank+70) >= .06;
}

/** Shared seat coordinates for gifts and the post-defeat tomato volley. */
const floor = COLOSSEUM.floor * 16;
export const banks = [floor - 64, floor - 86, floor - 114, floor - 141] as const;
export function visibleSeats(camX: number, width: number, seed: number) {
  const sx = Math.round(camX * STANDS);
  const seats = [];
  for (let bank = 0; bank < banks.length; bank++) {
    for (let seat = Math.floor(sx / STEP); seat * STEP < sx + width; seat++) {
      const x = (seat + (bank % 2) * .5) * STEP;
      if (x < sx + 15 || x > sx + width - 15 || !occupied(seat, bank)) continue;
      seats.push({ seat, bank, x, order: seatRandom(4 * seat + bank, seed) });
    }
  }
  return seats.sort((a, b) => a.order - b.order);
}

type Comic = { seat:number; bank:number; x:number; gag:'teeth'|'clunk' };
type Play = (voice: 'roar'|'feet'|Comic['gag'], volume:number, pan:number) => void;

/** One or two fixed seats per run, outside the aisles and clear of the front braziers. */
export function castGallery(random = Math.random): Comic[] {
  const pool: Comic[] = [];
  for (let bank=1;bank<=2;bank++) for (let seat=7;seat<=22;seat++) {
    if (!occupied(seat,bank)) continue;
    const x=(seat+(bank%2)*.5)*STEP;
    if (Math.abs((x-108+61)%122-61)<19) continue;
    pool.push({seat,bank,x,gag:'teeth'});
  }
  const pick = (choices:Comic[]) => choices[Math.floor(random()*choices.length)]!;
  const first=pick(pool.filter(c=>c.x<320));
  if (random()<.5) first.gag='clunk';
  if (random()<.4) return [first];
  const second=pick(pool.filter(c=>Math.abs(c.x-first.x)>65));
  second.gag=first.gag==='teeth'?'clunk':'teeth';
  return [first,second];
}

export class Gallery {
  favour = new Favour();
  entrance?: Entrance;
  fall?: Fall;

  celebrate(fall: Fall): void {
    this.react('victory', fall.x);
    this.fall = fall;
  }

  /** Both banks answer the break, then trade a double stomp. No delayed callbacks after leaving. */
  ovation(before: number, play: Play): void {
    if (!this.fall) return;
    const at = this.fall.impact;
    for (let i = 0; i < 8; i++) {
      const cue = at + Math.floor(i / 2) * .46 + (i % 2) * .17;
      if (before >= cue || this.age < cue || cue > 2.67) continue;
      const side = i % 2 ? 1 : -1;
      play('feet', i < 4 ? .16 : .115, side * .38);
      if (i < 2 || i === 4 || i === 7) play('roar', i < 2 ? .195 : .125, side * .65);
    }
  }
  private cast: Comic[] = [];
  comic?: Comic;
  comicAge = 0;
  private nextComic = 0;
  private turn = 0;
  private beatIn = 0;
  private beat = 0;
  stampAge = 1;
  private readonly random: () => number;

  constructor(random = Math.random) { this.random = random; }

  /** Excitement rises gently at first, then the last quarter brings the whole stand in. */
  get intensity(): number {
    return (1-Math.min(1,Math.max(0,this.champion))) ** 1.55;
  }

  perform(dt:number, camX:number, width:number, play:Play): void {
    if (this.life<=0 || this.champion<=0 || this.call==='quiet' || this.call==='mourning' || this.call==='victory') return;
    const energy=this.intensity;
    this.stampAge+=dt;
    this.beatIn-=dt;
    if(this.beatIn<=0) {
      this.stampAge=0;
      const beat=this.beat++;
      const accent = beat%4===0 ? 1 : .77;
      const side = beat%2===0 ? 1 : -1;
      this.beatIn = (.87-.54*energy)*(.97+.06*this.random());
      play('feet',(.022+.115*energy)*accent,side*.19);
      if(beat%3===0 || energy>.66 || this.random()<energy)
        play('roar',.022+.103*energy,side*(.25+this.random()*.38));
    }
    const landing = this.comicAge < .78;
    this.comicAge+=dt;
    if(landing && this.comicAge>=.78 && this.comic?.gag==='clunk') {
      const screen=this.comic.x-Math.round(camX*STANDS);
      if(screen>0 && screen<width) play('clunk',.105,screen*2/width-1);
    }
    if(this.comicAge>1.12) this.comic=undefined;
    this.nextComic-=dt;
    if(this.nextComic>0 || this.call==='arrival' || this.age>.52) return;
    for(let i=0;i<this.cast.length;i++){
      const actor=this.cast[this.turn++%this.cast.length]!;
      const screen=actor.x-Math.round(camX*STANDS);
      if(screen<22 || screen>width-22) continue;
      this.comic=actor;
      this.comicAge=0;
      this.nextComic=4+this.random()*5;
      if(actor.gag==='teeth') play('teeth',.095,screen*2/width-1);
      break;
    }
  }

  call: Call = 'quiet';
  age = 0;
  origin = 0;
  heat = 0;
  private echo = 0;
  private chain = 0;
  private gap = 0;
  private defence = 0;
  private life = 0;
  private champion = 1;

  begin(x: number, hp: number, newRun=true, entrance?: Entrance): void {
    if(newRun || !this.cast.length) {
      this.cast=castGallery(this.random);
      this.turn=0;
    }
    this.favour = new Favour();
    this.stampAge=1;
    this.beat=0;
    this.beatIn=.45;
    this.nextComic=0;
    this.echo = this.chain = this.gap = this.defence = 0;
    this.life = hp;
    this.champion = 1;
    this.entrance = entrance;
    this.react('arrival', entrance ? COLOSSEUM.them * 16 : x);
  }

  react(call: Call, x: number): void {
    this.age = 0;
    this.origin = x;
    this.call = call;
    if (call === 'quiet' || call === 'mourning' || call === 'victory') this.favour = new Favour();
    this.fall = undefined;
    if (call !== 'arrival') this.entrance = undefined;
    if(call==='arrival' || call==='victory' || call==='quiet' || call==='mourning') this.comic=undefined;
    this.heat = call === 'mourning' || call === 'quiet' ? 0 :
      call === 'strike' ? Math.min(1, this.heat + .32) : call === 'arrival' ? .8 : 1;
  }

  tick(dt: number): void {
    this.age += dt;
    if (this.age >= COLOSSEUM.intro) this.entrance = undefined;
    this.gap += dt;
    this.defence = Math.max(0, this.defence - dt);
    this.echo = Math.max(0, this.echo - dt);
    this.heat = this.fall ? Math.min(1, Math.max(0, (3-this.age)*1.3)) : Math.max(0, this.heat - dt * .36);
  }

  /** A single dash can overlap a damaging body on several consecutive frames. */
  defend(kind: 'dodge' | 'guard', x: number): void {
    if (this.defence || this.call === 'mourning' || this.call === 'victory') return;
    this.defence = .55;
    this.react(kind, x);
  }

  /** One reaction per actual health change, even if a hit flashes for several frames. */
  watch(x: number, hp: number, bossX: number, fraction: number): 'galleryGasp' | 'galleryClap' | 'galleryStamp' | 'cheer' | undefined {
    const recovered = hp > this.life && this.life === 1;
    const hurt = hp < this.life;
    const hit = fraction < this.champion;
    const rally = fraction <= .25 && this.champion > .25;
    this.life = hp;
    this.champion = fraction;
    if (this.call === 'mourning' || this.call === 'victory' || hp <= 0 || fraction <= 0) return;
    if (hurt) this.chain = 0;
    if (hit && !hurt) {
      this.chain = this.gap <= .8 ? this.chain + 1 : 1;
      this.gap = 0;
    }
    const defending = (this.call === 'dodge' || this.call === 'guard') && this.age < .5;
    if (hurt) this.react(hp === 1 ? 'peril' : 'hurt', x);
    else if (rally) this.react('rally', bossX);
    else if (recovered) this.react('recovery', x);
    else if (this.call === 'rally' && this.age < 1.1) return;
    else if (hit && this.chain === 3 && !defending) this.react('flurry', bossX);
    else if (hit && !defending && this.age > (this.call === 'strike' ? .18 : this.call === 'flurry' ? 1.16 : .55))
      this.react('strike', bossX);
    else return;
    // Let subsequent blows animate without piling sounds over the combat cues.
    if (this.echo && !rally) return;
    this.echo = rally ? 1.4 : .85;
    if (this.call === 'flurry') return 'galleryStamp';
    return hurt ? 'galleryGasp' : rally ? 'cheer' : 'galleryClap';
  }
}

const poses = ['still', 'lean', 'open', 'clap', 'raise', 'shout', 'point', 'gasp', 'bow', 'duck', 'cover', 'salute', 'shield', 'flag', 'wave', 'cup', 'stamp'] as const;
export type Pose = typeof poses[number];
const FRAME = 26;
const HEIGHT = 32;

/** The nearer benches answer first. Each seat keeps its own temperament and timing. */
export function response(crowd: Gallery, delay: number, seed: number, time: number): Pose {
  if (!time) return 'still';
  const age = crowd.age - delay;
  const beat = Math.floor(time * (5 + seed * 2) + seed * 9) % 2;
  const salute = crowd.favour.age - delay;
  if (crowd.favour.gifts.length && salute >= 0 && salute < 1.24) {
    if (salute < .26) return 'raise';
    if (seed < .27) return beat ? 'wave' : 'flag';
    if (seed < .53) return beat ? 'open' : 'clap';
    return beat ? 'shout' : 'cup';
  }
  if (crowd.entrance) {
    const e = crowd.entrance;
    const since = crowd.age - e.impact - delay*.45;
    if (since < 0) return seed < .18 ? 'lean' : e.anticipation;
    if (seed < .31) return e.dissent;
    if (since > .18 && beat) {
      if (e.reaction === 'stamp') return 'salute';
      if (e.reaction === 'raise') return 'shout';
      if (e.reaction === 'clap') return 'open';
      if (e.reaction === 'wave') return 'flag';
    }
    return e.reaction;
  }
  if (crowd.fall) {
    const since = crowd.age - crowd.fall.impact - delay * .46;
    if (since < 0) return age < 0 ? 'gasp' : seed < .42 ? 'point' : 'shout';
    if (crowd.age < 2.96) {
      const beat = Math.floor(since / .115) % 2;
      if (since < .2) return 'raise';
      if (seed > .89 && since > .25 && since < 1.18) return 'open';
      if (seed < .18) return beat ? 'flag' : 'wave';
      if (seed < .30) return beat ? 'cup' : 'shout';
      if (seed < .52) return beat ? 'clap' : 'open';
      if (seed < .68) return beat ? 'shield' : 'stamp';
      return beat ? 'shout' : 'raise';
    }
    if (crowd.fall.kind === 'aldric') return 'bow';
  }
  if (age >= 0) {
    switch (crowd.call) {
      case 'mourning': return age < .45 ? 'gasp' : 'bow';
      case 'dodge':
        if (age < .32) return seed < .76 ? 'duck' : 'gasp';
        if (age < .92) return seed < .5 ? 'point' : 'salute';
        break;
      case 'guard':
        if (age < 1) return seed < .44 ? 'shield' : beat ? 'salute' : 'stamp';
        break;
      case 'peril':
        if (age < 1.65) return seed < .45 ? 'cover' : seed < .7 ? 'gasp' : 'lean';
        break;
      case 'recovery':
        if (age < 1.2) return seed < .45 ? 'cup' : 'salute';
        break;
      case 'flurry':
        if (age < 1.2) return seed < .22 ? (beat ? 'flag' : 'wave') :
          Math.floor(age*6)%2 ? 'stamp' : 'salute';
        break;
      case 'hurt':
        if (age < .52) return seed < .67 ? 'gasp' : 'point';
        if (age < 1.35) return seed < .43 ? 'lean' : beat ? 'point' : 'shout';
        break;
      case 'arrival':
        if (crowd.age>=COLOSSEUM.intro) break;
        if (age < 1.45) return seed < .42 ? 'point' : beat ? 'open' : 'clap';
        break;
      case 'victory':
      case 'rally':
      case 'strike':
        if (age < (crowd.call === 'victory' ? 3 : crowd.call === 'rally' ? 1.85 : .85)) {
          if (crowd.call === 'victory' && seed < .24) return beat ? 'flag' : 'wave';
          if (crowd.call === 'victory' && seed < .41) return 'cup';
          if (seed < .28) return beat ? 'open' : 'clap';
          if (seed < .45) return beat ? 'point' : 'shout';
          return beat ? 'raise' : 'shout';
        }
    }
  }
  if (crowd.call!=='quiet' && crowd.call!=='victory' && crowd.call!=='mourning' &&
      seed < crowd.intensity*.54 && crowd.stampAge < .26) return crowd.stampAge < .15 ? 'stamp' : 'salute';
  const idle = (time * .55 + seed * 13) % 5;
  if (idle < .65 && seed > .86) return 'cup';
  if (idle < .42) return seed < .32 ? 'point' : 'lean';
  if (idle > 4.45 && seed > .7) return beat ? 'clap' : 'open';
  return 'still';
}

/** Bake right and left facing spectators once per ring, so each occupied seat takes one blit. */
export function paintGallery(g: CanvasRenderingContext2D, cloth: readonly string[], fire: string): void {
  const ink = '#130f1c', bone = '#c8ae89', rim = '#f5dfb1', shadow = '#786054', brass = '#bc7840';
  for (let row = 0; row < 12; row++) for (const [column,pose] of poses.entries()) {
    const style = row % 6;
    const box = (x:number,y:number,w:number,h:number,color:string) => {
      g.fillStyle = color;
      g.fillRect(column * FRAME + FRAME/2 + (row < 6 ? x : -x-w), row * HEIGHT + HEIGHT + y,w,h);
    };
    const limb = (x:number,y:number,u:number,v:number) => {
      const n = Math.max(1,Math.abs(u-x),Math.abs(v-y));
      for (let pass=0;pass<2;pass++) for (let j=0;j<=n;j++) {
        const a=Math.round(x+(u-x)*j/n), b=Math.round(y+(v-y)*j/n);
        if (!pass) box(a-1,b-1,4,4,ink);
        else { box(a,b,2,2,shadow); box(a,b,1,1,bone); }
      }
    };
    const bowed = pose === 'bow' || pose === 'duck', shock = pose === 'gasp';
    const tilt = bowed ? 3 : pose === 'lean' || pose === 'point' ? 2 : shock ? -2 : 0;
    const rise = pose === 'duck' ? 6 : bowed ? 4 : pose === 'lean' ? 2 : pose === 'raise' ? -1 : 0;
    const shouting = pose === 'raise' || pose === 'shout' || shock;
    const chest = -14 + rise;
    box(-5,-14,10,14,ink);
    for (const s of [-1,1]) {
      box(s*3-1,-6,2,6,shadow);
      box(s*3-1,-6,1,4,bone);
      box(s*3-1,-2,3,2,shadow);
    }
    if (pose === 'stamp') {
      box(2,-6,4,6,ink);
      limb(2,-7,6,-7); limb(6,-7,6,-4);
      box(6,-4,4,2,bone);
    }
    box(-3,-8,7,2,shadow);
    box(-2,-8,4,1,bone);
    box(tilt-1,chest,2,7,shadow);
    for (let j=0;j<3;j++) {
      box(tilt-3,chest+j*2,7-j,1,bone);
      box(tilt-3,chest+j*2,2,1,shadow);
    }
    if (style === 1 || style === 4) {
      box(tilt-5,chest-1,10,3,cloth[0]!);
      box(tilt-5,chest-1,9,1,cloth[2]!);
      box(tilt-5,chest,2,7,cloth[1]!);
      box(tilt+1,chest,1,1,rim);
    }
    const x=tilt, y=chest-9;
    box(x-5,y+1,11,7,ink); box(x-4,y,9,8,ink);
    box(x-4,y+2,9,5,shadow); box(x-3,y+1,8,5,bone);
    box(x-2,y+1,5,1,rim); box(x+4,y+2,1,2,rim);
    box(x-2,y+6,6,2,bone); box(x+1,y+6,1,1,ink);
    for(const eye of [-2,2]) {
      box(x+eye,y+3,3,3,ink);
      if (!bowed) box(x+eye+1,y+4,shouting ? 2 : 1,1,shouting ? rim : fire);
    }
    box(x-2,y+7,6,shouting?3:2,ink);
    for(let j=-1;j<4;j+=2) box(x+j,y+7,1,1,rim);
    box(x-1,y+(shouting?10:8),5,1,bone);
    if (style === 1) {
      box(x-4,y,9,2,cloth[1]!); box(x-5,y+1,10,1,cloth[2]!);
      box(x-6,y+2,3,2,cloth[1]!);
    } else if (style === 2 || style === 5) {
      box(x-4,y,8,3,'#494252'); box(x-3,y-1,6,2,'#766573');
      box(x-5,y+2,11,1,style===2 ? brass : '#ada0a0');
      box(x,y-1,1,4,'#b39a88');
      if(style===5) for(const s of [-1,1]) {
        box(x+s*5,y-1,2,3,shadow); box(x+s*6,y-2,1,2,rim);
      }
    } else if (style === 4) {
      box(x-4,y,9,2,brass);
      for(let j=-4;j<=4;j+=4) box(x+j,y-2,1,3,rim);
      box(x,y,1,2,fire);
    }
    for (const s of [-1,1]) {
      let ex=s*5, ey=-10, hx=s*4, hy=-7;
      if (pose === 'cover') {
        ex=s*7; ey=-14; hx=s*2; hy=-19;
      } else if (pose === 'duck') {
        ex=s*7; ey=-12; hx=x+s*4; hy=-17;
      } else if (pose === 'salute' || pose === 'stamp') {
        ex=s*6; ey=-13; hx=s*7; hy=-18;
        if(s===1 && pose==='salute') { ex=7; ey=-19; hx=7; hy=-25; }
      } else if (s===1 && (pose==='flag' || pose==='wave' || pose==='cup')) {
        ex=6; ey=-14; hx=8; hy=-19;
        if(pose==='cup'){
          box(8,-24,1,6,brass); box(6,-23,5,3,brass); box(6,-24,5,1,rim);
          box(7,-23,3,1,fire);
        } else {
          box(8,-29,1,15,brass); box(8,-30,1,2,rim);
          for(let i=0;i<11;i++){
            const y=-28+Math.round(Math.sin(i*.48+(pose==='wave'?2:0)));
            box(7-i,y,1,i>7?4:6,cloth[1]!);
            box(7-i,y,1,1,cloth[2]!);
            if(i>=3 && i<=5) box(7-i,y+2,1,i===4?3:1,rim);
          }
        }
      } else if (shouting && !shock) {
        ex=s*7; ey=-18; hx=s*(pose==='raise'?9:7); hy=pose==='raise'?-25:-21;
      } else if (shock) {
        ex=s*8; ey=-14; hx=x+s*5; hy=-19;
      } else if (pose==='point' && s===1) {
        ex=8; ey=-13; hx=11; hy=-12;
      } else if (pose==='clap' || pose==='open') {
        ex=s*6; ey=-10; hx=pose==='clap' ? 2+s : s*7; hy=-14;
      }
      limb(tilt+s*4,chest,ex,ey); limb(ex,ey,hx,hy);
      box(hx-1,hy-1,3,3,shadow); box(hx-1,hy-1,3,2,bone);
      box(hx,hy-1,1,1,rim);
      if (s===1 && pose==='shield') {
        for (let dy=-5;dy<=5;dy++) {
          const w=Math.round(Math.sqrt(30-dy*dy));
          box(5-w,-13+dy,2*w+1,1,brass);
          if (Math.abs(dy)<5) box(6-w,-13+dy,2*w-1,1,cloth[0]!);
        }
        box(4,-15,3,5,brass); box(3,-14,5,3,brass); box(4,-14,2,2,rim);
      }
    }
  }
}

export function drawSeat(g: CanvasRenderingContext2D, sheet: HTMLCanvasElement, crowd: Gallery,
  x:number,y:number,seat:number,bank:number,seed:number,camX:number,t:number,throwSide=0,throwAge=0): void {
  const distance = crowd.origin - (x + camX);
  const delay = Math.abs(distance)/850 + bank*.055 + seed*.11;
  const actor = t && !throwSide && crowd.comic?.seat===seat && crowd.comic.bank===bank ? crowd.comic : undefined;
  const laugh = actor?.gag==='teeth';
  const toss = actor?.gag==='clunk';
  const pose = throwSide ? (throwAge < 0 ? 'salute' : 'point') : toss ? 'open' : laugh ? 'lean' : response(crowd,delay,seed,t);
  const lookLeft = throwSide ? throwSide < 0 : t && crowd.call !== 'quiet' && crowd.age < 3.5 ? distance < 0 : seed < .5;
  const row = (Math.abs(seat*7 + bank*11 + Math.floor(seed*31)) % 6) + (lookLeft ? 6 : 0);
  const elapsed = crowd.age-delay;
  const since = crowd.fall ? crowd.age - crowd.fall.impact - delay * .46 : -1;
  const wild = t && since >= 0 && crowd.age < 2.96;
  const jump = throwSide ? 0 : wild ? Math.abs(Math.sin(since * (7 + seed * 2))) * (5 + seed * 8) :
    pose==='raise' || pose==='shout' ? Math.abs(Math.sin(elapsed*7))*(3+seed*5) :
    pose==='bow' || !t ? 0 : Math.sin(t*3+seed*40)*.8;
  const src = poses.indexOf(pose)*FRAME;
  const left = Math.round(x)-FRAME/2, top = Math.round(y-jump)-HEIGHT;
  if (wild && seed > .89 && since > .25 && since < 1.18) {
    // A few front-row fanatics throw their own skulls and catch them on the next downbeat.
    const k = (since - .25) / .93;
    const split = HEIGHT - 15;
    g.drawImage(sheet,src,row*HEIGHT+split,FRAME,HEIGHT-split,left,top+split,FRAME,HEIGHT-split);
    g.save();
    g.translate(left+FRAME/2,top+split-5-Math.round(92*k*(1-k)));
    g.rotate((lookLeft ? -1 : 1) * k * Math.PI * 2);
    g.drawImage(sheet,src,row*HEIGHT,FRAME,split,-FRAME/2,5-split,FRAME,split);
    g.restore();
    return;
  }
  if (!actor) {
    g.drawImage(sheet,src,row*HEIGHT,FRAME,HEIGHT,left,top,FRAME,HEIGHT);
    return;
  }
  // Separate the skull above the collar. For the cackle, leave the jaw on the shoulders.
  const age = crowd.comicAge;
  const split = HEIGHT-(toss?14:13);
  const hop = Math.min(1,age/.78);
  const lift = toss ? 4*hop*(1-hop)*17 : Math.abs(Math.sin(age*23))*4*(1-age/1.12);
  const sway = toss ? Math.sin(hop*2*Math.PI)*4 : Math.sin(age*17)*2;
  g.drawImage(sheet,src,row*HEIGHT+split,FRAME,HEIGHT-split,left,top+split,FRAME,HEIGHT-split);
  g.drawImage(sheet,src,row*HEIGHT,FRAME,split,left+Math.round(sway),top-Math.round(lift),FRAME,split);
  if (toss && age>.78) {
    // A pair of little stars as the skull lands back on its spine.
    g.fillStyle='#ffdc84';
    for(const side of [-1,1]) {
      const dx=left+FRAME/2+side*Math.round(6+12*(age-.78)), dy=top+5-Math.round((age-.78)*11);
      g.fillRect(dx-1,dy,3,1); g.fillRect(dx,dy-1,1,3);
    }
  }
}

export const gallerySize = [poses.length*FRAME,12*HEIGHT] as const;
