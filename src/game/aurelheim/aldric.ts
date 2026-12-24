/**
 * FINAL BOSS — KING ALDRIC, THE RADIANT SOVEREIGN
 *
 * A noble, composed elderly king wielding golden-ivory light magic (crimson-tainted
 * once his veil drops in Phase II). Completely distinct combat identity from Feilheim's Guardian:
 *   - Sovereign's Blade:  Deliberate golden sword slash with wide radiant crescent arc.
 *   - Royal Judgment:     Descending telegraphed pillars of golden light over the player's position.
 *   - Crown of Radiance:  Controlled fan of luminous golden orbs with generous spacing.
 *   - Sacred Dominion:    Marks floor rune zones that glow before erupting vertically.
 *   - Divine Protection:  Brief royal golden ward (absorbs 1 hit with resonant chime, then drops).
 *
 * 3-Phase Scripted Historical Defeat:
 *   Phase I   (hp > 27):  Calm, benevolent sovereign — fair, damageable, responsive combat.
 *   Phase II  (hp <= 27): Crimson eyes flare, golden magic reveals subtle crimson streaks, brief dialogue
 *                         ("Enough." / "You still believe this is a battle you can win.").
 *   Phase III (hp <= 9):  Skilled player reaching final threshold triggers Aldric's overwhelming final
 *                         judgment (awarding recognition) → deterministic Cinematic Defeat Sequence.
 *                         Natural player loss at any phase also triggers the Cinematic Defeat Sequence.
 *   Never softlocks, never ignores player skill, never triggers defeat twice!
 */
import type { Renderer } from '../engine/core.ts';
import { type Body } from '../engine/physics.ts';
import { Foe, walk } from '../combat/foes.ts';
import { edge, follow, notice, type Climber } from '../combat/sprint.ts';
import type { Box, World } from '../combat/types.ts';
import type { Rng } from '../engine/rng.ts';
import { ALDRIC } from '../data/aurelheim.ts';
import { eased, struck, warned } from '../combat/keys.ts';

const GOLD_FX = ['#fff5d4', '#f5dda0', '#d4af58'] as const;
const CRIMSON_FX = ['#ff5c6e', '#d43248', '#a51f32'] as const;

// Tuned by playtest bots (careful / mash / idle / avoid): a careful player sees his whole
// kit and reaches the final threshold in about a minute, a masher who never dodges
// usually falls first, and nobody can stand in his face trading blows.
export const ALDRIC_MAX_HP = ALDRIC.hp;
export const ALDRIC_PHASE2_HP = ALDRIC.phase2Hp;
export const ALDRIC_FINAL_HP = ALDRIC.finalHp;
/**
 * Phase II patience: a player who only evades is not trapped in an endless duel.
 * After this many seconds he ends it himself (without the skilled recognition).
 */
export const ALDRIC_PATIENCE = ALDRIC.phase2Patience;

/** Where his eyes are in each pose, from his feet and the way he faces (px): the crimson glow lies on them. */
const EYES: Readonly<Record<string, readonly [number, number]>> = {
  idle: [5, -46], walk: [6, -45], run: [12, -43], slashWind: [-1, -44], 'slash.0': [16, -40], 'slash.1': [14, -40], castWind: [1, -46], cast: [11, -43],
  ward: [4, -45], lift: [2, -45], coil: [-2, -43], swing: [8, -42], rise: [10, -43], reach: [3, -46], ebb: [8, -45], phase2: [1, -49], finalCast: [1, -50], standOver: [8, -43],
};

export class KingAldric extends Foe implements Climber {
  readonly kind = 'aldric' as const;
  private b: Body;
  /** On the sand he comes after you onto the ledges, and down again (T-153). */
  heed = 0;
  crouch = 0;
  rise = -1;
  again = 0;
  /** Which phase of the fight he is in. Named apart from `Foe.phase`, the idle animation offset every foe rolls (TD-021). */
  bossPhase: 1 | 2 | 3 = 1;
  private stride = 0;
  private lastAttacks: string[] = [];
  private wardHits = 0;
  private elapsedFight = 0;
  /** Where on his bar the second half begins. */
  readonly marks = [ALDRIC.phase2Hp / ALDRIC_MAX_HP];
  private phase2Triggered = false;
  private finalTriggered = false;
  private phase2Elapsed = 0;
  /** Brief radiance ring after his aegis turns a blade aside (drawn, seconds). */
  aegisFlash = 0;

