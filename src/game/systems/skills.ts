/**
 * Class skills (T-048, D-039): what each skill hits and how it looks. `PlayerController` runs the timing and the
 * movement (the skill in flight, its cooldown and its buffer); this resolves the Rising Arc's sweep, the ember bolts,
 * the phantom's cut, the Shield Bash and its guard, and draws their effects and lights. The skill tree's four new
 * abilities (T-077) are handed to `Abilities` (abilities.ts) from here, so Game and the renderer reach both alike.
 *
 * Node-safe: no browser globals at import time, and side effects go through SkillHost. Gameplay randomness is not
 * used; the sparks go through the host's bursts, like every other hit (D-014).
 */
import { Rite } from './rites.ts';
import type { Renderer } from '../engine/core.ts';
import type { Body } from '../engine/physics.ts';
import { overlap, type Box, type World } from '../combat/types.ts';
import type { Foe } from '../combat/foes.ts';
import { EMBER_BOLT, PHANTOM_STEP, RISING_ARC, SHIELD_BASH } from '../data/skills.ts';
import { TREE_FX } from '../data/tree.ts';
import { PHANTOM_TINT, type PlayerAttack, type PlayerController } from './player.ts';
import { computeMods, NO_LEAN, skillHit, strike, type Mods } from './mods.ts';
import type { TreeEffects } from './keywords.ts';
import { Abilities } from './abilities.ts';
import { isAbilityId } from '../data/abilities.ts';
import type { Sfx } from '../../scripts/sound.ts';

/** What a host with no modifier aggregate gets: the skills as they were before the tree. */
const NO_MODS = computeMods({ relics: [], lean: NO_LEAN, ranks: {}, windBlessing: false });

const STEEL = ['#f6f1e6', '#dcdbe2', '#e3c891'] as const;
const WIND = ['#e6fbf5', '#8fd6c8', '#4f9e94'] as const;
const FLAME = ['#fff6dc', '#f6b462', '#E88B42', '#cf6a2c'] as const;
const WARD = ['#e8f3ff', '#9cc4ec', '#5b8fc9'] as const;

/** Side effects provided by Game (stubbed in Node tests). */
export interface SkillHost {
  sfx(name: Sfx): void;
  /** A burst of particles; kind 0 embers rise (Kindling Pillar, T-077), 1 dust, 3 sparks, 4 debris. */
  burst(x: number, y: number, n: number, colors: readonly string[], speed: number, kind?: 0 | 1 | 3 | 4, life?: number): void;
  stop(seconds: number): void;
  shake(amount: number): void;
  solidAt(x: number, y: number): boolean;
  /** Something to stand on (solid or a one-way ledge) at this pixel: Kindling Pillar's floor (T-077). Left out, `solidAt`. */
  groundAt?(x: number, y: number): boolean;
  /** Grants a ward heart up to the cap; false when one is held (Warding Bell's ring, T-077). Left out, none. */
  ward?(): boolean;
  /** Strikes urns, the hollow wall and barricades (the Rising Arc, the bolt, the phantom's cut and the bash all do). */
  strikeBreakables(box: Box, a: PlayerAttack): void;
  /** The modifier aggregate (T-076): damage, stun, Long Shadow, Twin Bolt, Iron Bash. Left out, the skills as before. */
  mods?(): Mods;
}

/** A light for the crypt's darkness. */
export interface SkillLights {
  light(x: number, y: number, r: number, s: number): void;
}

export interface EmberBolt extends PlayerAttack {
  x: number;
  y: number;
  done: boolean;
  /** Twin Bolt II's second bolt (T-076): flat damage, no splash; it waits while `t` is below 0. */
  second?: boolean;
}

export interface BoltBurst {
  x: number;
  y: number;
  t: number;
}

export interface PhantomEcho {
  /** Where the step began and ended (centre x), and the body's top. */
  x0: number;
  x1: number;
  y: number;
  dir: number;
  t: number;
  /** Shaped like a swing, so breakables take the cut as one. */
  cut: PlayerAttack;
  /** Long Shadow II (T-076): the phantom cuts the path a second time. */
  twice?: boolean;
}

