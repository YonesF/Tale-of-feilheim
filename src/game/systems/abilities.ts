/**
 * Tier-four abilities in play (T-077, D-058; spec §4): Iron Gyre's two pulses, Lingering Shade's
 * mirrored swings, Kindling Pillar's eruption and Warding Bell's hold, Tolls and ring, with their effects, glows and
 * lights. `PlayerController` runs their timing, movement, slots and cooldowns; `ClassSkills` hands each in-flight
 * ability here and draws through here, so `Game` and the renderer reach them the way they reach the class skills.
 *
 * Damage reaches a foe only through `strike()` (the boss hit cap of 3, integer damage), so Aurelheim's foes see it
 * only as `hit()`'s `dmg` (rule 6). Bosses take full damage within the cap but are never thrown, launched or stunned.
 * Each act's particles go through the host's `burst()` (halved under reduced motion), at most 8 a burst; shake and
 * freeze go through the host's `feel`. Nothing here runs or draws unless an ability was cast, so a save without
 * them plays exactly as before (measure stays exact). Node-safe: side effects go through SkillHost.
 */
import type { Renderer } from '../engine/core.ts';
import type { Body } from '../engine/physics.ts';
import { overlap, type Box, type World } from '../combat/types.ts';
import type { Foe } from '../combat/foes.ts';
import { CASTS, TRACK, castOffset, castFrame, isCast, type CastId } from '../data/casts.ts';
import { IRON_GYRE, KINDLING_PILLAR, LINGERING_SHADE, WARDING_BELL } from '../data/abilities.ts';
import { RISING_ARC } from '../data/skills.ts';
import { BLADE } from '../data/player.ts';
import { PHANTOM_TINT, PlayerController, type PlayerAttack, type PlayerSkill } from './player.ts';
import { computeMods, NO_LEAN, skillHit, strike, swingDamage, type Mods } from './mods.ts';
import type { TreeEffects } from './keywords.ts';
import type { SkillHost, SkillLights } from './skills.ts';

/** What a host with no modifier aggregate gets: no ranks. */
const NO_MODS = computeMods({ relics: [], lean: NO_LEAN, ranks: {}, windBlessing: false });

const STEEL = ['#f6f1e6', '#dcdbe2', '#e3c891'] as const;
const TEAL = ['#e6fbf5', '#b8ece0', '#8fd6c8'] as const;
const FLAME = ['#fff6dc', '#fde3a0', '#f6b462', '#E88B42'] as const;
const WARD = ['#e8f3ff', '#9cc4ec', '#5b8fc9'] as const;
/** The bell's Toll pips: a gathered Toll, and one still to gather. */
const TOLL_ON = '#e8f3ff';
const TOLL_OFF = '#36598a';

/** A Kindling Pillar: where it stands (its centre and the floor under it), its clock from the cast, and what it struck. */
export interface Pillar {
  x: number;
  y: number;
  t: number;
  dir: number;
  /** The cast that called it: if that ends before the wind-up does (a dash, a blow), the pillar never comes. */
  src: PlayerSkill;
  hit: Set<object>;
  erupted: boolean;
  landed: boolean;
}

/** One of your swings, repeated by the shade a moment later. */
export interface Mirror extends PlayerAttack {
  n: number;
}

/** A Lingering Shade: where it stands (centre x, feet y), its age, the swings it has taken and repeats in flight. */
export interface Shade {
  x: number;
  y: number;
  t: number;
  swings: number;
  /** The last swing of yours it has seen, so each is mirrored once. */
  last: PlayerAttack | null;
  mirrors: Mirror[];
  /** When it began to dissolve (its age), or null while it lives. */
  endT: number | null;
}

/** The bell's ring (or Ward Riposte's pulse, drawn by TreeEffects): a knell rolling out along the ground. */
export interface Knell {
  x: number;
  y: number;
  t: number;
}

export class Abilities {
  readonly body: Body;
  readonly pc: PlayerController;
  readonly host: SkillHost;
  private readonly treeOf: () => TreeEffects | undefined;
  pillars: Pillar[] = [];
  shade: Shade | null = null;
  knells: Knell[] = [];
  /** The bell's toll flash (s left). */
  private flash = 0;

