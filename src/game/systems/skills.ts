/**
 * Class skills (T-048, D-039): what each skill hits and how it looks. `PlayerController` runs the timing and the
 * movement (the skill in flight, its cooldown and its buffer); this resolves the Rising Arc's sweep, the ember bolts,
 * the phantom's cut, the Shield Bash and its guard, and draws their effects and lights.
 *
 * Node-safe: no browser globals at import time, and side effects go through SkillHost. Gameplay randomness is not
 * used; the sparks go through the host's bursts, like every other hit (D-014).
 */
import type { Renderer } from '../engine/core.ts';
import type { Body } from '../engine/physics.ts';
import { overlap, type Box, type World } from '../combat/types.ts';
import type { Foe } from '../combat/foes.ts';
import { EMBER_BOLT, PHANTOM_STEP, RISING_ARC, SHIELD_BASH } from '../data/skills.ts';
import { PHANTOM_TINT, type PlayerAttack, type PlayerController } from './player.ts';
import type { Sfx } from '../../scripts/sound.ts';

const STEEL = ['#f6f1e6', '#dcdbe2', '#e3c891'] as const;
const WIND = ['#e6fbf5', '#8fd6c8', '#4f9e94'] as const;
const FLAME = ['#fff6dc', '#f6b462', '#E88B42', '#cf6a2c'] as const;
const WARD = ['#e8f3ff', '#9cc4ec', '#5b8fc9'] as const;

/** Side effects provided by Game (stubbed in Node tests). */
export interface SkillHost {
  sfx(name: Sfx): void;
  burst(x: number, y: number, n: number, colors: readonly string[], speed: number, kind?: 1 | 3 | 4, life?: number): void;
  stop(seconds: number): void;
  shake(amount: number): void;
  solidAt(x: number, y: number): boolean;
  /** Strikes urns, the hollow wall and barricades (the Rising Arc, the bolt, the phantom's cut and the bash all do). */
  strikeBreakables(box: Box, a: PlayerAttack): void;
}

/** A light for the crypt's darkness. */
export interface SkillLights {
  light(x: number, y: number, r: number, s: number): void;
}

export interface EmberBolt extends PlayerAttack {
  x: number;
  y: number;
  done: boolean;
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
}

export class ClassSkills {
  readonly body: Body;
  readonly pc: PlayerController;
  readonly host: SkillHost;
  bolts: EmberBolt[] = [];
  bursts: BoltBurst[] = [];
  echoes: PhantomEcho[] = [];
  /** A blow the guard turned aside shows a flare this long (s). */
  private flare = 0;

  constructor(body: Body, pc: PlayerController, host: SkillHost) {
    this.body = body;
    this.pc = pc;
    this.host = host;
  }

  /** The Rising Arc's reach: in front and up over the head, exactly the drawn crescent. */
  arcBox(dir: number): Box {
    const p = this.body;
    const cx = p.x + p.w / 2;
    const b = RISING_ARC.box;
    return { x: dir > 0 ? cx - b.back : cx - b.forward, y: p.y - b.above, w: b.back + b.forward, h: b.height };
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
    this.bolts = [];
    this.bursts = [];
    this.echoes = [];
    this.flare = 0;
  }