  /** Fires once when entering Phase II ("Enough." dialogue + music shift). */
  onPhase2: (() => void) | null = null;
  /**
   * In the Colosseum (T-146) he waits as long as it takes, and nothing is scripted. Here he is at the height of his
   * power (T-151): he never stands behind his aegis, so every blow that reaches him lands, but his arts hardly pause.
   */
  patient = false;
  override get brawls(): boolean {
    return true;
  }
  override get rages(): boolean {
    return this.patient && super.rages && this.state !== 'phase2Shift';
  }
  /**
   * Fires once when the final judgment begins: `earned` when the player's blows forced
   * it (the skilled path), false when his Phase II patience ran out.
   */
  onFinalOverwhelm: ((earned: boolean) => void) | null = null;

  constructor(x: number, y: number, rng: Rng) {
    super(x, y, rng, ALDRIC_MAX_HP, 'waiting');
    this.b = {
      x: x - ALDRIC.body.width / 2,
      y: y - ALDRIC.body.height,
      w: ALDRIC.body.width,
      h: ALDRIC.body.height,
      vx: 0,
      vy: 0,
      grounded: true,
    };
    this.facing = -1;
    this.damage = ALDRIC.damage;
  }

  get isBoss(): boolean {
    return true;
  }

  get awake(): boolean {
    return this.state !== 'waiting';
  }

  beginBattle(): void {
    if (this.state === 'waiting') this.set('idle');
  }

  /** The Colosseum rouses its champions all alike (T-146). */
  wake(): void {
    this.beginBattle();
  }

  /** Called by the Cinematic Defeat Sequence so Aldric walks calmly to stand over the fallen player. */
  enterStandOver(targetX: number): void {
    this.facing = targetX >= this.x ? 1 : -1;
    this.b.vx = 0;
    this.set('standOver');
  }

  /** Gentle walk during defeat sequence toward fallen player. */
  approachPlayer(targetX: number, dt: number, w: World): boolean {
    const stopDist = ALDRIC.walk.approachStopDist;
    const dx = targetX - this.x;
    this.facing = dx >= 0 ? 1 : -1;
    if (Math.abs(dx) <= stopDist) {
      this.b.vx = 0;
      this.set('standOver');
      return true;
    }
    this.b.vx = Math.sign(dx) * ALDRIC.walk.approachSpeed;
    walk(this.b, dt, w);
    this.x = this.b.x + this.b.w / 2;
    this.y = this.b.y + this.b.h;
    this.stride += Math.abs(this.b.vx) * dt;
    this.state = 'walk';
    return false;
  }

  hurtbox(): Box | null {
    if (this.dead || this.state === 'waiting' || this.state === 'phase2Shift' || this.state === 'finalCast' || this.state === 'standOver') {
      return null;
    }
    return { x: this.b.x, y: this.b.y + ALDRIC.body.hurtInsetTop, w: this.b.w, h: this.b.h - ALDRIC.body.hurtInsetTop };
  }

  attackBox(): Box | null {
    if (this.state === 'slash' && this.t < ALDRIC.slash.activeDuration) {
      const f = this.facing;
      const box = ALDRIC.slash.box;
      return { x: f > 0 ? this.x + box.offsetX : this.x - box.leftOffsetX, y: this.y + box.offsetY, w: box.width, h: box.height };
    }
    return null;
  }