  constructor(body: Body, pc: PlayerController, host: SkillHost, tree: () => TreeEffects | undefined) {
    this.body = body;
    this.pc = pc;
    this.host = host;
    this.treeOf = tree;
  }

  private get mods(): Mods {
    return this.host.mods?.() ?? NO_MODS;
  }

  private get tree(): TreeEffects | undefined {
    return this.treeOf();
  }

  /** Forgets pillars, the shade and knells (area entry, death). */
  clear(): void {
    this.pillars = [];
    this.shade = null;
    this.knells = [];
    this.flash = 0;
  }

  // ── Boxes (R-C3: each the painted frames' opaque bounds; tests/abilities.test.ts) ──

  /** Iron Gyre's ring, centred on the body (mirrored with the facing; the painted ring is symmetric). */
  gyreBox(dir: number): Box {
    const p = this.body;
    const cx = p.x + p.w / 2;
    const b = IRON_GYRE.box;
    return { x: dir > 0 ? cx + b.left : cx - b.left - b.w, y: p.y + p.h / 2 + b.top, w: b.w, h: b.h };
  }

  /** A pillar's column, standing on its floor. */
  pillarBox(pl: Pillar): Box {
    const b = KINDLING_PILLAR.box;
    return { x: pl.x - b.w / 2, y: pl.y - b.h, w: b.w, h: b.h };
  }

  /** The bell's ring: 72 × 16, centred on your feet. */
  ringBox(): Box {
    const p = this.body;
    const r = WARDING_BELL.ring;
    return { x: p.x + p.w / 2 - r.w / 2, y: p.y + p.h - r.h, w: r.w, h: r.h };
  }

  /** A mirrored swing's reach: your own swing's box (the crescent for the Third Cut), moved to the shade. */
  mirrorBox(sh: Shade, m: Mirror): Box {
    const p = this.body;
    const own = m.n === 3 ? this.pc.arcBox(m.dir) : this.pc.bladeBox(m.dir);
    return { x: own.x + sh.x - (p.x + p.w / 2), y: own.y + sh.y - (p.y + p.h), w: own.w, h: own.h };
  }

  /**
   * Where a pillar called now would stand: `reach` ahead of your centre, or against the face of a wall closer than that,
   * on the first floor (solid, or a one-way ledge) from a step above your feet down to `floorDrop` below; with none,
   * at your feet's height.
   */
  pillarSpot(dir: number): { x: number; y: number } {
    const p = this.body;
    const cx = p.x + p.w / 2;
    const kp = KINDLING_PILLAR;
    const feet = p.y + p.h;
    const probeY = p.y + p.h / 2;
    let x = cx + dir * kp.reach;
    for (let d = p.w / 2; d <= kp.reach; d++)
      if (this.host.solidAt(cx + dir * d, probeY)) {
        x = cx + dir * (d - kp.box.w / 2);
        break;
      }
    const ground = (gx: number, gy: number) => (this.host.groundAt ? this.host.groundAt(gx, gy) : this.host.solidAt(gx, gy));
    for (let y = Math.floor(feet - kp.floorRise); y <= feet + kp.floorDrop; y++) if (ground(x, y) && !ground(x, y - 1)) return { x, y };
    return { x, y: feet };
  }

  // ── The bell's guard ──────────────────────────────────────────────────

  /**
   * Warding Bell's hold turns every blow aside, from any side (spec §4D): true when it did (a Toll, the first time in
   * `tollGap`), a number when the blow cracked the bell (the damage that still lands), null when the bell is not held.
   */
  guard(dmg: number): boolean | number | null {
    const s = this.pc.skill;
    if (s?.id !== 'warding-bell' || !this.pc.bellHolding) return null;
    const wb = WARDING_BELL;
    const p = this.body;
    const cx = p.x + p.w / 2;
    if (dmg >= wb.crackAt) {
      // Cracked: the blow lands softened and the bell ends unrung (the hurt clears the skill).
      this.host.sfx('break');
      this.host.shake(0.3);
      this.host.burst(cx, p.y + 4, 6, WARD, 110, 4, 0.5);
      return wb.crackDamage;
    }
    if (s.tollT === undefined || s.t - s.tollT >= wb.tollGap) {
      s.toll = Math.min(wb.tollMax, (s.toll ?? 0) + 1);
      this.flash = wb.flash;
      this.host.sfx('toll');
      this.host.stop(wb.tollHitstop);
      this.host.burst(cx, p.y + 2, 4, WARD, 80, 3, 0.35);
    }
    s.tollT = s.t;
    return true;
  }

