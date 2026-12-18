/** The gallery observes the local fight. No combat RNG or network events. */
export type Call = 'quiet' | 'arrival' | 'strike' | 'hurt' | 'rally' | 'victory' | 'mourning' | 'dodge' | 'guard' | 'flurry' | 'peril' | 'recovery';

export class Gallery {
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

  begin(x: number, hp: number): void {
    this.echo = this.chain = this.gap = this.defence = 0;
    this.life = hp;
    this.champion = 1;
    this.react('arrival', x);
  }

  react(call: Call, x: number): void {
    this.age = 0;
    this.origin = x;
    this.call = call;
    this.heat = call === 'mourning' || call === 'quiet' ? 0 :
      call === 'strike' ? Math.min(1, this.heat + .32) : call === 'arrival' ? .8 : 1;
  }

  tick(dt: number): void {
    this.age += dt;
    this.gap += dt;
    this.defence = Math.max(0, this.defence - dt);
    this.echo = Math.max(0, this.echo - dt);
    this.heat = Math.max(0, this.heat - dt * .36);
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
type Pose = typeof poses[number];
const FRAME = 26;
const HEIGHT = 32;

/** The nearer benches answer first. Each seat keeps its own temperament and timing. */
export function response(crowd: Gallery, delay: number, seed: number, time: number): Pose {
  if (!time) return 'still';
  const age = crowd.age - delay;
  const beat = Math.floor(time * (5 + seed * 2) + seed * 9) % 2;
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
  x:number,y:number,seat:number,bank:number,seed:number,camX:number,t:number): void {
  const distance = crowd.origin - (x + camX);
  const delay = Math.abs(distance)/850 + bank*.055 + seed*.11;
  const pose = response(crowd,delay,seed,t);
  const lookLeft = t && crowd.call !== 'quiet' && crowd.age < 3.5 ? distance < 0 : seed < .5;
  const row = (Math.abs(seat*7 + bank*11 + Math.floor(seed*31)) % 6) + (lookLeft ? 6 : 0);
  const age = crowd.age-delay;
  const jump = pose==='raise' || pose==='shout' ? Math.abs(Math.sin(age*7))*(3+seed*5) :
    pose==='bow' || !t ? 0 : Math.sin(t*3+seed*40)*.8;
  g.drawImage(sheet,poses.indexOf(pose)*FRAME,row*HEIGHT,FRAME,HEIGHT,
    Math.round(x)-FRAME/2,Math.round(y-jump)-HEIGHT,FRAME,HEIGHT);
}

export const gallerySize = [poses.length*FRAME,12*HEIGHT] as const;
