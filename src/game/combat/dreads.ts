import { DREADS, DREAD_TIMING as timing, RITES, RITE_KEYS, type DreadKind, type Rite } from '../data/dreads.ts';
import type { Renderer } from '../engine/core.ts';
import type { Rng } from '../engine/rng.ts';
import { RoadBoss } from './road.ts';
import type { FoeRegistryEntry } from './registry.ts';
import { overlap, type Box, type Light, type World } from './types.ts';

let sheet: HTMLImageElement;
export function setDreadArt(image: HTMLImageElement) { sheet=image; }

interface Mark extends Box {rite:Rite; delay:number}
type Floor=(x:number)=>number;
export function sequence(kind:DreadKind, turn:number, enraged:boolean, x:number, aim:number, dir:number, floor:Floor):Mark[] {
  const marks:Mark[]=[];
  const add=(rite:Rite,cx:number,delay=0)=>{
    const [w,h]=RITES[rite];
    marks.push({rite,x:cx-w/2,y:floor(cx)-h,w,h,delay});
  };
  const odd=turn%2===1;
  switch(kind) {
    case 'hart':
      if(odd) {
        for(let j=0;j<3;j++) add('rush',x+dir*(18+j*40),j*.14);
        if(enraged) add('antler',x-dir*22,.58);
      } else {
        add('antler',aim);
        add('antler',aim+dir*42,.36);
        if(enraged) add('antler',aim-dir*42,.36);
      }
      break;
    case 'rime':
      if(odd) {
        for(let j=-2;j<=2;j++) add('frost',aim+j*32,(2-Math.abs(j))*.17);
        if(enraged) add('shard',aim,.75);
      } else {
        add('shard',aim);
        for(const side of [-1,1]) add('shard',aim+side*33,.31);
        if(enraged) for(const side of [-1,1]) add('shard',aim+side*65,.59);
      }
      break;
    case 'maw':
      if(odd) {
        add('bite',aim); add('bite',x-dir*26,.41);
        if(enraged) add('bite',aim+dir*54,.77);
      } else {
        for(const side of [-1,1]) {
          add('briar',aim+side*68);
          add('briar',aim+side*34,.26);
        }
        add('bite',aim,.63);
        if(enraged) add('briar',x,.99);
      }
      break;
    case 'seraph':
      if(enraged && turn%3===2) {
        // A moving refuge between the paired beams, followed by a low sun wheel.
        for(let i=0;i<3;i++) for(const side of [-1,1]) add('gaze',aim+dir*(i-1)*28+side*32,i*.34);
        for(let j=-1;j<=1;j++) add('halo',aim+dir*28+j*39,1.18);
      } else if(odd) {
        for(let j=0;j<4;j++) add('halo',aim+dir*(j-1)*38,.14*j);
        add('gaze',aim-dir*39,.79);
      } else {
        for(let j=-2;j<=2;j++) add('gaze',aim+j*44,0);
        for(let j=-2;j<2;j++) add('gaze',aim+j*44+22,.49);
        if(enraged) add('halo',aim,.98);
      }
      break;
  }
  return marks;
}

// Follow the hillside, ignoring platforms overhead. Never relocate the tell after it appears.
function surface(w:World,x:number,y:number) {
  for(let dy=-64;dy<=80;dy+=4) if(w.solidAt(x,y+dy) && !w.solidAt(x,y+dy-4))
    return Math.floor((y+dy)/16)*16;
  return y;
}