  // ── Each step ─────────────────────────────────────────────────────────

  /** Resolves this frame of an ability in flight (after PlayerController.advanceSkill). */
  resolve(s: PlayerSkill, foes: readonly Foe[], world: World, viewL: number, viewR: number): void {
    const p = this.body;
    if (isCast(s.id)) return this.resolveCast(s, s.id, foes, world, viewL, viewR);
    if (s.id === 'iron-gyre') {
      const n = s.pulses ?? 0;
      if (n < IRON_GYRE.pulses.length && s.t >= IRON_GYRE.pulses[n]) {
        s.pulses = n + 1;
        this.pulse(s, n + 1, foes, world, viewL, viewR);
      }
    } else if (s.id === 'lingering-shade') {
      if (s.fired || s.t < LINGERING_SHADE.windup) return;
      s.fired = true;
      // The shade stands where you stood when the cast began.
      this.shade = { x: s.x0, y: s.y0 + p.h, t: 0, swings: 0, last: this.pc.atk, mirrors: [], endT: null };
      this.host.sfx('gust');
      this.host.burst(s.x0, s.y0 + p.h - 12, 6, TEAL, 70, 3, 0.45);
    } else if (s.id === 'kindling-pillar') {
      if (s.fired) return;
      s.fired = true;
      const at = this.pillarSpot(s.dir);
      this.pillars.push({ x: at.x, y: at.y, t: s.t, dir: s.dir, src: s, hit: new Set(), erupted: false, landed: false });
    } else if (s.id === 'warding-bell') {
      if (s.rungAt === undefined && s.t >= WARDING_BELL.windup && (s.ringNow || s.t >= WARDING_BELL.holdEnd)) this.ring(s, foes, world, viewL, viewR);
    }
  }

  // Fix both the art and the hit area to the release lane. A dash cancels both.
  private resolveCast(s: PlayerSkill, id: CastId, foes: readonly Foe[], world: World, viewL: number, viewR: number) {
    const frame = castFrame(s.t);
    const a = CASTS[id];
    const feet = s.y0 + this.body.h;
    if (!s.castBounds) {
      const reach = castOffset(id, id === 'echo-wing' ? CASTS[id].second - 1 : a.last) + a.w / 2;
      const edge = (dir: number) => {
        for (let d = 1; d <= reach; d++)
          if (this.host.solidAt(s.x0 + dir * d, feet - a.h / 2)) return s.x0 + dir * (d - 1);
        return s.x0 + dir * reach;
      };
      s.castBounds = { left: edge(-1), right: edge(1) };
    }
    if (frame < ('first' in a ? a.first : TRACK.release) || frame > a.last) return;
    const pulse = 'second' in a && frame >= a.second ? 2 : 1;
    if (s.pulses !== pulse) {
      s.pulses = pulse;
      s.hit.clear();
      this.host.sfx(id === 'rift-cross' || id === 'crownfall' ? 'swing' :
        id === 'gale-snare' || id === 'echo-wing' ? 'gust' :
        id === 'ash-comet' || id === 'pyre-heart' ? 'kindle' : 'guard');
    }
    const center = s.x0 + s.dir * castOffset(id, frame);
    const width = 'core' in a && pulse === 2 ? a.core : a.w;
    const x = Math.max(s.castBounds.left, center - width / 2);
    const right = Math.min(s.castBounds.right, center + width / 2);
    if (right <= x) return;
    const box = { x, y: feet - a.h, w: right - x, h: a.h };
    let landed = false;
    for (const foe of foes) {
      if (s.hit.has(foe) || foe.dead || foe.x < viewL || foe.x > viewR) continue;
      const target = foe.hurtbox();
      if (!target || !overlap(box, target)) continue;
      s.hit.add(foe);
      const dir = Math.sign(foe.x - s.x0) || s.dir;
      const bonus = 'bonus' in a && foe.hp * 2 <= foe.maxHp ? a.bonus : 0;
      if (!strike(foe, skillHit(this.mods, id) + bonus, dir, world)) continue;
      if (id === 'ash-comet' || id === 'pyre-heart') {
        this.tree?.emberHit(foe);
        this.tree?.emberKill(foe, foes);
      }
      if (!foe.dead && !foe.isBoss) {
        if (id === 'gale-snare' && foe.stagger(-dir, CASTS[id].pull)) this.tree?.thrown(foe);
        if (id === 'star-aegis' && foe.stagger(dir, CASTS[id].push)) this.tree?.thrown(foe);
        if (id === 'frostwake') foe.stunT = Math.max(foe.stunT, CASTS[id].stun);
      }
      landed = true;
      if (foe.kind !== 'dummy') s.struck = true;
    }
    if (landed) {
      this.host.stop(TRACK.hitstop);
      this.host.shake(TRACK.shake);
      this.host.sfx('hit');
    }
    this.host.strikeBreakables(box, s);
  }

