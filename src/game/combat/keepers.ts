import { CAST, KEEPERS, VIGILS, vigilIds, type KeeperKind } from '../data/vigils.ts';
import type { Renderer } from '../engine/core.ts';
import type { Rng } from '../engine/rng.ts';
import { Foe } from './foes.ts';
import type { FoeRegistryEntry } from './registry.ts';
import { overlap, type Box, type Light, type World } from './types.ts';

let sheet: HTMLImageElement;
/** The painter's cells (`scripts/art/keepers.ts`): width, height and the row the feet stand on. Its strikes lie below. */
const CELL_W = 80, CELL_H = 72, CELL_FEET = 65;
/** How high over the feet each keeper's bar hangs: clear of chimney, reef and crown. */
const BAR: Record<KeeperKind, number> = {sexton:46, mourner:53, augur:45, herald:52};
export function setKeeperSheet(image: HTMLImageElement) { sheet = image; }

interface Stroke extends Box { delay: number; row: number }
const widths = [30, 24, 18, 46, 26];
const heights = [25, 14, 64, 15, 46];
/** Lock the entire sequence before the first warning. All positions are world pixels. */
export function pattern(kind: KeeperKind, x: number, y: number, target: number, dir: number, alternate: boolean): Stroke[] {
  const gap = KEEPERS[kind].interval;
  function hit(row: number, cx: number, beat: number): Stroke {
    const w = widths[row], h = heights[row];
    return { x: cx - w / 2, y: y - h, w, h, delay: gap * beat, row };
  }
  switch (kind) {
    case 'sexton': return [hit(0, alternate ? target : x + dir * 16, 0), hit(0, alternate ? x : target, 1)];
    case 'mourner': return [-2,-1,0,1,2].map(i => hit(1, target + i * 24, (alternate ? Math.abs(i) : 2 - Math.abs(i)) * .66));
    case 'augur': return [hit(2, target, 0), hit(2, target - 32, 1), hit(2, target + 32, 1),
      ...(alternate ? [hit(2, target, 2)] : [])];
    case 'herald': return [hit(3, x + dir * 20, 0), hit(3, x + dir * 63, .6),
      hit(4, target, 1.7), hit(4, alternate ? x - dir * 20 : x + dir * 20, 2.7)];
  }
}

// The final keeper remembers a spell from the previous road. The echo
// shares the cast's damage budget, but punishes an early return to melee.
const echoes: Record<KeeperKind, number> = {sexton:0, mourner:0, augur:1, herald:2};
export function echo(kind: KeeperKind, strokes: Stroke[], target: number, y:number) {
  const row = echoes[kind];
  const delay = Math.max(...strokes.map(s => s.delay)) + CAST.echoDelay;
  return { x: target - widths[row]/2, y:y-heights[row], w:widths[row], h:heights[row], row, delay };
}