export class ClassSkills {
  readonly body: Body;
  readonly pc: PlayerController;
  readonly host: SkillHost;
  rites: Rite[] = [];
  bolts: EmberBolt[] = [];
  bursts: BoltBurst[] = [];
  echoes: PhantomEcho[] = [];
  /** A blow the guard turned aside shows a flare this long (s). */
  private flare = 0;
  /** The skill tree's keywords (T-076): Burn, Exposed and the Ember kill. Left out, no node does anything here. */
  tree?: TreeEffects;
  /** The four new abilities (T-077): Iron Gyre, Lingering Shade, Kindling Pillar and Warding Bell. */
  readonly abilities: Abilities;

  constructor(body: Body, pc: PlayerController, host: SkillHost) {
    this.body = body;
    this.pc = pc;
    this.host = host;
    this.abilities = new Abilities(body, pc, host, () => this.tree);
  }

  /** The Rising Arc's reach: in front and up over the head, exactly the drawn crescent. */
  arcBox(dir: number): Box {
    return this.pc.arcBox(dir);
  }

  private get mods(): Mods {
    return this.host.mods?.() ?? NO_MODS;
  }

  /** The Shield Bash's reach: a strip in front of the body. */
  bashBox(dir: number): Box {
    const p = this.body;
    return { x: dir > 0 ? p.x + p.w : p.x - SHIELD_BASH.reach, y: p.y + 2, w: SHIELD_BASH.reach, h: p.h - 2 };
  }

  /** The phantom's cut: the whole path, from a little above the body to its feet. */
  echoBox(e: PhantomEcho): Box {
    const p = this.body;
    const l = Math.min(e.x0, e.x1) - p.w / 2;
    const r = Math.max(e.x0, e.x1) + p.w / 2;
    return { x: l, y: e.y - PHANTOM_STEP.above, w: r - l, h: p.h + PHANTOM_STEP.above };
  }

  /** A bolt's hit box. */
  boltBox(b: EmberBolt): Box {
    const { w, h } = EMBER_BOLT.box;
    return { x: b.x - w / 2, y: b.y - h / 2, w, h };
  }

  /** Forgets bolts, bursts and echoes (area entry, death). */
  clear(): void {
    this.rites.length = 0;
    this.bolts = [];
    this.bursts = [];
    this.echoes = [];
    this.flare = 0;
    this.abilities.clear();
  }

  /**
   * The Shield Bash's guard: while it is up, a blow from the front is turned aside. Returns whether it was, and plays
   * the clang. Warding Bell's hold (T-077) turns aside blows from any side, and a blow of `dmg` 2 or more cracks it:
   * then the damage that still lands is returned. Called by PlayerCombat before any damage.
   */
  guard(fromX: number, dmg = 1): boolean | number {
    const bell = this.abilities.guard(dmg);
    if (bell !== null) return bell;
    const s = this.pc.skill;
    if (!s || s.id !== 'shield-bash' || s.t >= SHIELD_BASH.chargeEnd) return false;
    const p = this.body;
    const cx = p.x + p.w / 2;
    if (Math.sign(fromX - cx) !== s.dir) return false;
    this.flare = 0.16;
    this.host.sfx('clang');
    this.host.stop(0.05);
    this.host.shake(0.18);
    this.host.burst(cx + s.dir * 9, p.y + 10, 6, WARD, 90, 3, 0.35);
    return true;
  }