  /** One of Iron Gyre's pulses: every foe in the ring once; the second throws non-bosses outward. */
  private pulse(s: PlayerSkill, k: number, foes: readonly Foe[], world: World, viewL: number, viewR: number): void {
    const p = this.body;
    const cx = p.x + p.w / 2;
    const box = this.gyreBox(s.dir);
    const dmg = skillHit(this.mods, 'iron-gyre');
    // The first pulse strikes as the cast itself; the second as a fresh swing, so urns and foes are struck again.
    const atk: PlayerAttack = k === 1 ? s : { t: s.t, dir: s.dir, hit: new Set(), struck: false };
    let landed = false;
    for (const f of foes) {
      if (atk.hit.has(f) || f.x < viewL || f.x > viewR) continue;
      const hb = f.hurtbox();
      if (!hb || !overlap(box, hb)) continue;
      const out = Math.sign(f.x - cx) || s.dir;
      if (!strike(f, dmg, out, world)) continue;
      atk.hit.add(f);
      landed = true;
      if (k === 2 && !f.dead && !f.isBoss && f.stagger(out, IRON_GYRE.throwVx)) this.tree?.thrown(f);
      if (f.kind !== 'dummy') s.struck = true;
    }
    this.host.strikeBreakables(box, atk);
    if (landed) {
      this.host.stop(IRON_GYRE.hitstop);
      this.host.shake(IRON_GYRE.shake);
      this.host.sfx('hit');
      this.host.burst(cx + s.dir * 14, p.y + p.h / 2, IRON_GYRE.sparks / 2, STEEL, 150, 3, 0.35);
    } else this.host.sfx('swing');
  }

  /** Warding Bell's ring: 1 + Toll (+ Kindled Will) to every foe in reach, a stun, and a ward heart for a Toll. */
  private ring(s: PlayerSkill, foes: readonly Foe[], world: World, viewL: number, viewR: number): void {
    const wb = WARDING_BELL;
    const p = this.body;
    const cx = p.x + p.w / 2;
    s.rungAt = s.t;
    const box = this.ringBox();
    const toll = s.toll ?? 0;
    const dmg = skillHit(this.mods, 'warding-bell') + toll;
    for (const f of foes) {
      if (f.x < viewL || f.x > viewR || f.dead) continue;
      const hb = f.hurtbox();
      if (!hb || !overlap(box, hb)) continue;
      if (!strike(f, dmg, Math.sign(f.x - cx) || s.dir, world)) continue;
      if (!f.dead && !f.isBoss) f.stunT = Math.max(f.stunT, wb.stun);
      if (f.kind !== 'dummy') s.struck = true;
    }
    if (toll >= wb.wardAt) this.host.ward?.();
    this.knells.push({ x: cx, y: p.y + p.h, t: 0 });
    this.flash = wb.flash;
    this.host.sfx('bell');
    this.host.stop(wb.hitstop);
    this.host.shake(wb.shake);
    this.host.burst(cx, p.y + p.h - 4, wb.sparks, WARD, 140, 3, 0.4);
  }