  private choose(w: World): void {
    const p = w.player;
    const dx = p.x + p.w / 2 - this.x;
    const dist = Math.abs(dx);
    this.facing = dx >= 0 ? 1 : -1;

    if (this.patient) {
      // His blade when you are near it; else he comes for you, and his arts fly all the while.
      this.set(dist < ALDRIC.ai.slashRange ? 'slashWind' : 'walk');
      if (dist < ALDRIC.ai.slashRange) w.sfx('metal');
      return;
    }
    const pool: string[] = [];
    if (dist < ALDRIC.ai.slashRange) pool.push('slashWind', 'slashWind', 'dominionWind');
    else pool.push('judgmentWind', 'crownWind', 'walk');
    if (dist >= ALDRIC.ai.dominionRangeMin) pool.push('dominionWind', 'crownWind');
    if (this.bossPhase === 1 && this.hp < ALDRIC_MAX_HP - ALDRIC.ai.wardHpDropThreshold && this.lastAttacks[0] !== 'ward') pool.push('ward');

    let next = pool[Math.floor(w.rng.next() * pool.length)];
    if (this.lastAttacks.length >= ALDRIC.ai.maxConsecutiveRepeats && this.lastAttacks[0] === next && this.lastAttacks[1] === next) {
      next = next === 'slashWind' ? 'judgmentWind' : 'slashWind';
    }
    this.lastAttacks.unshift(next);
    this.lastAttacks.length = Math.min(ALDRIC.ai.maxConsecutiveRepeats, this.lastAttacks.length);
    this.set(next);

    if (next === 'slashWind') w.sfx('metal');
    else if (next === 'judgmentWind' || next === 'crownWind' || next === 'dominionWind') w.sfx('chime');
    else if (next === 'ward') {
      this.wardHits = ALDRIC.defence.wardHits;
      w.sfx('chime');
    }
  }

  /** Triggers Phase II reveal deterministically once. */
  triggerPhase2(w: World): void {
    if (this.phase2Triggered) return;
    this.phase2Triggered = true;
    this.bossPhase = 2;
    this.wardHits = 0;
    this.set('phase2Shift');
    w.shake(0.38);
    w.sfx('aldricPhase');
    w.burst(this.x, this.y - 32, 14, GOLD_FX, 110, 3, 0.7);
    w.burst(this.x, this.y - 36, 10, CRIMSON_FX, 90, 3, 0.8);
    this.onPhase2?.();
  }

  /**
   * Begins the final judgment exactly once: forced by the player's blows (`earned`),
   * or by his own decision when Phase II has gone on long enough.
   */
  triggerFinalDefeat(w: World, earned = true): void {
    if (this.finalTriggered) return;
    this.finalTriggered = true;
    this.bossPhase = 3;
    this.wardHits = 0;
    this.set('finalCast');
    w.shake(0.5);
    w.sfx('aldricPhase');
    w.burst(this.x, this.y - 34, 18, GOLD_FX, 130, 3, 0.9);
    w.burst(this.x, this.y - 34, 14, CRIMSON_FX, 115, 3, 1.0);
    // He acknowledges the resistance before revealing what it was up against.
    w.bark?.(this.x, this.y - 82, earned ? 'You fight well. Now see what you were fighting.' : 'Enough. Kneel.');
    this.onFinalOverwhelm?.(earned);
  }