export class Keeper extends Foe {
  private readonly last: boolean;
  readonly kind: KeeperKind;
  readonly origin: number;
  private strokes: Stroke[] = [];
  private alternate = false;
  private released = 0;
  private spent = false;
  private stride = 0;
  private walking = false;
  constructor(kind: KeeperKind, x: number, y: number, rng: Rng) {
    super(x, y, rng, KEEPERS[kind].hp, 'watch');
    this.kind = kind;
    this.origin = x;
    const route = VIGILS[vigilIds.find(id => VIGILS[id].foe === kind)!];
    const column = Math.floor(x/16);
    this.last = route.guards.at(-1) === column;
    this.alternate = route.guards.findIndex(c => c === column) % 2 === 1;
    this.damage = KEEPERS[kind].damage;
  }
  hurtbox() { return this.dead ? null : {x:this.x-8, y:this.y-26, w:16, h:26}; }
  attackBox(target?: Box): Box | null {
    if (this.state !== 'cast' || this.dead || this.spent || this.stunT > 0) return null;
    const stroke = this.strokes.find(s => this.t >= s.delay && this.t < s.delay + CAST.active && (!target || overlap(s,target)));
    if (stroke && target) this.spent = true;
    return stroke ?? null;
  }
  update(dt: number, w: World) {
    this.t += dt;
    this.walking = false;
    this.flash = Math.max(0,this.flash-dt);
    if (this.dead) { if (this.t > .36) this.gone = true; return; }
    if (!w.playerActive) { this.set('watch'); this.strokes = []; return; }
    const spec = KEEPERS[this.kind];
    const px = w.player.x + w.player.w/2;
    const dx = px-this.x;
    if (this.state === 'watch') {
      this.facing = dx >= 0 ? 1 : -1;
      if (Math.abs(dx) > spec.range + 42 || Math.abs(w.player.y+w.player.h-this.y) > CAST.alertHeight) return;
      // Advance between volleys without leaving the flat causeway.
      if (Math.abs(dx) > 26 && Math.abs(this.x-this.origin+this.facing) < CAST.strideLimit &&
          !w.solidAt(this.x + this.facing * 9,this.y-4)) {
        this.x += this.facing * (32 + spec.row*5) * dt;
        this.stride += dt;
        this.walking = true;
      }
      if (this.t < CAST.turn || Math.abs(dx) > spec.range) return;
      this.strokes = pattern(this.kind, this.x, this.y, px, this.facing, this.alternate);
      if (this.last) this.strokes.push(echo(this.kind,this.strokes,px,this.y));
      this.alternate = !this.alternate;
      this.set('tell');
      w.sfx('kindle');
    } else if (this.state === 'tell' && this.t >= spec.tell) {
      this.set('cast');
      this.spent = false;
      this.released = 0;
      w.sfx(this.kind === 'herald' ? 'blade' : 'flare');
    } else if (this.state === 'cast') {
      const count = this.strokes.filter(s => s.delay <= this.t).length;
      if (count > this.released) {
        this.released = count;
        for (const s of this.strokes) if (s.delay <= this.t && s.delay > this.t-dt)
          w.burst(s.x+s.w/2,this.y-3,5,['#f6f1e6','#e3c891'],42,3);
      }
      if (this.strokes.every(s => this.t >= s.delay + CAST.active + CAST.fade)) {
        this.strokes = [];
        this.set('recover');
      }
    } else if (this.state === 'recover' && this.t > spec.rest) this.set('watch');
  }
  hit(dmg: number, _dir: number, w: World) {
    if (this.dead) return false;
    this.hp = Math.max(0,this.hp-dmg);
    this.flash = .1;
    if (!this.hp) {
      this.dead = true;
      this.set('fall');
      this.strokes = [];
      w.sfx('bones');
      w.drop(this.x,this.y-12,KEEPERS[this.kind].souls,CAST.flaskChance);
      w.burst(this.x,this.y-14,18,['#f6f1e6','#e3c891','#9580b5'],65,3);
    }
    return true;
  }
  lights(out: Light[]) {
    if (!this.dead) out.push([this.x,this.y-20,34,.52]);
    if (this.state === 'cast') for (const s of this.strokes)
      if (this.t >= s.delay && this.t < s.delay+CAST.active) out.push([s.x+s.w/2,this.y-9,42,.8]);
  }
  draw(r: Renderer, camX: number, camY: number, time: number) {
    if (!sheet) return;
    const g = r.ctx, spec = KEEPERS[this.kind];
    const x = Math.round(this.x-camX), y = Math.round(this.y-camY);
    const frame = this.state === 'tell' ? 8 + Math.min(3,Math.floor(this.t/spec.tell*4))
      : this.state === 'cast' ? 12 : this.state === 'recover' || this.dead ? 13
      : this.walking ? 4 + Math.floor(this.stride*7)%4 : Math.floor(time*4 + this.phase)%4;
    g.save();
    g.translate(x,y);
    g.scale(this.facing,1);
    if (this.dead) { g.globalAlpha = Math.max(0,1-this.t/.36); g.translate(0,Math.round(this.t*18)); }
    if (this.flash > 0) g.globalAlpha *= .6;
    g.drawImage(sheet,frame*CELL_W,spec.row*CELL_H,CELL_W,CELL_H,-CELL_W/2,1-CELL_FEET,CELL_W,CELL_H);
    g.restore();
    if (this.hp < this.maxHp && !this.dead) {
      g.fillStyle='#18131e'; g.fillRect(x-11,y-BAR[this.kind],22,4);
      g.fillStyle='#e3a462'; g.fillRect(x-10,y-BAR[this.kind]+1,Math.ceil(20*this.hp/this.maxHp),2);
    }
    if (this.last && !this.dead) {
      g.fillStyle='#ffd47a';
      for (const d of [-1,0,1]) g.fillRect(x+d*4-1,y-BAR[this.kind]-6+Math.abs(d),2,3);
    }
    if (this.stunT > 0) return;
    for (const s of this.strokes) {
      const at = this.t - (this.state === 'tell' ? spec.tell : 0) - s.delay;
      if (at < -spec.tell || at >= CAST.active+CAST.fade) continue;
      const col = at < 0 ? Math.floor((1 + at/spec.tell)*8) : 8 + Math.floor(at/(CAST.active+CAST.fade)*10);
      g.drawImage(sheet,col*64,CELL_H*4+s.row*80,64,80,Math.round(s.x+s.w/2-camX)-32,y-72,64,80);
    }
  }
}

export const KEEPER_FOES: FoeRegistryEntry[] = (Object.keys(KEEPERS) as KeeperKind[]).map(kind => ({
  def:{kind}, create:(x,y,ctx) => new Keeper(kind,x,y,ctx.rng),
}));
