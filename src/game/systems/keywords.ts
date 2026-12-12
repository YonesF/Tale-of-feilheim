/**
 * The skill tree's keywords and behaviour nodes in play (T-076, D-058; spec §3): Exposed, Burn and the "Ember kill",
 * the blade's bonuses (Opening Strike, Duelist's Oath's Edge, Drawing Cut, Anvil Strike, the Third Cut's throw),
 * Close Call, Gale Dancer, Cinder Feast, Wildfire, Cinder Wake, Hearth Ward, Ward Riposte and Last Stand.
 *
 * Every behaviour checks its node in `Mods.rules` first, so on a save with no ranks nothing here changes the game:
 * no hit, no draw and no `Math.random()` call (measure stays exact). Damage reaches a foe only through `strike()`
 * (the boss hit cap, integer damage), so Aurelheim's foes see it only as `hit()`'s `dmg` (rule 6). Cosmetic sparks use
 * `Math.random()`, as every burst does (D-014). Node-safe: side effects go through TreeFxHost.
 */
import type { Renderer } from '../engine/core.ts';
import type { Body } from '../engine/physics.ts';
import { overlap, type Box, type World } from '../combat/types.ts';
import type { Foe } from '../combat/foes.ts';
import { TREE_FX } from '../data/tree.ts';
import { capped, strike, swingDamage, type Mods } from './mods.ts';
import { PHANTOM_TINT, type PlayerAttack, type PlayerController } from './player.ts';
import type { Sfx } from '../../scripts/sound.ts';

const GOLD = ['#f6f1e6', '#e3c891', '#C5A46D'] as const;
const TEAL = ['#e6fbf5', '#8fd6c8', '#4f9e94'] as const;
const FLAME = ['#fff6dc', '#f6b462', '#E88B42'] as const;
const WARD = ['#e8f3ff', '#9cc4ec', '#5b8fc9'] as const;
/** Edge's pips (gold4). */
const EDGE_PIP = '#e3c891';

/** What the keywords need from the game (stubbed in Node tests). */
export interface TreeFxHost {
  mods(): Mods;
  sfx(name: Sfx): void;
  burst(x: number, y: number, n: number, colors: readonly string[], speed: number, kind?: 1 | 3 | 4, life?: number): void;
  emit(x: number, y: number, vx: number, vy: number, life: number, color: string, size: number, kind: 0 | 1 | 2 | 3 | 4): void;
  stop(seconds: number): void;
  shake(amount: number): void;
  /** Heals up to the maximum; false when already full. */
  heal(hearts: number): boolean;
  /** Grants a ward heart up to the cap; false when one is held already. */
  ward(): boolean;
  /** Takes seconds off the skill slots' cooldowns. */
  cutCooldowns(seconds: number): void;
  /** True while the wanderer is hurt-able at all (not dying, not in a cutscene). */
  playerActive(): boolean;
}

interface Burn {
  t: number;
  /** Ticks done. */
  n: number;
  ticks: number;
}

interface Mote {
  x: number;
  y: number;
  t: number;
}

interface Trail {
  /** The dash or Phantom Step that lays it. */
  src: object;
  tiles: Array<{ x: number; y: number; t: number }>;
  hit: Set<Foe>;
}

export class TreeEffects {
  readonly body: Body;
  readonly pc: PlayerController;
  readonly host: TreeFxHost;
  /** Seconds of play, the clock every window here is read against. */
  time = 0;
  private exposedUntil = new WeakMap<Foe, number>();
  burns = new Map<Foe, Burn>();
  private galeHit = new WeakMap<Foe, number>();
  private anvilled = new Set<Foe>();
  private killed = new WeakSet<Foe>();
  motes: Mote[] = [];
  trails: Trail[] = [];
  /** Duelist's Oath: Edge (0..max), when the last blade hit landed, and the swing it was counted for. */
  edge = 0;
  private lastBladeT = -Infinity;
  private edgeSwing: PlayerAttack | null = null;
  private riposteT = -Infinity;
  private pulse: { x: number; y: number; t: number } | null = null;
  private feastT = -Infinity;
  private hearthT = -Infinity;
  /** Last Stand's one charge: back at a shrine rest or a level-up, never on entering an area. */
  lastStandReady = true;

