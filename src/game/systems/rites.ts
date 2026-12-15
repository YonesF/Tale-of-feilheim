import { POWERS, SIGIL, type Power } from '../data/set-boons.ts';
import { overlap, type World } from '../combat/types.ts';
import type { Foe } from '../combat/foes.ts';
import type { SkillHost } from './skills.ts';
import type { PlayerController, PlayerSkill } from './player.ts';
import { strike } from './mods.ts';

const attacks = {
  regent: {near:1, far:46, height:39, damage:2, push:0, sound:'swing'},
  harrier: {near:-46, far:46, height:37, damage:2, push:185, sound:'dash'},
  dawn: {near:9, far:41, height:59, damage:4, push:0, sound:'fire'},
  saint: {near:-31, far:31, height:41, damage:1, push:125, sound:'guard'},
} as const;

/** Anchor each rite at cast time. An overlapping second skill has its own timeline. */
export class Rite {
  readonly id:Power;
  readonly x:number;
  readonly y:number;
  readonly dir:number;
  readonly left:number;
  readonly right:number;
  readonly height:number;
  time = 0;

  constructor(id:Power, skill:PlayerSkill, feet:number, host:SkillHost) {
    this.id=id;
    this.x=skill.x0;
    this.y=feet;
    this.dir=skill.dir;
    const limit = (dir:number) => {
      for(let d=1; d<=SIGIL.w/2; d++) if(host.solidAt(this.x+dir*d, feet-9)) return d-1;
      return SIGIL.w/2;
    };
    this.left=this.x-limit(-1);
    this.right=this.x+limit(1);
    let h=10;
    const column=Math.max(this.left,Math.min(this.right,this.x+(id==='dawn'?25*this.dir:0)));
    while(h<SIGIL.feet && !host.solidAt(column,feet-h)) h++;
    this.height=h;
  }

  advance(dt:number, pc:PlayerController, host:SkillHost, foes:readonly Foe[], world:World, l:number, r:number) {
    const before=this.time*SIGIL.fps;
    this.time+=dt;
    const after=this.time*SIGIL.fps;
    for(const frame of [SIGIL.impact,SIGIL.second]) {
      if(before>=frame || after<frame || (frame===SIGIL.second && this.id!=='regent')) continue;
      const a=attacks[this.id];
      host.sfx(a.sound);
      if(this.id==='saint') host.ward?.();
      if(this.id==='harrier') {
        pc.dashCd=0;
        pc.airDash=true;
      }
      const x=Math.max(this.left,this.x+(this.dir>0?a.near:-a.far));
      const end=Math.min(this.right,this.x+(this.dir>0?a.far:-a.near));
      const h=Math.min(this.height,a.height);
      if(end<=x) continue;
      const box={x,y:this.y-h,w:end-x,h};
      for(const f of foes) {
        if(f.dead || f.x<l || f.x>r) continue;
        const hb=f.hurtbox();
        if(!hb || !overlap(box,hb)) continue;
        const d=f.x>=this.x?1:-1;
        if(!strike(f,a.damage,d,world)) continue;
        if(a.push && !f.dead && !f.isBoss) f.stagger(d,a.push);
        host.stop(0.028);
      }
    }
    return after<SIGIL.frames;
  }

  draw(g:CanvasRenderingContext2D,sheet:HTMLImageElement,cx:number,cy:number) {
    const {w,h,feet,fps}=SIGIL;
    g.save();
    g.translate(Math.round(this.x-cx),Math.round(this.y-cy));
    g.beginPath();
    g.rect(this.left-this.x,-this.height,this.right-this.left,this.height+h-feet);
    g.clip();
    g.scale(this.dir,1);
    g.drawImage(sheet,Math.floor(this.time*fps)*w,POWERS.indexOf(this.id)*h,w,h,-w/2,-feet,w,h);
    g.restore();
  }
}