  update(dt: number, w: World): void {
    this.t += dt;
    if (this.flash > 0) this.flash -= dt;
    if (this.aegisFlash > 0) this.aegisFlash -= dt;
    if (this.state === 'waiting' || this.state === 'standOver') return;
    if (this.dead) {
      if (this.state !== 'dying') this.set('dying');
      if (this.t < 1.4 && Math.floor((this.t - dt) * 9) !== Math.floor(this.t * 9)) w.burst(this.x + (w.rng.next() - 0.5) * 24, this.y - 8 - w.rng.next() * 40, 4, this.t > 0.7 ? CRIMSON_FX : GOLD_FX, 70, 3, 0.7);
      return;
    }

    const p = w.player;
    const px = p.x + p.w / 2;
    const dx = px - this.x;
    const b = this.b;
    const tempo = (this.bossPhase >= 2 ? ALDRIC.phase2.tempoMultiplier : 1) * (this.patient ? ALDRIC.sand.tempo : 1);
    const haste = this.patient ? ALDRIC.sand.haste : 1;
    const crimson = this.bossPhase >= 2;
    let vx = 0;

    if (this.patient) this.elapsedFight = this.phase2Elapsed = 0;
    if (w.playerActive && this.state !== 'phase2Shift' && this.state !== 'finalCast') {
      this.elapsedFight += dt;
      // Defensive-play safety net: if player stalls cleanly for 42s in Phase I, reveal Phase II so fight always progresses
      if (!this.phase2Triggered && this.elapsedFight > ALDRIC.phase1StallLimit) {
        this.triggerPhase2(w);
        return;
      }
      // …and in Phase II his patience runs out, so the duel always reaches its end.
      if (this.bossPhase === 2) {
        this.phase2Elapsed += dt;
        if (this.phase2Elapsed > ALDRIC_PATIENCE) {
          this.triggerFinalDefeat(w, false);
          return;
        }
      }
    }

    // On the sand no ledge keeps you from him (T-153): he crouches, and is up beside you, or down.
    const level = this.patient && (this.state === 'idle' || this.state === 'walk') ? follow(this, b, dt, w, this.x, this.y, dx, p.y + p.h - this.y) : null;
    if (this.patient && this.state !== 'idle' && this.state !== 'walk') notice(this, dt, p.y + p.h - this.y);
    switch (level === null ? this.state : 'level') {
      case 'level':
        this.facing = dx >= 0 ? 1 : -1;
        vx = (level ?? 0) * (crimson ? ALDRIC.walk.speedP2 : ALDRIC.walk.speedP1) * haste;
        break;
      case 'idle':
        this.facing = dx >= 0 ? 1 : -1;
        // He does not wait for you between two blows (T-150).
        if (this.pursuit) vx = this.pursuit.velocity(this, dx, dt, w);
        else if (w.playerActive && Math.abs(dx) > ALDRIC.walk.stopRange) vx = this.facing * (crimson ? ALDRIC.walk.speedP2 : ALDRIC.walk.speedP1) * haste;
        if (this.t > ALDRIC.idleDuration * tempo && w.playerActive) this.choose(w);
        break;
      case 'walk':
        this.facing = dx >= 0 ? 1 : -1;
        vx = this.facing * (crimson ? ALDRIC.walk.speedP2 : ALDRIC.walk.speedP1) * haste;
        if (Math.abs(dx) < ALDRIC.walk.stopRange || this.t > ALDRIC.walk.maxDuration) this.choose(w);
        break;
      case 'ward':
        // Divine Protection: brief golden shield communicating royal power
        this.facing = dx >= 0 ? 1 : -1;
        if (this.t > ALDRIC.defence.wardDuration || this.wardHits <= 0) this.set('idle');
        break;
      case 'slashWind':
        // The blade is never quicker than it can be read, however strong he is.
        if (this.t > ALDRIC.slash.windupDuration * (this.patient ? 1 : tempo)) {
          this.set('slash');
          w.sfx('swing');
          w.spawnSlash?.(this.x + this.facing * 16, this.y - 22, this.facing, crimson);
        }
        break;
      case 'slash':
        vx = this.t < ALDRIC.slash.lungeDuration ? this.facing * ALDRIC.slash.lungeSpeed : 0;
        if (this.t > ALDRIC.slash.stateDuration) this.set('slashRecover');
        break;
      case 'slashRecover':
        if (this.t > ALDRIC.slash.recoverDuration * tempo) this.set('idle');
        break;
      case 'judgmentWind':
        this.facing = dx >= 0 ? 1 : -1;
        if (this.t > ALDRIC.judgment.windupDuration * tempo) {
          // Royal Judgment: descending golden (or crimson-veined) pillars targeting player & flank
          w.spawnBeam?.(px, this.y, ALDRIC.judgment.centerDelay * tempo, crimson);
          if (crimson) {
            w.spawnBeam?.(px - ALDRIC.judgment.flankOffset, this.y, ALDRIC.judgment.flankDelay * tempo, true);
            w.spawnBeam?.(px + ALDRIC.judgment.flankOffset, this.y, ALDRIC.judgment.flankDelay * tempo, true);
          }
          w.sfx('lightCast');
          this.set('castRecover');
        }
        break;
      case 'crownWind':
        this.facing = dx >= 0 ? 1 : -1;
        if (this.t > ALDRIC.crown.windupDuration * tempo) {
          // Crown of Radiance: controlled fan of 3 (or 4 in Phase II) spaced golden orbs
          const count = crimson ? ALDRIC.crown.orbCountP2 : ALDRIC.crown.orbCountP1;
          const baseAng = Math.atan2(p.y + p.h / 2 - (this.y - 26), px - this.x);
          const spread = ALDRIC.crown.spreadRad;
          const spd = crimson ? ALDRIC.crown.orbSpeedP2 : ALDRIC.crown.orbSpeedP1;
          for (let i = 0; i < count; i++) {
            const offset = (i - (count - 1) / 2) * spread;
            w.spawnProjectile?.({
              kind: 'orb',
              x: this.x + this.facing * 16,
              y: this.y - 26,
              vx: Math.cos(baseAng + offset) * spd,
              vy: Math.sin(baseAng + offset) * spd,
              crimson,
              damage: ALDRIC.crown.orbDamage,
            });
          }
          w.sfx('lightCast');
          this.set('castRecover');
        }
        break;
      case 'dominionWind':
        this.facing = dx >= 0 ? 1 : -1;
        if (this.t > ALDRIC.dominion.windupDuration * tempo) {
          // Sacred Dominion: glowing floor rune areas that erupt vertically
          const offsets = crimson ? ALDRIC.dominion.offsetsP2 : ALDRIC.dominion.offsetsP1;
          for (const off of offsets) {
            w.spawnRune?.(px + off, this.y, ALDRIC.dominion.delay * tempo, crimson);
          }
          w.sfx('lightCast');
          this.set('castRecover');
        }
        break;
      case 'castRecover':
        if (this.t > ALDRIC.castRecoverDuration * tempo) this.set('idle');
        break;
      case 'phase2Shift':
        if (this.t > ALDRIC.phase2.shiftDuration) this.set('idle');
        break;
      case 'finalCast':
        // Sustained dramatic gathering of overwhelming golden-crimson light (handled by Game defeat sequence)
        if (Math.random() < dt * 28) {
          w.burst(this.x + (Math.random() - 0.5) * 32, this.y - 28 + (Math.random() - 0.5) * 20, 1, Math.random() > 0.45 ? GOLD_FX : CRIMSON_FX, 55, 3, 0.5);
        }
        break;
    }

    b.vx = vx;
    const before = b.x;
    walk(b, dt, w);
    if (this.patient && vx !== 0 && b.vx === 0 && (this.state === 'idle' || this.state === 'walk')) edge(this, b, w, this.x, this.y, vx, dx);
    this.x = b.x + b.w / 2;
    this.y = b.y + b.h;
    this.stride += Math.abs(b.x - before);
  }