  /** Resolves this frame of the skill in flight against foes in view (after PlayerController.advanceSkill). */
  resolve(foes: readonly Foe[], world: World, viewL: number, viewR: number): void {
    const s = this.pc.skill;
    if (!s) return;
    if (s.power) {
      if (this.mods.set?.power === s.power) this.rites.push(new Rite(s.power,s,s.y0+this.body.h,this.host));
      delete s.power;
    }
    if (isAbilityId(s.id)) return this.abilities.resolve(s, foes, world, viewL, viewR);
    const p = this.body;
    const m = this.mods;
    if (s.id === 'rising-arc') {
      if (s.t < RISING_ARC.windup || s.t >= RISING_ARC.activeEnd) return;
      const box = this.arcBox(s.dir);
      for (const f of foes) {
        if (s.hit.has(f) || f.x < viewL || f.x > viewR) continue;
        const hb = f.hurtbox();
        if (!hb || !overlap(box, hb)) continue;
        if (!strike(f, skillHit(m, 'rising-arc'), s.dir, world)) continue;
        s.hit.add(f);
        // Thrown back (or launched, with High Crescent II): Exposed for a moment (T-076).
        if (!f.dead && !f.isBoss) {
          const thrown = m.rules.has('arc-launch') ? f.launch(s.dir, RISING_ARC.staggerVx, TREE_FX.arcLaunch.vy) : f.stagger(s.dir, RISING_ARC.staggerVx);
          if (thrown) this.tree?.thrown(f);
        }
        this.impact(hb.x + hb.w / 2, Math.max(hb.y + 4, box.y + 10), RISING_ARC.hitstop, STEEL);
        if (f.kind !== 'dummy') s.struck = true;
      }
      this.host.strikeBreakables(box, s);
    } else if (s.id === 'ember-bolt') {
      if (s.fired || s.t < EMBER_BOLT.windup) return;
      s.fired = true;
      const cx = p.x + p.w / 2;
      const bolt = (y: number, t: number, second: boolean): EmberBolt => ({ x: cx + s.dir * EMBER_BOLT.hand.forward, y, dir: s.dir, t, hit: new Set(), struck: false, done: false, second });
      this.bolts.push(bolt(p.y + EMBER_BOLT.hand.down, 0, false));
      // Twin Bolt II (T-076): a second, smaller bolt follows a moment later, a little higher.
      if (m.rules.has('twin-bolt')) this.bolts.push(bolt(p.y + EMBER_BOLT.hand.down - TREE_FX.twinBolt.rise, -TREE_FX.twinBolt.delay, true));
      this.host.sfx('kindle');
    } else if (s.id === 'phantom-step') {
      if (s.fired || s.t < (s.travel ?? PHANTOM_STEP.duration)) return;
      s.fired = true;
      this.echoes.push({
        x0: s.x0,
        x1: p.x + p.w / 2,
        y: s.y0,
        dir: s.dir,
        t: 0,
        cut: { t: 0, dir: s.dir, hit: new Set(), struck: false },
        twice: m.rules.has('echo-twice'),
      });
    } else if (s.id === 'shield-bash') {
      if (!this.pc.bashCharging) return;
      const box = this.bashBox(s.dir);
      this.host.strikeBreakables(box, s);
      for (const f of foes) {
        if (f.x < viewL || f.x > viewR || s.hit.has(f)) continue;
        const hb = f.hurtbox();
        if (!hb || !overlap(box, hb)) continue;
        // The bash stops on the first foe it meets, landed or turned aside; Iron Bash II carries through the first.
        const landed = strike(f, skillHit(m, 'shield-bash'), s.dir, world);
        if (landed && !f.dead && !f.isBoss) f.stunT = m.bashStun;
        s.hit.add(f);
        // Counted apart from `hit`, which also holds the urns, the cracked wall and the barricades the charge broke.
        s.foes = (s.foes ?? 0) + 1;
        if (landed && m.rules.has('bash-through') && s.foes === 1) {
          s.struck = s.struck || f.kind !== 'dummy';
          this.impact(s.dir > 0 ? hb.x : hb.x + hb.w, p.y + 10, SHIELD_BASH.hitstop * 0.5, WARD);
          continue;
        }
        s.fired = true;
        s.struck = s.struck || (landed && f.kind !== 'dummy');
        s.t = SHIELD_BASH.chargeEnd;
        p.vx = -s.dir * SHIELD_BASH.recoilVx;
        this.impact(s.dir > 0 ? hb.x : hb.x + hb.w, p.y + 10, SHIELD_BASH.hitstop, WARD);
        this.host.sfx('thud');
        break;
      }
    }
  }