  constructor(body: Body, pc: PlayerController, host: TreeFxHost) {
    this.body = body;
    this.pc = pc;
    this.host = host;
  }

  private has(m: Mods, rule: Parameters<Mods['rules']['has']>[0]): boolean {
    return m.rules.has(rule);
  }

  /** Forgets everything transient (area entry, death). Last Stand's charge stays. */
  clear(): void {
    this.exposedUntil = new WeakMap();
    this.burns.clear();
    this.anvilled.clear();
    this.motes = [];
    this.trails = [];
    this.edge = 0;
    this.lastBladeT = -Infinity;
    this.edgeSwing = null;
    this.pulse = null;
  }

  /** Exposed (spec §3): stunned (non-bosses), just thrown, or caught in a Close Call window. */
  isExposed(f: Foe): boolean {
    if (f.dead) return false;
    if (f.stunT > 0 && !f.isBoss) return true;
    return (this.exposedUntil.get(f) ?? -Infinity) > this.time;
  }

  expose(f: Foe, seconds: number): void {
    this.exposedUntil.set(f, Math.max(this.exposedUntil.get(f) ?? -Infinity, this.time + seconds));
  }

  /** A non-boss launched or thrown back by the wanderer: Exposed for a moment. */
  thrown(f: Foe): void {
    if (!f.isBoss && !f.dead) this.expose(f, TREE_FX.exposed.thrown);
  }

  /** Sets a foe burning; reapplied, it starts over (never stacks). Bosses burn too. */
  ignite(f: Foe): void {
    if (f.dead) return;
    const m = this.host.mods();
    this.burns.set(f, { t: 0, n: 0, ticks: this.has(m, 'wildfire') ? TREE_FX.burn.wildfireTicks : TREE_FX.burn.ticks });
  }

  /** An Ember hit landed (bolt, splash, second bolt; the pillar in T-077): Scorch sets it burning. */
  emberHit(f: Foe): void {
    if (this.has(this.host.mods(), 'scorch')) this.ignite(f);
  }

  /**
   * Checks whether an Ember source just killed `f` (an "Ember kill"), once per foe: Cinder Feast leaves a mote,
   * Wildfire spreads Burn, Hearth Ward grants a ward heart.
   */
  emberKill(f: Foe, foes: readonly Foe[]): void {
    if (!f.dead || f.kind === 'dummy' || this.killed.has(f)) return;
    this.killed.add(f);
    const m = this.host.mods();
    const hb = { x: f.x, y: f.y - 8 };
    if (this.has(m, 'cinder-feast')) this.motes.push({ x: hb.x, y: f.y - 2, t: 0 });
    if (this.has(m, 'wildfire'))
      for (const o of foes) if (o !== f && !o.dead && Math.hypot(o.x - f.x, o.y - f.y) <= TREE_FX.wildfire.radius) this.ignite(o);
    if (this.has(m, 'hearth-ward') && this.time - this.hearthT >= TREE_FX.hearthWard.every && this.host.ward()) {
      this.hearthT = this.time;
      this.host.sfx('guard');
      this.host.burst(this.body.x + this.body.w / 2, this.body.y + 8, 6, WARD, 70, 3, 0.4);
    }
  }

  // ── The blade (PlayerCombat's hooks) ─────────────────────────────────

  /** Edge as this swing would leave it: up one if the last blade hit was recent enough, else from nothing. */
  private edgeFor(a: PlayerAttack): number {
    if (this.edgeSwing === a) return this.edge;
    return this.time - this.lastBladeT <= TREE_FX.edge.window ? Math.min(TREE_FX.edge.max, this.edge + 1) : 0;
  }

  /** The blade's damage on `f` for swing `a`, before the cap: the chain swing's, plus every bonus that applies. */
  bladeDamage(f: Foe, a: PlayerAttack): number {
    const m = this.host.mods();
    let dmg = swingDamage(m, a.n ?? 1);
    if (this.has(m, 'opening-strike') && this.isExposed(f)) dmg += TREE_FX.openingStrike.bonus;
    if (this.has(m, 'edge') && this.edgeFor(a) >= TREE_FX.edge.max) dmg += TREE_FX.edge.bonus;
    if (this.has(m, 'drawing-cut') && a.drawn) dmg += TREE_FX.drawingCut.bonus;
    return dmg;
  }