  hit(dmg: number, dir: number, w: World): boolean {
    if (!this.hurtbox()) return false;
    // Divine Protection absorbs 1 hit with resonant golden chime and drops cleanly!
    if (this.state === 'ward' && this.wardHits > 0) {
      this.wardHits--;
      w.sfx('clang');
      w.burst(this.x + this.facing * 12, this.y - 26, 10, GOLD_FX, 110, 3, 0.45);
      this.set('idle');
      return false;
    }

    // Radiant Aegis: standing composed, his light turns a blade aside. He is open while
    // winding up an attack and wide open while recovering from one, so the duel rewards
    // reading him rather than swinging nonstop.
    if (!this.patient && (this.state === 'idle' || this.state === 'walk')) {
      this.aegisFlash = 0.18;
      w.sfx('clang');
      w.shove(this.x, ALDRIC.defence.aegisShoveForce);
      w.burst(this.x - dir * 10, this.y - 26, 7, this.bossPhase >= 2 ? CRIMSON_FX : GOLD_FX, 95, 3, 0.32);
      return false;
    }

    // Clamp at ALDRIC_FINAL_HP so his bar visibly drops, then triggers the deterministic historical climax!
    this.hp = Math.max(ALDRIC_FINAL_HP, this.hp - dmg);
    this.flash = 0.1;
    w.burst(this.x, this.y - 28, 6, this.bossPhase >= 2 ? CRIMSON_FX : GOLD_FX, 85, 3, 0.4);

    if (!this.phase2Triggered && this.hp <= ALDRIC_PHASE2_HP) {
      this.triggerPhase2(w);
      return true;
    }
    if (!this.finalTriggered && this.hp <= ALDRIC_FINAL_HP) {
      this.triggerFinalDefeat(w);
      return true;
    }
    return true;
  }