  /** Moves the bolts, lets the phantom cut, and ages the bursts and echoes. */
  update(sdt: number, foes: readonly Foe[], world: World, viewL: number, viewR: number): void {
    const m = this.mods;
    for (let i=this.rites.length-1;i>=0;i--) {
      const rite=this.rites[i];
      if (rite.id !== m.set?.power || !rite.advance(sdt,this.pc,this.host,foes,world,viewL,viewR)) this.rites.splice(i,1);
    }
    for (const b of this.bolts) {
      b.t += sdt;
      // Twin Bolt II's second bolt waits its turn (T-076).
      if (b.t < 0) continue;
      b.x += b.dir * EMBER_BOLT.speed * sdt;
      const box = this.boltBox(b);
      let end = false;
      for (const f of foes) {
        if (f.x < viewL || f.x > viewR) continue;
        const hb = f.hurtbox();
        if (!hb || !overlap(box, hb)) continue;
        // A bolt bursts on the first foe it meets, even one whose guard turns it aside.
        if (strike(f, b.second ? TREE_FX.twinBolt.damage : skillHit(m, 'ember-bolt'), b.dir, world)) {
          b.struck = f.kind !== 'dummy';
          this.host.stop(EMBER_BOLT.hitstop);
          this.host.shake(0.22);
          this.tree?.emberHit(f);
          this.tree?.emberKill(f, foes);
        }
        // Twin Bolt I (T-076): the burst also singes the foes close by, for a flat 1.
        if (!b.second && m.rules.has('twin-splash')) this.splash(b, f, foes, world);
        end = true;
        break;
      }
      if (!end) {
        this.host.strikeBreakables(box, b);
        end = b.hit.size > 0 || this.host.solidAt(b.x + b.dir * (EMBER_BOLT.box.w / 2), b.y);
      }
      if (end) this.burstBolt(b);
      else if (b.t >= EMBER_BOLT.life || b.x < viewL - 40 || b.x > viewR + 40) {
        // Burnt out: a puff of smoke and nothing more.
        b.done = true;
        this.host.burst(b.x, b.y, 4, ['#5e2a17', '#8f8676'], 30, 1, 0.5);
      }
    }
    if (this.bolts.some((b) => b.done)) this.bolts = this.bolts.filter((b) => !b.done);

    for (const z of this.bursts) z.t += sdt;
    if (this.bursts.some((z) => z.t >= EMBER_BOLT.burst)) this.bursts = this.bursts.filter((z) => z.t < EMBER_BOLT.burst);

    for (const e of this.echoes) {
      const before = e.t;
      e.t += sdt;
      if (before < PHANTOM_STEP.strikeDelay && e.t >= PHANTOM_STEP.strikeDelay) this.cut(e, foes, world, viewL, viewR);
      // Long Shadow II (T-076): the phantom cuts the path again, every foe once more.
      const again = PHANTOM_STEP.strikeDelay + TREE_FX.echoTwice.delay;
      if (e.twice && before < again && e.t >= again) {
        e.cut = { t: 0, dir: e.dir, hit: new Set(), struck: false };
        this.cut(e, foes, world, viewL, viewR);
      }
    }
    const gone = PHANTOM_STEP.strikeDelay + PHANTOM_STEP.fade;
    if (this.echoes.some((e) => e.t >= gone)) this.echoes = this.echoes.filter((e) => e.t < gone);
    this.flare = Math.max(0, this.flare - sdt);
    this.abilities.update(sdt, foes, world, viewL, viewR);
  }