  /** The extra freeze an Opening Strike earns (s). */
  extraStop(f: Foe): number {
    return this.has(this.host.mods(), 'opening-strike') && this.isExposed(f) ? TREE_FX.openingStrike.hitstop : 0;
  }

  /** A blade hit landed: the gold flash, Edge, Anvil Strike and the Third Cut's throw. */
  bladeLanded(f: Foe, a: PlayerAttack, opening: boolean): void {
    const m = this.host.mods();
    if (opening) this.host.burst(f.x, f.y - 14, 8, GOLD, 120, 3, 0.35);
    if (this.has(m, 'edge')) {
      this.edge = this.edgeFor(a);
      this.edgeSwing = a;
      this.lastBladeT = this.time;
    }
    if (this.has(m, 'anvil-strike') && f.stunT > 0 && !f.dead && !this.anvilled.has(f)) {
      this.anvilled.add(f);
      f.stunT += TREE_FX.anvilStrike.stunAdd;
      this.host.cutCooldowns(TREE_FX.anvilStrike.cooldownCut);
      this.host.sfx('thud');
    }
    if (a.n === 3 && !f.dead && !f.isBoss && f.stagger(a.dir, TREE_FX.thirdCut.throwVx)) this.thrown(f);
  }

  /** A blow got through: Edge is lost. */
  hurt(): void {
    this.edge = 0;
    this.lastBladeT = -Infinity;
  }

  /**
   * Close Call (spec §3): a blow touched the wanderer in a dash's shield or a Phantom Step. Once per dash: both slots'
   * cooldowns drop, every foe on screen (bosses too) is Exposed, and a teal flash plays.
   */
  dodged(foes: readonly Foe[], viewL: number, viewR: number): void {
    const m = this.host.mods();
    if (!this.has(m, 'close-call') || this.pc.dodgeUsed) return;
    this.pc.dodgeUsed = true;
    const cc = TREE_FX.closeCall;
    this.host.cutCooldowns(cc.cooldownCut);
    for (const f of foes) if (!f.dead && f.x >= viewL && f.x <= viewR) this.expose(f, cc.exposed);
    const p = this.body;
    this.pc.ghosts.push({ key: `hero.${this.pc.anim.name}.${this.pc.anim.frame}`, x: p.x + p.w / 2, y: p.y + p.h + 1, flip: this.pc.facing < 0, life: cc.flash, tint: PHANTOM_TINT });
    this.host.burst(p.x + p.w / 2, p.y + 10, 8, TEAL, 110, 3, 0.4);
    this.host.sfx('gust');
  }

  /** Ward Riposte: a guard or a ward heart took a blow. A pulse around the wanderer, at most once a second. */
  shielded(foes: readonly Foe[], world: World): void {
    const m = this.host.mods();
    const wr = TREE_FX.wardRiposte;
    if (!this.has(m, 'ward-riposte') || this.time - this.riposteT < wr.every) return;
    this.riposteT = this.time;
    const box = this.riposteBox();
    this.pulse = { x: box.x + box.w / 2, y: box.y + box.h, t: 0 };
    for (const f of foes) {
      const hb = f.hurtbox();
      if (!hb || f.dead || !overlap(box, hb)) continue;
      const dir = Math.sign(f.x - (box.x + box.w / 2)) || this.pc.facing;
      if (strike(f, wr.damage, dir, world) && !f.dead && !f.isBoss) f.stunT = Math.max(f.stunT, wr.stun);
    }
    this.host.sfx('clang');
    this.host.burst(box.x + box.w / 2, box.y + box.h / 2, 10, WARD, 140, 3, 0.35);
  }

  /** The pulse's box: 72 × 16, centred on the wanderer's feet. */
  riposteBox(): Box {
    const p = this.body;
    const wr = TREE_FX.wardRiposte;
    return { x: p.x + p.w / 2 - wr.w / 2, y: p.y + p.h - wr.h, w: wr.w, h: wr.h };
  }