  /**
   * The Shield Bash's guard: while it is up, a blow from the front is turned aside. Returns whether it was, and plays
   * the clang. Called by PlayerCombat before any damage.
   */
  guard(fromX: number): boolean {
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
    const p = this.body;
    if (s.id === 'rising-arc') {
      if (s.t < RISING_ARC.windup || s.t >= RISING_ARC.activeEnd) return;
      const box = this.arcBox(s.dir);
      for (const f of foes) {
        if (s.hit.has(f) || f.x < viewL || f.x > viewR) continue;
        const hb = f.hurtbox();
        if (!hb || !overlap(box, hb)) continue;
        if (!f.hit(RISING_ARC.damage, s.dir, world)) continue;
        s.hit.add(f);
        if (!f.dead && !f.isBoss) f.stagger(s.dir, RISING_ARC.staggerVx);
        this.impact(hb.x + hb.w / 2, Math.max(hb.y + 4, box.y + 10), RISING_ARC.hitstop, STEEL);
        if (f.kind !== 'dummy') s.struck = true;
      }
      this.host.strikeBreakables(box, s);
    } else if (s.id === 'ember-bolt') {
      if (s.fired || s.t < EMBER_BOLT.windup) return;
      s.fired = true;
      const cx = p.x + p.w / 2;
      this.bolts.push({
        x: cx + s.dir * EMBER_BOLT.hand.forward,
        y: p.y + EMBER_BOLT.hand.down,
        dir: s.dir,
        t: 0,
        hit: new Set(),
        struck: false,
        done: false,
      });
      this.host.sfx('kindle');
    } else if (s.id === 'phantom-step') {
      if (s.fired || s.t < PHANTOM_STEP.duration) return;
      s.fired = true;
      this.echoes.push({ x0: s.x0, x1: p.x + p.w / 2, y: s.y0, dir: s.dir, t: 0, cut: { t: 0, dir: s.dir, hit: new Set(), struck: false } });
    } else if (s.id === 'shield-bash') {
      if (!this.pc.bashCharging) return;
      const box = this.bashBox(s.dir);
      this.host.strikeBreakables(box, s);
      for (const f of foes) {
        if (f.x < viewL || f.x > viewR) continue;
        const hb = f.hurtbox();
        if (!hb || !overlap(box, hb)) continue;
        // The bash stops on the first foe it meets, landed or turned aside.
        const landed = f.hit(SHIELD_BASH.damage, s.dir, world);
        if (landed && !f.dead && !f.isBoss) f.stunT = SHIELD_BASH.stun;
        s.fired = true;
        s.struck = landed && f.kind !== 'dummy';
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
    for (const b of this.bolts) {
      b.t += sdt;
      b.x += b.dir * EMBER_BOLT.speed * sdt;
      const box = this.boltBox(b);
      let end = false;
      for (const f of foes) {
        if (f.x < viewL || f.x > viewR) continue;
        const hb = f.hurtbox();
        if (!hb || !overlap(box, hb)) continue;
        // A bolt bursts on the first foe it meets, even one whose guard turns it aside.
        if (f.hit(EMBER_BOLT.damage, b.dir, world)) {
          b.struck = f.kind !== 'dummy';
          this.host.stop(EMBER_BOLT.hitstop);
          this.host.shake(0.22);
        }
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
    }
    const gone = PHANTOM_STEP.strikeDelay + PHANTOM_STEP.fade;
    if (this.echoes.some((e) => e.t >= gone)) this.echoes = this.echoes.filter((e) => e.t < gone);
    this.flare = Math.max(0, this.flare - sdt);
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
      if (!f.hit(PHANTOM_STEP.damage, e.dir, world)) continue;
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
    for (const b of this.bolts) r.draw(`fx.bolt.${Math.floor(b.t * 16) % 2}`, b.x - 8 - camX, b.y - 4 - camY, b.dir < 0);
    for (const z of this.bursts) r.draw(`fx.burst.${Math.min(3, Math.floor((z.t / EMBER_BOLT.burst) * 4))}`, z.x - 12 - camX, z.y - 12 - camY);
    for (const f of foes) {
      if (f.stunT <= 0 || f.dead || f.x < camX - 40 || f.x > camX + r.w + 40) continue;
      const hb = f.hurtbox();
      if (hb) r.draw(`fx.stun.${Math.floor(time * 8) % 2}`, f.x - 9 - camX, hb.y - 10 - camY);
    }
  }

  /** Glows for the bolt, its burst and the arc (additive, every area). */
  glows(r: Renderer, camX: number, camY: number): void {
    for (const b of this.bolts) r.glow('glow.ember', b.x - camX, b.y - camY, 0.9);
    for (const z of this.bursts) r.glow('glow.torch', z.x - camX, z.y - camY, 0.9 * (1 - z.t / EMBER_BOLT.burst));
  }

  /** Lights the crypt's darkness around the effects. */
  addLights(L: SkillLights, camX: number, camY: number): void {
    const p = this.body;
    const s = this.pc.skill;
    if (s?.id === 'rising-arc' && s.t >= RISING_ARC.windup && s.t < RISING_ARC.activeEnd)
      L.light(p.x + p.w / 2 + s.dir * 12 - camX, p.y - 4 - camY, 56, 0.7);
    if (s?.id === 'ember-bolt' && !s.fired) L.light(p.x + p.w / 2 + s.dir * 9 - camX, p.y + 9 - camY, 22, 0.6);
    for (const b of this.bolts) L.light(b.x - camX, b.y - camY, 34, 0.9);
    for (const z of this.bursts) L.light(z.x - camX, z.y - camY, 60 * (1 - z.t / EMBER_BOLT.burst) + 10, 1);
  }
}