export class Dread extends RoadBoss {
  readonly kind:DreadKind;
  protected readonly barHeight=83;
  private turn=0;
  private marks:Mark[]=[];
  private duration=0;
  private tell=0;
  private spent=false;
  private step=0;
  private home:number;
  private from=0;
  private to=0;
  constructor(kind:DreadKind,x:number,y:number,rng:Rng) {
    super(x,y,rng,DREADS[kind].hp,false);
    this.kind=kind;
    this.home=x;
    this.damage=DREADS[kind].damage;
  }
  hurtbox() {
    if(this.dead) return null;
    const {width:w,height:h}=DREADS[this.kind];
    return {x:this.x-w/2,y:this.y-h,w,h};
  }
  attackBox(target?:Box) {
    if(this.dead || this.state!=='cast' || this.spent || this.stunT>0) return null;
    const hit=this.marks.find(m=>this.t>=m.delay && this.t<m.delay+timing.active && (!target||overlap(m,target)));
    if(hit && target) this.spent=true;
    return hit??null;
  }
  hit(dmg:number,_dir:number,w:World) {
    if(this.dead || (!this.loose && Math.abs(w.player.x+w.player.w/2-this.x)>timing.leash) ||
        Math.abs(w.player.y+w.player.h-this.y)>96) return false;
    this.hp=Math.max(0,this.hp-dmg);
    this.flash=.1;
    const d=DREADS[this.kind];
    if(!this.hp) {
      this.marks=[];
      this.defeat(w,[d.color,'#ffeecb','#603343'],{souls:d.souls,soulsSpan:8,flaskChance:1});
    } else if(!this.awake) this.wake(w);
    return true;
  }
  update(dt:number,w:World) {
    this.tick(dt);
    if(this.dead) { if(this.t>=timing.death) this.gone=true; return; }
    const d=DREADS[this.kind];
    const aim=w.player.x+w.player.w/2,dx=aim-this.x;
    if(!w.playerActive || (!this.loose && Math.abs(dx)>timing.leash) || Math.abs(w.player.y+w.player.h-this.y)>96) {
      this.marks=[]; this.awake=false; this.set('dormant'); return;
    }
    if(!this.awake) {
      if(Math.abs(dx)<=d.reach) this.wake(w);
      return;
    }
    if(!this.phase2 && this.hp<=this.maxHp/2) {
      this.marks=[];
      this.turn=this.kind==='seraph'?2:1;
      this.checkPhase(w);
      return;
    }
    if(this.state==='tell') {
      if(this.t>=this.tell) {
        this.set('cast'); this.spent=false;
        w.sfx(this.kind==='maw'?'bones':this.kind==='hart'?'roar':'flare');
        w.shake(.2);
      }
      return;
    }
    if(this.state==='cast') {
      if(this.to!==this.from) {
        const u=Math.min(1,this.t/.39);
        const nx=this.from+(this.to-this.from)*u;
        this.y=surface(w,nx,this.y);
        this.x=nx;
      }
      if(this.t>=this.duration) {
        this.marks=[]; this.set('recover');
        this.rest=d.rest*(this.phase2?timing.phaseSpeed:1);
      }
      return;
    }
    this.facing=dx<0?-1:1;
    if(this.state==='recover' ? this.t<this.rest : this.t<timing.roar) return;
    this.tell=d.tell*(this.phase2?timing.phaseSpeed:1);
    this.marks=sequence(this.kind,this.turn++,this.phase2,this.x,aim,this.facing,x=>surface(w,x,this.y));
    this.duration=Math.max(...this.marks.map(m=>m.delay))+timing.active+timing.fade;
    this.from=this.to=this.x;
    if(this.marks[0].rite==='rush') {
      for(let j=4;j<=104;j+=4) {
        const nx=this.x+this.facing*j;
        if(Math.abs(nx-this.home)>120 || !w.groundAt(nx,this.y+3) || w.solidAt(nx,this.y-5)) break;
        this.to=nx;
      }
    }
    this.step++;
    this.set('tell');
    w.sfx('kindle');
  }
  lights(out:Light[]) {
    if(!this.dead) out.push([this.x,this.y-39,48,this.state==='tell'?.95:.48]);
  }
  draw(r:Renderer,camX:number,camY:number,time:number) {
    if(!sheet) return;
    const g=r.ctx,d=DREADS[this.kind];
    const frame=this.dead?11:this.state==='tell'?4+Math.min(3,Math.floor(this.t/this.tell*4)):
      this.state==='cast'?8+Math.min(1,Math.floor(this.t*6)):this.state==='recover'?10:
      this.state.startsWith('roar')?7:Math.floor((time*5+this.phase)%4);
    g.save();
    g.translate(Math.round(this.x-camX),Math.round(this.y-camY));
    g.scale(this.facing,1);
    if(this.dead) {g.globalAlpha=this.fade(timing.death,.75); g.translate(0,Math.floor(this.t*7));}
    if(this.flash>0) g.globalAlpha*=.58;
    g.drawImage(sheet,frame*112,d.row*88,112,88,-56,-84,112,88);
    if(this.phase2&&!this.dead) {
      g.fillStyle=d.color;
      for(let j=0;j<9;j++) g.fillRect(Math.round(Math.sin(j*13+this.step)*26),-Math.floor((j*37+time*24)%62),1,3);
    }
    g.restore();
    this.bar(r,camX,camY);
    if(this.stunT>0) return;
    for(const m of this.marks) {
      const age=this.t-(this.state==='tell'?this.tell:0)-m.delay;
      if(age < -this.tell || age>=timing.active+timing.fade) continue;
      const f=age<0?Math.floor((1+age/this.tell)*8):8+Math.floor(age/(timing.active+timing.fade)*10);
      g.drawImage(sheet,f*64,352+RITE_KEYS.indexOf(m.rite)*88,64,88,Math.round(m.x+m.w/2-camX)-32,Math.round(m.y+m.h-camY)-80,64,88);
    }
  }
}

export const DREAD_FOES:FoeRegistryEntry[]=(Object.keys(DREADS) as DreadKind[]).map(kind=>({
  def:{kind},create:(x,y,ctx)=>new Dread(kind,x,y,ctx.rng),
}));