  /**
   * Last Stand: a blow that would take the last heart. Returns true (and spends the charge) if it saves you; PlayerCombat
   * then leaves one heart and adds `TREE_FX.lastStand.invulnerable` to the blow's untouchable time.
   */
  lastStand(foes: readonly Foe[]): boolean {
    const m = this.host.mods();
    if (!this.has(m, 'last-stand') || !this.lastStandReady) return false;
    this.lastStandReady = false;
    const ls = TREE_FX.lastStand;
    const p = this.body;
    const cx = p.x + p.w / 2;
    for (const f of foes) if (!f.dead && !f.isBoss && Math.abs(f.x - cx) <= ls.radius && Math.abs(f.y - (p.y + p.h)) <= ls.radius) f.stunT = Math.max(f.stunT, ls.stun);
    this.host.sfx('bell');
    this.host.burst(cx, p.y + 10, 12, WARD, 150, 3, 0.5);
    this.host.shake(0.4);
    return true;
  }

  /** A shrine rest or a level-up: Last Stand is ready again. */
  recharge(): void {
    this.lastStandReady = true;
  }

  // ── Each step ────────────────────────────────────────────────────────

  /** Burn ticks, the dash's blade (Gale Dancer), burning ground (Cinder Wake), motes (Cinder Feast) and Edge running out. */
  update(sdt: number, foes: readonly Foe[], world: World, viewL: number, viewR: number, hurtBox: Box): void {
    this.time += sdt;
    const m = this.host.mods();
    // Burn: 1 a tick through hit() (a ward, an aegis or a roar swallows it), one ember each on screen.
    if (this.burns.size) {
      const b = TREE_FX.burn;
      for (const [f, s] of this.burns) {
        if (f.dead || f.gone) {
          this.burns.delete(f);
          continue;
        }
        s.t += sdt;
        if (s.t >= (s.n + 1) * b.interval) {
          s.n++;
          f.hit(capped(f, b.damage), 0, world);
          if (f.x >= viewL && f.x <= viewR) this.host.emit(f.x + (Math.random() - 0.5) * 6, f.y - 18, 0, -24, 0.7, FLAME[1], 1, 0);
          if (f.dead) this.emberKill(f, foes);
        }
        if (s.n >= s.ticks || f.dead) this.burns.delete(f);
      }
    }
    if (this.edge > 0 && this.time - this.lastBladeT > TREE_FX.edge.window) this.edge = 0;
    if (this.anvilled.size) for (const f of this.anvilled) if (f.stunT <= 0 || f.dead) this.anvilled.delete(f);
    if (this.pulse) {
      this.pulse.t += sdt;
      if (this.pulse.t >= TREE_FX.wardRiposte.show) this.pulse = null;
    }
    const p = this.body;
    const pc = this.pc;
    const moving = pc.dash ?? (pc.phantomMoving ? pc.skill : null);
    // Gale Dancer: the dash itself cuts, once a second per foe.
    if (moving && pc.dash && this.has(m, 'gale-dancer')) {
      const g = TREE_FX.galeDancer;
      for (const f of foes) {
        if (f.dead || f.x < viewL || f.x > viewR) continue;
        const hb = f.hurtbox();
        if (!hb || !overlap(hurtBox, hb) || this.time - (this.galeHit.get(f) ?? -Infinity) < g.every) continue;
        this.galeHit.set(f, this.time);
        if (strike(f, g.damage, pc.dash.dir, world)) this.host.burst(f.x, f.y - 12, 5, TEAL, 90, 3, 0.3);
      }
    }
    // Cinder Wake: a dash or a Phantom Step lays burning ground, a tile every 16 px, at most 8.
    if (this.has(m, 'cinder-wake') || this.trails.length) {
      const cw = TREE_FX.cinderWake;
      if (moving && this.has(m, 'cinder-wake')) {
        let tr = this.trails.find((t) => t.src === moving);
        if (!tr) this.trails.push((tr = { src: moving, tiles: [], hit: new Set() }));
        const x = p.x + p.w / 2;
        const last = tr.tiles[tr.tiles.length - 1];
        if (tr.tiles.length < cw.max && (!last || Math.abs(x - last.x) >= cw.spacing)) tr.tiles.push({ x, y: p.y + p.h, t: 0 });
      }
      for (const tr of this.trails) {
        for (const tile of tr.tiles) tile.t += sdt;
        tr.tiles = tr.tiles.filter((tile) => tile.t < cw.life);
        for (const tile of tr.tiles) {
          const box = { x: tile.x - cw.spacing / 2, y: tile.y - cw.h, w: cw.spacing, h: cw.h };
          for (const f of foes) {
            if (f.dead || tr.hit.has(f)) continue;
            const hb = f.hurtbox();
            if (hb && overlap(box, hb)) {
              tr.hit.add(f);
              this.ignite(f);
            }
          }
        }
      }
      this.trails = this.trails.filter((tr) => tr.tiles.length > 0 || tr.src === moving);
    }
    // Cinder Feast: a mote heals a heart when touched, at most once every 20 s; it fades otherwise.
    if (this.motes.length) {
      const cf = TREE_FX.cinderFeast;
      for (const mo of this.motes) {
        mo.t += sdt;
        const near = Math.abs(mo.x - (hurtBox.x + hurtBox.w / 2)) <= cf.reach && mo.y >= hurtBox.y - cf.reach && mo.y <= hurtBox.y + hurtBox.h + cf.reach;
        if (near && this.host.playerActive() && this.time - this.feastT >= cf.every && this.host.heal(cf.heal)) {
          this.feastT = this.time;
          mo.t = cf.life;
          this.host.sfx('heal');
          this.host.burst(mo.x, mo.y - 4, 6, FLAME, 60, 3, 0.5);
        }
      }
      this.motes = this.motes.filter((mo) => mo.t < cf.life);
    }
  }