  draw(r: Renderer, camX: number, camY: number, time: number): void {
    let key: string;
    // An art on its way shows in him, whatever his feet do.
    const casts = this.patient && !this.dead && this.arts!.shots.some((s) => s.age < 0 && s.age > -0.5);
    const fade = this.state === 'dying' ? Math.max(0, 1 - this.t / 1.6) : 1;
    // At a run in the duel; calmly, when he comes to stand over you.
    const runs = Math.abs(this.b.vx) > ALDRIC.walk.approachSpeed + 1;
    const tempo = (this.bossPhase >= 2 ? ALDRIC.phase2.tempoMultiplier : 1) * (this.patient ? ALDRIC.sand.tempo : 1);
    switch (casts && ['idle', 'walk', 'slashRecover'].includes(this.state) ? 'judgmentWind' : runs && this.state === 'idle' ? 'walk' : this.state) {
      case 'waiting':
      case 'idle':
        key = `aldric.idle.${Math.floor(time * 3) % 4}`;
        break;
      case 'walk':
        key = runs ? `aldric.run.${Math.floor(this.stride / 7) % 8}` : `aldric.walk.${Math.floor(this.stride / 6) % 4}`;
        break;
      case 'slashWind':
        key = `aldric.${warned(this.t, ALDRIC.slash.windupDuration * (this.patient ? 1 : tempo), 'slashWind')}.0`;
        break;
      case 'slash':
        key = `aldric.${struck(this.t, 'slash')}.0`;
        break;
      case 'slashRecover':
        key = this.t > ALDRIC.slash.recoverDuration * tempo - 0.16 ? 'aldric.rise.0' : 'aldric.slash.1';
        break;
      case 'judgmentWind':
      case 'crownWind':
      case 'dominionWind':
        key = this.t < 0.1 && !casts ? 'aldric.reach.0' : 'aldric.castWind.0';
        break;
      case 'castRecover':
        key = `aldric.${eased(this.t, ALDRIC.castRecoverDuration * tempo, 'cast', 'ebb')}.0`;
        break;
      case 'ward':
        key = 'aldric.ward.0';
        break;
      case 'phase2Shift':
        key = 'aldric.phase2.0';
        break;
      case 'dying':
      case 'finalCast':
        key = 'aldric.finalCast.0';
        break;
      case 'standOver':
        key = 'aldric.standOver.0';
        break;
      default:
        key = 'aldric.idle.0';
    }
    // Radiant Aegis: a brief flare of his light where it turned the blade aside.
    if (this.aegisFlash > 0) r.glow('glow.sun', this.x - camX, this.y - 24 - camY, Math.min(1, this.aegisFlash / 0.18) * 0.8);
    this.sprite(r, key, camX, camY, fade);
    // Subtle unmistakable crimson eye glow (intensifies in Phase II, III & StandOver!)
    const [ex, ey] = EYES[key.slice(7)] ?? EYES[key.split('.')[1]] ?? EYES.idle;
    const eyeX = this.x + this.facing * ex - camX;
    const eyeY = this.y + ey - camY;
    const eyeAlpha = this.bossPhase >= 2 || this.state === 'standOver' ? 0.55 + Math.sin(time * 5) * 0.15 : 0.24;
    r.glow('glow.crimson', eyeX, eyeY, eyeAlpha);
  }
}
