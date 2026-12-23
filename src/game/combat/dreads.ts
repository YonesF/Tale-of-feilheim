import { airborne, launch, wingFrame, type Flight } from './flight.ts';
import { FLIGHT, HUNT } from '../data/gaits.ts';
import { pressOf } from '../data/arts.ts';
import { DREADS, DREAD_TIMING as timing, type DreadKind } from '../data/dreads.ts';
import type { Renderer } from '../engine/core.ts';
import type { Rng } from '../engine/rng.ts';
import { RoadBoss } from './road.ts';
import { chases, footfall, gaitOf, runFrame, tread } from './sprint.ts';
import type { FoeRegistryEntry } from './registry.ts';
import type { Light, World } from './types.ts';

/** A cell on both sheets, and the row of it that lies on the ground's first row (scripts/art/dreads.ts). */
const W=168,H=136,FEET=130;
let sheet:HTMLImageElement, runs:HTMLImageElement;
export function setDreadArt(image: HTMLImageElement, running: HTMLImageElement) { sheet=image; runs=running; }

export class Dread extends RoadBoss {
  readonly kind:DreadKind;
  protected get barHeight() { return this.kind==='hart'?112:this.kind==='rime'?92:this.kind==='maw'?80:108; }
  /** How many arts have come one upon another. */
  private chained=0;
  private duration=0;
  private tell=0;
  private step=0;
  private home:number;
  /** On its way to you, how far it has run (px), and what is left of its rest (s) (T-150). */
  private going=false;
  private ran=0;
  private owed=0;
  private flight: Flight | null = null;
  private lastRoute=-1;
  private groundHunts=0;
  constructor(kind:DreadKind,x:number,y:number,rng:Rng) {
    super(x,y,rng,DREADS[kind].hp,false);
    this.kind=kind;
    this.home=x;
    this.damage=DREADS[kind].damage;
  }
  hurtbox() {
    if(this.dead) return null;
    const {width:w,height:h}=DREADS[this.kind];
    return {x:this.x-w/2,y:this.y-h-(this.flight?.up ?? 0),w,h};
  }
  hit(dmg:number,_dir:number,w:World) {
    if(this.dead || (!this.loose && Math.abs(w.player.x+w.player.w/2-this.x)>timing.leash) ||
        (!this.loose && Math.abs(w.player.y+w.player.h-this.y)>96)) return false;
    this.hp=Math.max(0,this.hp-dmg);
    this.flash=.1;
    const d=DREADS[this.kind];
    if(!this.hp) {
      this.defeat(w,[d.color,'#ffeecb','#603343'],{souls:d.souls,soulsSpan:8,flaskChance:1});
    } else if(!this.awake) this.wake(w);
    return true;
  }
  update(dt:number,w:World) {
    this.tick(dt);
    if(this.dead) { if(this.t>=timing.death) this.gone=true; return; }
    const d=DREADS[this.kind];
    const aim=w.player.x+w.player.w/2,dx=aim-this.x;
    if(!w.playerActive || (!this.loose && (Math.abs(dx)>timing.leash || Math.abs(w.player.y+w.player.h-this.y)>96))) {
      this.awake=false; this.set('dormant'); return;
    }
    if(!this.awake) {
      if(Math.abs(dx)<=d.reach) this.wake(w);
      return;
    }
    if(this.flight) {
      if(airborne(this,this.flight,dt,w)) return;
      this.flight=null;
    }
    if(!this.phase2 && this.hp<=this.maxHp/2) {
      this.checkPhase(w);
      return;
    }
    if(this.state==='tell') {
      if(this.t>=this.tell) {
        this.set('cast');
        w.sfx(this.kind==='maw'?'bones':this.kind==='hart'?'roar':'flare');
        w.shake(.2);
      }
      return;
    }
    if(this.state==='cast') {
      if(this.t>=this.duration) {
        const press=pressOf(this.wrath);
        if(++this.chained<press.chain) { this.hunt(0); return; }
        this.chained=0;
        this.set('recover');
        this.rest=d.rest*(this.phase2?timing.phaseSpeed:1)*press.rest;
      }
      return;
    }
    this.facing=dx<0?-1:1;
    if(this.state==='recover') {
      if(this.t>=this.rest*HUNT.spent) this.hunt(this.rest*(1-HUNT.spent));
      return;
    }
    if(this.state!=='hunt') { if(this.t>=timing.roar) this.hunt(0); return; }
    if(this.pursuit && this.t<=dt && (this.kind==='rime'||this.kind==='seraph')) {
      if(this.groundHunts) this.groundHunts--;
      else {
        this.flight=launch(this.kind,this.x,aim,w,this.lastRoute);
        this.lastRoute=this.flight.route;
        this.groundHunts=this.kind==='rime' && w.rng.next()<.46 ? 2 : 1;
        return;
      }
    }
    const g=gaitOf(this.kind)!;
    const vx=this.pursuit?.velocity(this,dx,dt,w);
    if(vx) this.facing=Math.sign(vx);
    this.going=vx!==undefined ? !!vx && this.advance(Math.abs(vx),dt,w) : chases(g,Math.abs(dx),this.going)&&this.advance(g.speed+(this.phase2?g.rage:0),dt,w);
    if(this.t<this.owed || (this.going && this.t<this.owed+g.time) || !this.arts!.clearFor(this)) return;
    this.going=false;
    this.facing=aim<this.x?-1:1;
    const art=this.arts!.perform(this,w,aim);
    this.tell=art.tell;
    this.duration=art.length;
    this.step++;
    this.set('tell');
    w.sfx('kindle');
  }
  private hunt(owed:number) { this.owed=owed; this.going=false; this.set('hunt'); }
  /** A stride of the chase: never off a ledge, into a wall or, on the road, far from where it waits. */
  private advance(speed:number,dt:number,w:World) {
    const g=gaitOf(this.kind)!,nx=this.x+this.facing*speed*dt;
    if(!this.loose && Math.abs(nx-this.home)>timing.roam && Math.abs(nx-this.home)>Math.abs(this.x-this.home)) return false;
    const ny=tread(w,nx,this.y,this.facing*DREADS[this.kind].width/2);
    if(ny===null) return false;
    this.x=nx; this.y=ny;
    const before=this.ran;
    this.ran+=speed*dt;
    footfall(w,g,before,this.ran,this.x,this.y,this.facing);
    return true;
  }
  lights(out:Light[]) {
    if(!this.dead) out.push([this.x,this.y-39-(this.flight?.up ?? 0),48,this.state==='tell'?.95:.48]);
  }
  draw(r:Renderer,camX:number,camY:number,time:number) {
    if(!sheet) return;
    const g=r.ctx,d=DREADS[this.kind];
    const frame=this.dead?11:this.state==='tell'?4+Math.min(3,Math.floor(this.t/this.tell*4)):
      this.state==='cast'?8+Math.min(1,Math.floor(this.t*6)):this.state==='recover'?10:
      this.state.startsWith('roar')?7:Math.floor((time*(this.going?11:5)+this.phase)%4);
    const gait=gaitOf(this.kind)!,running=this.state==='hunt'&&this.going&&!this.dead&&gait.row>=0;
    g.save();
    const up=this.flight?.up ?? 0;
    if(up>4) {
      g.fillStyle='#0a0710';
      g.globalAlpha=.45-up*.003;
      g.beginPath();
      g.ellipse(Math.round(this.x-camX),Math.round(this.y-camY),28-up*.13,3,0,0,2*Math.PI);
      g.fill();
      g.globalAlpha=1;
    }
    g.translate(Math.round(this.x-camX),Math.round(this.y-camY-up));
    g.scale(this.facing,1);
    if(this.dead) {g.globalAlpha=this.fade(timing.death,.75); g.translate(0,Math.floor(this.t*7));}
    if(this.flash>0) g.globalAlpha*=.58;
    if(this.flight && runs && !this.dead) {
      g.save();
      g.translate(0,-42);
      g.rotate(this.flight.pitch);
      g.drawImage(runs,wingFrame(this.flight)*W,FLIGHT[this.flight.kind].row*H,W,H,-W/2,42-FEET,W,H);
      g.restore();
    }
    else if(running) g.drawImage(runs,runFrame(gait,this.ran)*W,gait.row*H,W,H,-W/2,-FEET,W,H);
    else g.drawImage(sheet,frame*W,d.row*H,W,H,-W/2,-FEET,W,H);
    if(this.phase2&&!this.dead) {
      g.fillStyle=d.color;
      for(let j=0;j<9;j++) g.fillRect(Math.round(Math.sin(j*13+this.step)*26),-Math.floor((j*37+time*24)%62),1,3);
    }
    g.restore();
    this.bar(r,camX,camY);
  }
}

export const DREAD_FOES:FoeRegistryEntry[]=(Object.keys(DREADS) as DreadKind[]).map(kind=>({
  def:{kind},create:(x,y,ctx)=>new Dread(kind,x,y,ctx.rng),
}));