  /** Twin Bolt I's splash: a flat 1 to every other foe within reach of the burst (T-076). */
  private splash(b: EmberBolt, hitFoe: Foe, foes: readonly Foe[], world: World): void {
    const tb = TREE_FX.twinBolt;
    for (const f of foes) {
      if (f === hitFoe || f.dead) continue;
      const hb = f.hurtbox();
      if (!hb) continue;
      const dx = Math.max(hb.x - b.x, 0, b.x - (hb.x + hb.w));
      const dy = Math.max(hb.y - b.y, 0, b.y - (hb.y + hb.h));
      if (Math.hypot(dx, dy) > tb.radius) continue;
      if (!strike(f, tb.splash, b.dir, world)) continue;
      this.tree?.emberHit(f);
      this.tree?.emberKill(f, foes);
    }
  }

  private burstBolt(b: EmberBolt): void {
    b.done = true;
    this.bursts.push({ x: b.x, y: b.y, t: 0 });
    this.host.sfx('flare');
    this.host.burst(b.x, b.y, 12, FLAME, 110, 3, 0.45);
  }

  private cut(e: PhantomEcho, foes: readonly Foe[], world: World, viewL: number, viewR: number): void {
    const box = this.echoBox(e);
    let landed = false;
    for (const f of foes) {
      if (f.x < viewL || f.x > viewR) continue;
      const hb = f.hurtbox();
      if (!hb || !overlap(box, hb)) continue;
      if (!strike(f, skillHit(this.mods, 'phantom-step'), e.dir, world)) continue;
      e.cut.hit.add(f);
      landed = true;
      this.host.burst(hb.x + hb.w / 2, hb.y + hb.h / 2, 6, WIND, 100, 3, 0.35);
    }
    this.host.strikeBreakables(box, e.cut);
    this.host.sfx(landed ? 'hit' : 'swing');
    if (landed) {
      this.host.stop(PHANTOM_STEP.hitstop);
      this.host.shake(0.16);
    }
  }

  private impact(x: number, y: number, hitstop: number, colors: readonly string[]): void {
    this.host.stop(hitstop);
    this.host.shake(0.3);
    this.host.sfx('hit');
    this.host.burst(x, y, 12, colors, 150, 3, 0.4);
  }

  /** Draws what stands behind the wanderer (Iron Gyre's far half, T-077): before the wanderer. */
  drawBack(r: Renderer, camX: number, camY: number, px: number, py: number): void {
    this.abilities.drawBack(r, camX, camY, px, py);
  }