  /** Pillars burn, the shade repeats your swings, knells roll out (after the skill in flight is resolved). */
  update(sdt: number, foes: readonly Foe[], world: World, viewL: number, viewR: number): void {
    this.flash = Math.max(0, this.flash - sdt);
    if (this.pillars.length) this.updatePillars(sdt, foes, world, viewL, viewR);
    if (this.shade) this.updateShade(sdt, foes, world, viewL, viewR);
    if (this.knells.length) {
      for (const k of this.knells) k.t += sdt;
      this.knells = this.knells.filter((k) => k.t < WARDING_BELL.knell.show);
    }
  }

  private updatePillars(sdt: number, foes: readonly Foe[], world: World, viewL: number, viewR: number): void {
    const kp = KINDLING_PILLAR;
    const dmg = skillHit(this.mods, 'kindling-pillar');
    for (const pl of this.pillars) {
      pl.t += sdt;
      // A wind-up cut short (a dash, a blow) calls nothing.
      if (pl.t < kp.windup && this.pc.skill !== pl.src) pl.t = kp.goneAt;
      if (pl.t >= kp.goneAt) continue;
      if (!pl.erupted && pl.t >= kp.eruptAt) {
        pl.erupted = true;
        this.host.sfx('flare');
        this.host.shake(0.12);
        this.host.burst(pl.x, pl.y - 6, kp.embers, FLAME, 60, 0, 0.9);
      }
      if (pl.t < kp.eruptAt || pl.t >= kp.activeEnd) continue;
      const box = this.pillarBox(pl);
      for (const f of foes) {
        if (pl.hit.has(f) || f.dead || f.x < viewL || f.x > viewR) continue;
        const hb = f.hurtbox();
        if (!hb || !overlap(box, hb)) continue;
        pl.hit.add(f);
        // Struck from below: the foe's own back-facing direction, so a raised front shield does not turn it.
        if (!strike(f, dmg, f.facing, world)) continue;
        this.tree?.emberHit(f);
        if (!f.dead && !f.isBoss && f.launch(Math.sign(f.x - pl.x) || pl.dir, kp.launchVx, kp.launchVy)) this.tree?.thrown(f);
        this.tree?.emberKill(f, foes);
        if (!pl.landed) {
          pl.landed = true;
          this.host.stop(kp.hitstop);
          this.host.shake(kp.shake);
          this.host.sfx('hit');
        }
      }
    }
    this.pillars = this.pillars.filter((pl) => pl.t < kp.goneAt);
  }

  private updateShade(sdt: number, foes: readonly Foe[], world: World, viewL: number, viewR: number): void {
    const sh = this.shade!;
    const ls = LINGERING_SHADE;
    sh.t += sdt;
    const a = this.pc.atk;
    if (a && a !== sh.last && sh.endT === null) {
      sh.last = a;
      if (sh.swings < ls.swings) {
        sh.swings++;
        sh.mirrors.push({ t: -ls.delay, dir: a.dir, hit: new Set(), struck: false, n: a.n ?? 1 });
      }
    }
    const m = this.mods;
    for (const mi of sh.mirrors) {
      mi.t += sdt;
      const w = PlayerController.swingTimes(mi);
      if (mi.t < w.start || mi.t >= w.end) continue;
      const box = this.mirrorBox(sh, mi);
      let landed = false;
      for (const f of foes) {
        if (mi.hit.has(f) || f.x < viewL || f.x > viewR) continue;
        const hb = f.hurtbox();
        if (!hb || !overlap(box, hb)) continue;
        // The swing's own blade damage (Keen Edge, Bloodstone, the Third Cut's), none of Edge, Exposed or Drawing Cut.
        if (!strike(f, swingDamage(m, mi.n), mi.dir, world)) continue;
        mi.hit.add(f);
        landed = true;
        if (f.kind !== 'dummy') mi.struck = true;
        this.host.burst(hb.x + hb.w / 2, hb.y + hb.h / 2, ls.sparks, TEAL, 110, 3, 0.3);
      }
      this.host.strikeBreakables(box, mi);
      if (landed) {
        this.host.stop(ls.hitstop);
        this.host.sfx('hit');
      }
    }
    sh.mirrors = sh.mirrors.filter((mi) => mi.t < PlayerController.swingTimes(mi).done);
    if (sh.endT === null && (sh.t >= ls.life || (sh.swings >= ls.swings && sh.mirrors.length === 0))) {
      sh.endT = sh.t;
      sh.mirrors = [];
    }
    if (sh.endT !== null && sh.t - sh.endT >= ls.fade) this.shade = null;
  }