  // ── Drawing ──────────────────────────────────────────────────────────

  /** Burn flames and Exposed glints over foes, the burning ground, motes, the riposte pulse and Edge's pips. */
  draw(r: Renderer, camX: number, camY: number, px: number, py: number, foes: readonly Foe[], time: number): void {
    const m = this.host.mods();
    if (!m.rules.size) return;
    for (const tr of this.trails)
      for (const tile of tr.tiles) r.draw(`fx.kindle.${Math.floor((time + tile.x) * 12) % 2}`, tile.x - 3 - camX, tile.y - 8 - camY, false, Math.min(1, (TREE_FX.cinderWake.life - tile.t) * 4));
    for (const mo of this.motes) r.draw(`fx.kindle.${Math.floor(time * 10) % 2}`, mo.x - 3 - camX, mo.y - 8 - camY, false, Math.min(1, (TREE_FX.cinderFeast.life - mo.t) * 2));
    const glints = this.has(m, 'opening-strike') || this.has(m, 'anvil-strike');
    for (const f of foes) {
      if (f.dead || f.x < camX - 40 || f.x > camX + r.w + 40) continue;
      const hb = f.hurtbox();
      if (!hb) continue;
      let top = hb.y - 10 - (f.stunT > 0 ? 9 : 0);
      if (this.burns.has(f)) {
        r.draw(`fx.burn.${Math.floor(time * TREE_FX.burn.frameRate) % 2}`, f.x - 3 - camX, top - 1 - camY);
        top -= 10;
      }
      if (glints && this.isExposed(f)) r.draw(`fx.glint.${Math.floor(time * 6) % 2}`, f.x - 3 - camX, top - camY);
    }
    if (this.pulse) {
      // The pulse uses the guard's flare frame on both sides until fx.knell is painted (T-077).
      const k = 1 - this.pulse.t / TREE_FX.wardRiposte.show;
      const y = this.pulse.y - 26 - camY;
      r.draw('fx.ward.2', this.pulse.x + 6 - camX, y, false, k);
      r.draw('fx.ward.2', this.pulse.x - 16 - camX, y, true, k);
    }
    if (this.edge > 0) {
      const p = this.body;
      const x = Math.round(px + p.w / 2 - camX) - 5;
      const y = Math.round(py - camY) - 8;
      r.ctx.fillStyle = EDGE_PIP;
      for (let i = 0; i < this.edge; i++) r.ctx.fillRect(x + i * 4, y, 2, 2);
    }
  }
}