  /** Draws the skill's effects: after the wanderer, before the particles. */
  draw(r: Renderer, camX: number, camY: number, px: number, py: number, foes: readonly Foe[], time: number): void {
    const p = this.body;
    const s = this.pc.skill;
    const cx = px + p.w / 2;
    for (const e of this.echoes) {
      const k = Math.max(0, 1 - Math.max(0, e.t - PHANTOM_STEP.strikeDelay) / PHANTOM_STEP.fade);
      r.drawFeet('hero.attack.1', e.x0 - camX, e.y + p.h + 1 - camY, e.dir < 0, 0.6 * k, PHANTOM_TINT);
      if (e.t >= PHANTOM_STEP.strikeDelay) {
        // The cut runs the length of the path in 16 px links.
        const f = e.t < PHANTOM_STEP.strikeDelay + 0.07 ? 0 : e.t < PHANTOM_STEP.strikeDelay + 0.16 ? 1 : 2;
        const l = Math.min(e.x0, e.x1) - 8;
        const n = Math.max(1, Math.ceil((Math.abs(e.x1 - e.x0) + 16) / 16));
        for (let i = 0; i < n; i++) r.draw(`fx.gale.${f}`, l + i * 16 - camX, e.y + 4 - camY, e.dir < 0);
      }
    }
    if (s?.id === 'rising-arc') {
      if (s.t < RISING_ARC.windup) r.draw(`fx.glint.${Math.floor(s.t * 30) % 2}`, cx + s.dir * 6 - 3 - camX, py - 2 - camY);
      else if (s.t < RISING_ARC.activeEnd + 0.08) {
        // The full crescent holds through the freeze of a hit, so the blow reads.
        const early = s.t < RISING_ARC.windup + 0.04 && s.hit.size === 0;
        const f = early ? 0 : s.t < RISING_ARC.activeEnd - 0.02 ? 1 : s.t < RISING_ARC.activeEnd + 0.03 ? 2 : 3;
        const key = `fx.arc.${f}`;
        const b = RISING_ARC.sprite;
        const x = s.dir > 0 ? cx - b.back : cx + b.back - r.size(key)[2];
        r.draw(key, x - camX, py - b.above - camY, s.dir < 0);
      }
    } else if (s?.id === 'ember-bolt' && !s.fired) {
      r.draw(`fx.kindle.${Math.floor(time * 18) % 2}`, cx + s.dir * EMBER_BOLT.hand.forward - 3 - camX, py + EMBER_BOLT.hand.down - 4 - camY);
    } else if (s?.id === 'shield-bash' && s.t < SHIELD_BASH.chargeEnd) {
      const f = this.flare > 0 ? 2 : Math.floor(time * 16) % 2;
      r.draw(`fx.ward.${f}`, s.dir > 0 ? px + p.w + 1 - camX : px - 11 - camX, py - 3 - camY, s.dir < 0);
    }
    for (const b of this.bolts) if (b.t >= 0) r.draw(`fx.bolt.${Math.floor(b.t * 16) % 2}`, b.x - 8 - camX, b.y - 4 - camY, b.dir < 0);
    for (const z of this.bursts) r.draw(`fx.burst.${Math.min(3, Math.floor((z.t / EMBER_BOLT.burst) * 4))}`, z.x - 12 - camX, z.y - 12 - camY);
    for (const f of foes) {
      if (f.stunT <= 0 || f.dead || f.x < camX - 40 || f.x > camX + r.w + 40) continue;
      const hb = f.hurtbox();
      if (hb) r.draw(`fx.stun.${Math.floor(time * 8) % 2}`, f.x - 9 - camX, hb.y - 10 - camY);
    }
    // The new abilities (T-077): the gyre, the shade, the pillars, the bell and its knells.
    this.abilities.draw(r, camX, camY, px, py, time);
    // The skill tree's marks (T-076): Burn, Exposed glints, burning ground, motes, the riposte pulse and Edge.
    this.tree?.draw(r, camX, camY, px, py, foes, time);
  }

  /** Glows for the bolt, its burst and the arc (additive, every area); the pillars' too (T-077). */
  glows(r: Renderer, camX: number, camY: number): void {
    for (const b of this.bolts) if (b.t >= 0) r.glow('glow.ember', b.x - camX, b.y - camY, 0.9);
    for (const z of this.bursts) r.glow('glow.torch', z.x - camX, z.y - camY, 0.9 * (1 - z.t / EMBER_BOLT.burst));
    this.abilities.glows(r, camX, camY);
  }

  /** Lights the crypt's darkness around the effects. */
  addLights(L: SkillLights, camX: number, camY: number): void {
    const p = this.body;
    const s = this.pc.skill;
    if (s?.id === 'rising-arc' && s.t >= RISING_ARC.windup && s.t < RISING_ARC.activeEnd)
      L.light(p.x + p.w / 2 + s.dir * 12 - camX, p.y - 4 - camY, 56, 0.7);
    if (s?.id === 'ember-bolt' && !s.fired) L.light(p.x + p.w / 2 + s.dir * 9 - camX, p.y + 9 - camY, 22, 0.6);
    for (const b of this.bolts) if (b.t >= 0) L.light(b.x - camX, b.y - camY, 34, 0.9);
    for (const z of this.bursts) L.light(z.x - camX, z.y - camY, 60 * (1 - z.t / EMBER_BOLT.burst) + 10, 1);
    this.abilities.addLights(L, camX, camY);
  }
}