  // ── Drawing ───────────────────────────────────────────────────────────

  /** Draws what stands behind the wanderer: Iron Gyre's half of the ring behind the body (f1–f3). Before the wanderer. */
  drawBack(r: Renderer, camX: number, camY: number, px: number, py: number): void {
    const s = this.pc.skill;
    const g = IRON_GYRE;
    if (s?.id !== 'iron-gyre' || s.t < g.windup || s.t >= g.frames.goneAt) return;
    const p = this.body;
    const f = s.t < g.frames.f2At ? 1 : s.t < g.frames.f3At ? 2 : 3;
    r.draw(`fx.gyreback.${f}`, px + p.w / 2 - g.sprite.w / 2 - camX, py + p.h / 2 - g.sprite.h / 2 - camY, s.dir < 0);
  }

  /** Draws the ability in flight and the pillars, the shade and the knells: after the wanderer, before the particles. */
  draw(r: Renderer, camX: number, camY: number, px: number, py: number, time: number): void {
    const p = this.body;
    const s = this.pc.skill;
    const cx = px + p.w / 2;
    const feet = py + p.h;
    if (this.shade) this.drawShade(r, camX, camY);
    for (const pl of this.pillars) {
      const kp = KINDLING_PILLAR;
      const f = pl.t < kp.eruptAt ? 0 : pl.t < kp.frames.f2At ? 1 : pl.t < kp.frames.f3At ? 2 : 3;
      r.draw(`fx.pillar.${f}`, pl.x - kp.sprite.w / 2 - camX, pl.y - kp.sprite.h - camY, pl.dir < 0);
    }
    if (s?.id === 'iron-gyre' && s.t < IRON_GYRE.frames.goneAt) {
      const g = IRON_GYRE;
      const f = s.t < g.windup ? 0 : s.t < g.frames.f2At ? 1 : s.t < g.frames.f3At ? 2 : 3;
      r.draw(`fx.gyre.${f}`, cx - g.sprite.w / 2 - camX, py + p.h / 2 - g.sprite.h / 2 - camY, s.dir < 0);
    } else if (s?.id === 'lingering-shade' && s.t < LINGERING_SHADE.windup && Math.floor(time * 30) % 2 === 0) {
      // The wind-up: the wanderer flickers teal.
      r.drawFeet(`hero.${this.pc.anim.name}.${this.pc.anim.frame}`, cx - camX, feet + 1 - camY, this.pc.facing < 0, 0.55, PHANTOM_TINT);
    } else if (s?.id === 'warding-bell') {
      const wb = WARDING_BELL;
      const ringing = s.rungAt !== undefined;
      const f = s.t < wb.windup ? 0 : this.flash > 0 ? 2 : 1;
      const alpha = ringing ? Math.max(0, 1 - (s.t - s.rungAt!) / wb.recovery) : 1;
      const top = feet - wb.sprite.h;
      r.draw(`fx.bell.${f}`, cx - wb.sprite.w / 2 - camX, top - camY, false, alpha);
      if (s.t < wb.windup) r.draw(`fx.glint.${Math.floor(s.t * 30) % 2}`, cx + s.dir * 7 - 3 - camX, py + 4 - camY);
      if (!ringing && s.t >= wb.windup) {
        // The Toll pips: one 3 × 3 square per Toll the bell can hold, lit as each is gathered.
        const x0 = Math.round(cx - camX) - 4;
        const y0 = Math.round(top - camY) - 5;
        for (let i = 0; i < wb.tollMax; i++) {
          r.ctx.fillStyle = i < (s.toll ?? 0) ? TOLL_ON : TOLL_OFF;
          r.ctx.fillRect(x0 + i * 5, y0, 3, 3);
        }
      }
    }
    for (const k of this.knells) drawKnell(r, k, camX, camY);
  }

  private drawShade(r: Renderer, camX: number, camY: number): void {
    const sh = this.shade!;
    const ls = LINGERING_SHADE;
    // Alive at `alpha` (0.6); dissolving, in three steps over `fade`: 0.6, 0.4, 0.2.
    const step = sh.endT === null ? 0 : Math.min(2, Math.floor(((sh.t - sh.endT) / ls.fade) * 3));
    const a = ls.alpha * (1 - step / 3);
    const flip = this.pc.facing < 0;
    const f = sh.t < ls.arrival ? 0 : 1 + (Math.floor((sh.t - ls.arrival) * ls.frameRate) % 2);
    r.draw(`fx.shade.${f}`, sh.x - ls.sprite.w / 2 - camX, sh.y - ls.sprite.h - camY, false, a);
    if (sh.t < ls.arrival) return;
    const mi = sh.mirrors.find((x) => x.t >= 0) ?? null;
    let pose = 'hero.idle.0';
    if (mi) {
      const w = PlayerController.swingTimes(mi);
      pose = `hero.attack.${mi.t < w.start ? 0 : mi.t < w.end + 0.03 ? 1 : 2}`;
    }
    r.drawFeet(pose, sh.x - camX, sh.y + 1 - camY, mi ? mi.dir < 0 : flip, a, PHANTOM_TINT);
    if (!mi) return;
    // The mirrored slash, teal: the crescent for a Third Cut, else the blade's own.
    const p = this.body;
    const top = sh.y - p.h;
    if (mi.n === 3) {
      const w = PlayerController.swingTimes(mi);
      const f3 = mi.t < w.start ? 2 : mi.t < w.end ? 1 : 0;
      const key = `fx.arc.${f3}`;
      const b = RISING_ARC.sprite;
      const x = mi.dir > 0 ? sh.x - b.back : sh.x + b.back - r.size(key)[2];
      r.draw(key, x - camX, top - b.above - camY, mi.dir < 0, a, PHANTOM_TINT);
    } else if (mi.t >= BLADE.activeStart && mi.t < 0.21) {
      const f2 = mi.t >= BLADE.activeEnd ? 2 : mi.t >= 0.067 || mi.hit.size > 0 ? 1 : 0;
      const sy = top + p.h / 2 - 17 - camY;
      if (mi.dir > 0) r.draw(`fx.slash.${f2}`, sh.x - 1 - camX, sy, false, 0.9, PHANTOM_TINT);
      else r.draw(`fx.slash.${f2}`, sh.x - 33 - camX, sy, true, 0.9, PHANTOM_TINT);
    }
  }

  /** Glows for the burning pillars (additive, every area). */
  glows(r: Renderer, camX: number, camY: number): void {
    const kp = KINDLING_PILLAR;
    for (const pl of this.pillars)
      if (pl.t >= kp.eruptAt) r.glow('glow.torch', pl.x - camX, pl.y - kp.box.h / 2 - camY, 0.8 * Math.max(0, 1 - (pl.t - kp.eruptAt) / (kp.goneAt - kp.eruptAt)));
  }

  /** Lights the crypt's darkness around the spinning ring and the burning pillars. */
  addLights(L: SkillLights, camX: number, camY: number): void {
    const p = this.body;
    const s = this.pc.skill;
    if (s?.id === 'iron-gyre' && s.t >= IRON_GYRE.windup && s.t < IRON_GYRE.activeEnd)
      L.light(p.x + p.w / 2 - camX, p.y + p.h / 2 - camY, IRON_GYRE.light.r, IRON_GYRE.light.s);
    const kp = KINDLING_PILLAR;
    for (const pl of this.pillars) if (pl.t >= kp.eruptAt) L.light(pl.x - camX, pl.y - kp.box.h / 2 - camY, kp.light.r, kp.light.s);
  }
}

/**
 * A knell rolling out (the bell's ring, Ward Riposte's pulse): the line, then the crescents, fading to nothing over
 * `show` (the bell's own knell by default; Ward Riposte passes its shorter pulse, so it fades out and never cuts).
 */
export function drawKnell(r: Renderer, k: Knell, camX: number, camY: number, show: number = WARDING_BELL.knell.show): void {
  const kn = WARDING_BELL.knell;
  r.draw(`fx.knell.${k.t < kn.f1At ? 0 : 1}`, k.x - kn.w / 2 - camX, k.y - kn.h - camY, false, Math.max(0, 1 - k.t / show));
}
