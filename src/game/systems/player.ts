/**
 * Player controller (T-006, D-026): owns the player's movement, jump, dash,
 * swing, afterimage and animation state behind a narrow, Node-safe interface.
 * No browser globals at import time; side effects go through PlayerHost.
 */
import type { Action, Renderer } from '../engine/core.ts';
import { Cell, moveBody, PHYS, type Body, type TileMap } from '../engine/physics.ts';
import { BLADE, DASH, FLOW, PLAYER_MOVEMENT } from '../data/player.ts';
import { EMBER_BOLT, PHANTOM_STEP, RISING_ARC, SHIELD_BASH, SKILL_RULES } from '../data/skills.ts';
import { CASTS, TRACK, isCast, castFrame } from '../data/casts.ts';
import { ABILITIES, IRON_GYRE, KINDLING_PILLAR, LINGERING_SHADE, SLOT_RULES, WARDING_BELL, isAbilityId, type ActionId } from '../data/abilities.ts';
import { TREE_FX } from '../data/tree.ts';
import type { Box } from '../combat/types.ts';
import type { ClassLean } from '../data/looks.ts';
import type { Sfx } from '../../scripts/sound.ts';
import { hostMods, type Mods } from './mods.ts';

export interface PlayerAttack {
  t: number;
  dir: number;
  hit: Set<object>;
  struck: boolean;
  /** Which swing of the chain (T-076): 1, 2, or 3 for the Third Cut. Left out, the first. */
  n?: number;
  /** Started within Drawing Cut's window after a dash (T-076). */
  drawn?: boolean;
}

/** A class skill or ability in flight (T-048, T-077). Shaped like a swing, so breakables take it as one. */
export interface PlayerSkill {
  power?: import('../data/set-boons.ts').Power;
  id: ActionId;
  /** Wall limits of a fixed-origin cast, in world pixels. */
  castBounds?: { left: number; right: number };
  /** The slot it was cast from (T-077): 0 or 1. */
  slot?: 0 | 1;
  t: number;
  dir: number;
  hit: Set<object>;
  struck: boolean;
  /** The bolt has left the hand, the phantom has cut, or the bash has landed. */
  fired: boolean;
  /** The wanderer's centre x when the skill began (where the phantom lingers). */
  x0: number;
  /** The body's top when the skill began. */
  y0: number;
  /** A Phantom Step's travel time, fixed when it began (T-076: Long Shadow) (s). */
  travel?: number;
  /** Foes the Shield Bash has met, apart from the urns and walls in `hit` (T-076: Iron Bash II carries through the first). */
  foes?: number;
  /** Iron Gyre's pulses struck so far (T-077). */
  pulses?: number;
  /** Warding Bell (T-077): Tolls gathered, when the last blow was turned, when it rang, and a press asking it to ring now. */
  toll?: number;
  tollT?: number;
  rungAt?: number;
  ringNow?: boolean;
}

export interface PlayerDash {
  t: number;
  dir: number;
}

export interface PlayerAnim {
  name: string;
  frame: number;
  t: number;
}

export interface PlayerGhost {
  key: string;
  x: number;
  y: number;
  flip: boolean;
  life: number;
  /** The afterimage's colour (the dash's violet when left out). */
  tint?: string;
}

/** Minimal read-only input slice read by the player controller. */
export interface PlayerInput {
  isDown(a: Action): boolean;
  wasPressed(a: Action): boolean;
}

/** Side-effect and modifier host provided by Game (stubbed in Node tests). */
export interface PlayerHost {
  sfx(name: Sfx): void;
  landingDust(x: number, y: number): void;
  dashBurst(x: number, y: number): void;
  onTriedStrike(): void;
  onTriedDash(): void;
  hasRelic(id: string): boolean;
  hasWindBlessing(): boolean;
  /** The class lean (T-044): run speed and dash cooldown scales. Left out, nothing changes. */
  lean?(): ClassLean;
  /** The skill in slot 1: the class's own, or another put there in the skill tree (T-048, T-076). Left out, R does nothing. */
  skill?(): ActionId | null;
  /** The skill or ability in slot 2 (T-077), or none. Left out, Q does nothing. */
  skill2?(): ActionId | null;
  onTriedSkill?(): void;
  /** The modifier aggregate (T-076, TD-016). Left out, it is built from `hasRelic`, the wind blessing and the lean. */
  mods?(): Mods;
  /** What a boss's art has done to the wanderer's legs (T-151): shares of speed and jump, and ice underfoot. null for nothing. */
  hinder?(): { speed: number; jump: number; slip: boolean } | null;
}

export class PlayerController {
  /** Shared physics body (exact same object exposed as Game.player). */
  readonly body: Body;
  readonly host: PlayerHost;

  facing = 1;
  coyote = 0;
  buffer = 0;
  atk: PlayerAttack | null = null;
  atkBuffer = 0;
  dash: PlayerDash | null = null;
  dashBuffer = 0;
  dashCd = 0;
  dashShield = 0;
  airDash = true;
  /** Signed extra speed during a dash jump. Releasing direction spends it. */
  private vault = 0;
  /** Air dashes left past the first this airtime (T-076: Second Wind). */
  airExtra = 0;
  /** Drawing Cut's window after a dash or Phantom Step ends (s), and whether this dash's Close Call was spent (T-076). */
  drawT = 0;
  dodgeUsed = false;
  /** The skill or ability in flight (one at a time), and each slot's input buffer (T-048, T-077). */
  skill: PlayerSkill | null = null;
  skillBuffer = 0;
  skillBuffer2 = 0;
  /**
   * Cooldown left per skill or ability (s). Each slot shows its own one's, so the slots recharge apart; it belongs to
   * the ability, not the slot, so moving an ability between slots never resets it (T-077).
   */
  cds: Partial<Record<ActionId, number>> = {};
  anim: PlayerAnim = { name: 'idle', frame: 0, t: 0 };
  ghosts: PlayerGhost[] = [];
  ghostT = 0;

  constructor(body: Body, host: PlayerHost) {
    this.body = body;
    this.host = host;
  }

  /** Slot 1's cooldown left (s). Setting it sets the cooldown of the skill slot 1 holds. */
  get skillCd(): number {
    const id = this.host.skill?.();
    return id ? (this.cds[id] ?? 0) : 0;
  }
  set skillCd(v: number) {
    const id = this.host.skill?.();
    if (id) this.cds[id] = v;
  }

  /** Slot 2's cooldown left (s; 0 when it is empty) (T-077). */
  get skillCd2(): number {
    const id = this.host.skill2?.();
    return id ? (this.cds[id] ?? 0) : 0;
  }
  set skillCd2(v: number) {
    const id = this.host.skill2?.();
    if (id) this.cds[id] = v;
  }

  /** Takes seconds off every cooldown, both slots' and any not slotted (Close Call, Anvil Strike). */
  cutCooldowns(seconds: number): void {
    for (const k of Object.keys(this.cds) as ActionId[]) this.cds[k] = Math.max(0, (this.cds[k] ?? 0) - seconds);
  }

  /** The modifier aggregate this step (T-076). */
  get mods(): Mods {
    return this.host.mods?.() ?? hostMods(this.host);
  }

  /** The Rising Arc's reach (and the Third Cut's, which draws the same crescent): in front and up over the head. */
  arcBox(dir: number): Box {
    const p = this.body;
    const cx = p.x + p.w / 2;
    const b = RISING_ARC.box;
    return { x: dir > 0 ? cx - b.back : cx - b.forward, y: p.y - b.above, w: b.back + b.forward, h: b.height };
  }

  /** When a swing hits and ends (T-076): the Third Cut has its own timing. */
  static swingTimes(a: PlayerAttack): { start: number; end: number; done: number } {
    if (a.n === 3) return { start: TREE_FX.thirdCut.activeStart, end: TREE_FX.thirdCut.activeEnd, done: TREE_FX.thirdCut.doneAt };
    return { start: BLADE.activeStart, end: BLADE.activeEnd, done: BLADE.doneAt };
  }

  /** The blade's reach: exactly the drawn crescent (fx.slash spans 1-31px from the spine). */
  bladeBox(dir: number): Box {
    const p = this.body;
    const cx = p.x + p.w / 2;
    return {
      x: dir > 0 ? cx + BLADE.box.offsetX : cx - BLADE.box.leftOffsetX,
      y: p.y + BLADE.box.offsetY,
      w: BLADE.box.width,
      h: BLADE.box.height,
    };
  }

  /** Clears only afterimages on area build. */
  clearGhosts(): void {
    this.ghosts = [];
  }

  /** Clears in-flight attack, dash and skill on area entry (cooldowns, buffers, facing and anim carry over). */
  clearActionsOnEnter(): void {
    this.vault = 0;
    this.atk = null;
    this.dash = null;
    this.skill = null;
  }

  /** Clears in-flight attack, dash and skill when taking damage. */
  clearActionsOnHurt(): void {
    this.vault = 0;
    this.atk = null;
    this.dash = null;
    this.skill = null;
  }

  /** Clears an in-flight attack and skill (e.g. shove). */
  clearAttack(): void {
    this.atk = null;
    this.skill = null;
  }

  /** Clears in-flight attack, dash, skill, dash shield and the skill's cooldown on death or scripted defeat. */
  clearActionsOnDeath(): void {
    this.vault = 0;
    this.atk = null;
    this.dash = null;
    this.skill = null;
    this.cds = {};
    this.dashShield = 0;
  }

  /** Dashing, or travelling in a Phantom Step: shoves pass by. */
  get dashing(): boolean {
    return Boolean(this.dash) || this.phantomMoving;
  }

  /** In the travel of a Phantom Step. */
  get phantomMoving(): boolean {
    return this.skill?.id === 'phantom-step' && this.skill.t < (this.skill.travel ?? PHANTOM_STEP.duration);
  }

  /** In the charge of a Shield Bash (after the guard comes up, until the bash lands or the charge ends). */
  get bashCharging(): boolean {
    const s = this.skill;
    return s?.id === 'shield-bash' && !s.fired && s.t >= SHIELD_BASH.windup && s.t < SHIELD_BASH.chargeEnd;
  }

  /** How long the skill takes to finish (s). The bell's is its full hold and recovery; rung early, it ends sooner. */
  static skillDone(id: ActionId): number {
    if (isCast(id)) return TRACK.frames / TRACK.fps;
    switch (id) {
      case 'rising-arc':
        return RISING_ARC.doneAt;
      case 'phantom-step':
        return PHANTOM_STEP.duration;
      case 'ember-bolt':
        return EMBER_BOLT.doneAt;
      case 'shield-bash':
        return SHIELD_BASH.doneAt;
      case 'iron-gyre':
        return IRON_GYRE.doneAt;
      case 'lingering-shade':
        return LINGERING_SHADE.doneAt;
      case 'kindling-pillar':
        return KINDLING_PILLAR.windup;
      case 'warding-bell':
        return WARDING_BELL.holdEnd + WARDING_BELL.recovery;
    }
  }

  /** In Warding Bell's hold (T-077): after the shield is up, until it rings. */
  get bellHolding(): boolean {
    const s = this.skill;
    return s?.id === 'warding-bell' && s.t >= WARDING_BELL.windup && s.rungAt === undefined;
  }

  /** Advances cooldown, shield and input-buffer timers on scaled dt. */
  tickTimers(sdt: number): void {
    this.dashCd = Math.max(0, this.dashCd - sdt);
    this.dashShield = Math.max(0, this.dashShield - sdt);
    this.atkBuffer = Math.max(0, this.atkBuffer - sdt);
    this.dashBuffer = Math.max(0, this.dashBuffer - sdt);
    for (const k in this.cds) {
      const v = this.cds[k as ActionId]!;
      if (v > 0) this.cds[k as ActionId] = Math.max(0, v - sdt);
    }
    this.skillBuffer = Math.max(0, this.skillBuffer - sdt);
    this.skillBuffer2 = Math.max(0, this.skillBuffer2 - sdt);
    if (this.drawT > 0) this.drawT = Math.max(0, this.drawT - sdt);
  }

  /** The cooldown the skill `id` has now (T-076: the tree can change it; T-077: the abilities have their own). */
  cooldownOf(id: ActionId): number {
    if (this.host.mods) return this.mods.cooldown[id];
    return isAbilityId(id) ? ABILITIES[id].cooldown : SKILL_RULES.cooldown;
  }

  private startSkill(id: ActionId, dir: number, slot: 0 | 1): void {
    const p = this.body;
    const travel = id === 'phantom-step' ? (this.host.mods ? this.mods.phantomTravel : PHANTOM_STEP.duration) : undefined;
    this.skill = { power:this.host.mods?.().set?.power, id, slot, t: 0, dir, hit: new Set(), struck: false, fired: false, x0: p.x + p.w / 2, y0: p.y, travel };
    this.facing = dir;
    if (slot === 0) this.skillBuffer = 0;
    else this.skillBuffer2 = 0;
    this.cds[id] = this.cooldownOf(id);
    this.atk = null;
    this.host.onTriedSkill?.();
    if (id === 'phantom-step') {
      this.dodgeUsed = false;
      this.dashShield = (travel ?? PHANTOM_STEP.duration) + PHANTOM_STEP.shieldExtra;
      this.ghostT = 0;
      this.host.sfx('gust');
    } else if (id === 'rising-arc' || id === 'iron-gyre' || id === 'rift-cross' || id === 'crownfall') this.host.sfx('charge');
    else if (id === 'ember-bolt' || id === 'kindling-pillar' || id === 'ash-comet' || id === 'pyre-heart') this.host.sfx('kindle');
    else if (id === 'lingering-shade' || id === 'gale-snare' || id === 'echo-wing') this.host.sfx('gust');
    else this.host.sfx('guard');
  }

  private startAttack(): void {
    // A swing started while one is in flight continues the chain (T-076): 1, 2, then the Third Cut if learned.
    const prev = this.atk;
    const third = Boolean(this.host.mods) && this.mods.rules.has('third-cut');
    const n = !prev || prev.n === 3 || (prev.n ?? 1) === 2 && !third ? 1 : (prev.n ?? 1) + 1;
    this.atk = { t: 0, dir: this.facing, hit: new Set(), struck: false, n, drawn: this.drawT > 0 };
    this.drawT = 0;
    this.atkBuffer = 0;
    this.host.onTriedStrike();
    this.host.sfx('swing');
  }

  private startDash(dir: number): void {
    const p = this.body;
    this.dash = { t: 0, dir };
    this.facing = dir;
    this.dashBuffer = 0;
    this.host.onTriedDash();
    this.atk = null;
    // A dash cuts a Rising Arc or an Ember Bolt short (the cooldown is spent).
    this.skill = null;
    this.dodgeUsed = false;
    if (!p.grounded) {
      if (this.airDash) this.airDash = false;
      else this.airExtra = Math.max(0, this.airExtra - 1);
    }
    this.dashShield = DASH.duration + this.mods.dashShieldExtra;
    this.ghostT = 0;
    this.host.sfx('dash');
    if (p.grounded) this.host.dashBurst(p.x + p.w / 2 - dir * 6, p.y + p.h - 1);
  }

  /**
   * Buffers jump/attack/dash (after Game handles interaction), runs dash/run/stun
   * velocity, coyote/jump/jump-cut/apex gravity, tile collision, dash wall bounce
   * and landing effects. Zero per-frame allocations in the hot path.
   */
  stepMovement(
    sdt: number,
    map: TileMap,
    inp: PlayerInput,
    move: number,
    nearPresent: boolean,
    locked: boolean,
    stunned: boolean,
    dying: boolean,
    aim = 0,
  ): void {
    const p = this.body;
    if (!locked && !stunned) {
      if (inp.wasPressed('jump') || (inp.wasPressed('up') && !nearPresent)) this.buffer = PHYS.buffer;
      if (inp.wasPressed('attack')) this.atkBuffer = BLADE.buffer;
      if (inp.wasPressed('dash')) this.dashBuffer = DASH.buffer;
      // Warding Bell (T-077): its own slot pressed again in the hold rings it early, and buffers nothing.
      const bell = this.skill?.id === 'warding-bell' ? this.skill : null;
      for (const [action, slot] of [['skill', 0], ['skill2', 1]] as const) {
        if (!inp.wasPressed(action)) continue;
        if (bell && bell.slot === slot && this.bellHolding) {
          if (bell.t >= WARDING_BELL.earlyAfter) bell.ringNow = true;
        } else if (slot === 0) this.skillBuffer = SKILL_RULES.buffer;
        else this.skillBuffer2 = SLOT_RULES.buffer;
      }
    }
    const m = this.mods;
    if (p.grounded) {
      this.airDash = true;
      this.airExtra = m.airDashes - 1;
    }
    const canAct = !locked && !stunned;
    const skillId = this.host.skill?.();
    const skill2Id = this.host.skill2?.() ?? null;
    // The travelling skills (Phantom Step, Shield Bash) cannot be dashed out of; the planted ones can, Iron Gyre only
    // from its first pulse (T-077).
    const moving = this.phantomMoving || this.skill?.id === 'shield-bash' || (this.skill?.id === 'iron-gyre' && this.skill.t < IRON_GYRE.dashFrom);
    // One skill in flight at a time; a press of either slot waits in its buffer until the wanderer is free.
    const free = canAct && !this.skill && !this.dash;
    const direction = aim || move || this.facing;
    if (free && !this.atk && aim) this.facing = aim;
    if (canAct && aim && this.skill?.id === 'warding-bell') this.facing = this.skill.dir = aim;
    if (canAct && this.dashBuffer > 0 && !this.dash && !moving && this.dashCd <= 0 && (p.grounded || this.airDash || this.airExtra > 0)) this.startDash(move || this.facing);
    else if (free && skillId && this.skillBuffer > 0 && (this.cds[skillId] ?? 0) <= 0) this.startSkill(skillId, direction, 0);
    else if (free && skill2Id && this.skillBuffer2 > 0 && (this.cds[skill2Id] ?? 0) <= 0) this.startSkill(skill2Id, direction, 1);
    else if (canAct && this.atkBuffer > 0 && !this.dash && !this.skill && (!this.atk || this.atk.t >= BLADE.chainAt)) {
      this.facing = direction;
      this.startAttack();
    }

    // PHYS.run × relic × lean × tree, multiplied in the order the old inline checks used (T-076: measure stays exact).
    const hinder = this.host.hinder?.() ?? null;
    const free0 = PHYS.run * m.runRelic * m.runLean * m.runTree * m.runArmor;
    const run = hinder ? free0 * hinder.speed : free0;
    const grip = hinder?.slip && p.grounded ? 0.16 : 1;
    let vaultReady = false;
    if (p.grounded || !canAct || this.dash || this.skill || move * this.vault <= 0) this.vault = 0;
    else this.vault = move * Math.max(0, Math.abs(this.vault) - FLOW.vaultDecay * sdt);
    if (this.dash) {
      const d = this.dash;
      d.t += sdt;
      p.vx = d.dir * DASH.speed;
      p.vy = 0;
      this.ghostT -= sdt;
      if (this.ghostT <= 0) {
        this.ghostT = 0.028;
        this.ghosts.push({ key: `hero.dash.${Math.floor(d.t * 20) % 2}`, x: p.x + p.w / 2, y: p.y + p.h + 1, flip: d.dir < 0, life: 0.22 });
      }
      if (d.t >= DASH.duration) {
        this.dash = null;
        p.vx = d.dir * run;
        vaultReady = p.grounded && move === d.dir;
        this.dashCd = m.dashCooldown;
        this.drawT = TREE_FX.drawingCut.window;
      }
    } else if (this.phantomMoving) {
      const s = this.skill!;
      p.vx = s.dir * PHANTOM_STEP.speed;
      p.vy = 0;
      this.ghostT -= sdt;
      if (this.ghostT <= 0) {
        this.ghostT = 0.024;
        this.ghosts.push({ key: `hero.dash.${Math.floor(s.t * 20) % 2}`, x: p.x + p.w / 2, y: p.y + p.h + 1, flip: s.dir < 0, life: 0.3, tint: PHANTOM_TINT });
      }
    } else if (this.bashCharging) {
      p.vx = this.skill!.dir * SHIELD_BASH.speed;
    } else if (this.skill?.id === 'shield-bash' && !this.skill.fired && this.skill.t >= SHIELD_BASH.chargeEnd) {
      // A bash that meets nothing ends planted, feet set behind the guard.
      p.vx = 0;
    } else if (stunned || dying) {
      const dmp = PHYS.decel * sdt * PLAYER_MOVEMENT.stunDecelFactor;
      p.vx = Math.abs(p.vx) <= dmp ? 0 : p.vx - Math.sign(p.vx) * dmp;
    } else {
      const control = p.grounded ? 1 : PHYS.airControl;
      // Planting your feet to swing slows you down.
      const s = this.skill;
      // Iron Gyre spins at its pace in the air too (T-077).
      let cap = run + Math.abs(this.vault);
      if (s && (p.grounded || s.id === 'iron-gyre')) cap = run * skillRun(s);
      else if (this.atk && p.grounded) {
        // Recover stride on contact. A miss still commits to the entire swing.
        const { end, done } = PlayerController.swingTimes(this.atk);
        const recovery = this.atk.struck ? Math.max(0, Math.min(1, (this.atk.t - end) / (done - end))) : 0;
        cap = run * (PLAYER_MOVEMENT.attackSlowFactor + recovery * (1 - PLAYER_MOVEMENT.attackSlowFactor));
      }
      if (move !== 0) {
        // Brake only the old direction. Spend any remaining time accelerating normally.
        let drive = sdt;
        if (!s && !this.atk && move * p.vx < 0) {
          const brake = (p.grounded ? FLOW.turnBrake : FLOW.airTurnBrake) * grip;
          const stop = Math.abs(p.vx) / brake;
          p.vx = stop <= sdt ? 0 : p.vx + move * brake * sdt;
          drive = Math.max(0, sdt - stop);
        }
        p.vx += move * PHYS.accel * control * drive * grip;
        p.vx = Math.max(-cap, Math.min(cap, p.vx));
        if (!this.atk && !s) this.facing = direction;
        // Warding Bell (T-077): planted, but the wanderer can turn.
        else if (s?.id === 'warding-bell') this.facing = s.dir = direction;
      } else {
        const d = PHYS.decel * sdt * (p.grounded ? 1 : PLAYER_MOVEMENT.airDecelFactor) * grip;
        p.vx = Math.abs(p.vx) <= d ? 0 : p.vx - Math.sign(p.vx) * d;
      }
      if (Math.abs(p.vx) > cap) p.vx = Math.sign(p.vx) * Math.max(cap, Math.abs(p.vx) - PHYS.decel * sdt);
    }

    if (!this.dash && !this.phantomMoving) {
      this.coyote = p.grounded ? PHYS.coyote : Math.max(0, this.coyote - sdt);
      this.buffer = Math.max(0, this.buffer - sdt);
      if (this.buffer > 0 && p.grounded && inp.isDown('down') && !locked && !stunned && !this.skill && hinder?.jump !== 0 && onLedge(map, p)) {
        // Down + Jump on a ledge lets you through it (T-153): a nudge past its top, and the fall does the rest.
        p.y += 1.5;
        p.grounded = false;
        this.buffer = 0;
        this.coyote = 0;
      } else if (this.buffer > 0 && this.coyote > 0 && !locked && !stunned && !this.skill && hinder?.jump !== 0) {
        if (vaultReady) {
          this.vault = move * FLOW.vaultBoost;
          p.vx += this.vault;
          this.host.dashBurst(p.x + p.w / 2 - move * 6, p.y + p.h - 1);
        }
        p.vy = hinder ? -PHYS.jump * hinder.jump : -PHYS.jump;
        this.buffer = 0;
        this.coyote = 0;
        // A jump cancels the tail of a swing.
        if (this.atk && this.atk.t >= BLADE.activeEnd) this.atk = null;
        this.host.sfx('jump');
      }
      if (p.vy < -PHYS.jumpCut && !inp.isDown('jump') && !inp.isDown('up') && !stunned) p.vy = -PHYS.jumpCut;
      // Heavier fall and a brief float at the apex make jumps land crisply.
      const holding = inp.isDown('jump') || inp.isDown('up');
      const gravity =
        p.vy > 0
          ? PHYS.gravity * PLAYER_MOVEMENT.fallGravityMultiplier
          : Math.abs(p.vy) < PLAYER_MOVEMENT.apexVyThreshold && holding
            ? PHYS.gravity * PLAYER_MOVEMENT.apexGravityMultiplier
            : PHYS.gravity;
      p.vy = Math.min(PHYS.maxFall, p.vy + gravity * sdt);
      // Iron Gyre holds the fall while it spins (T-077).
      const sk = this.skill;
      if (sk?.id === 'iron-gyre' && sk.t >= IRON_GYRE.windup && sk.t < IRON_GYRE.activeEnd) p.vy = Math.min(p.vy, IRON_GYRE.fallCap);
    }

    const assist = canAct && !dying && !this.skill && p.vy < 0 ? FLOW.cornerAssist : 0;
    const landed = moveBody(p, sdt, map, assist);
    if (landed || p.vx === 0) this.vault = 0;
    if (this.dash && p.vx === 0) {
      // Dashed into a wall.
      this.dash = null;
      this.dashCd = DASH.wallBounceCooldown;
      this.drawT = TREE_FX.drawingCut.window;
    }
    // A wall ends a Phantom Step's travel or a Shield Bash's charge where it stands.
    if (this.skill && p.vx === 0) {
      if (this.phantomMoving) this.skill.t = this.skill.travel ?? PHANTOM_STEP.duration;
      else if (this.bashCharging) this.skill.t = SHIELD_BASH.chargeEnd;
    }
    if (landed) {
      this.host.sfx('land');
      this.host.landingDust(p.x + p.w / 2, p.y + p.h - 1);
    }
  }

  /** Advances an active swing timer and returns whether a swing is in flight. */
  advanceSwing(sdt: number): boolean {
    if (!this.atk) return false;
    this.atk.t += sdt;
    return true;
  }

  /** Advances a skill in flight and returns whether there is one. */
  advanceSkill(sdt: number): boolean {
    if (!this.skill) return false;
    this.skill.t += sdt;
    return true;
  }

  /** Ends a finished skill after ClassSkills.resolve() (the phantom's cut is resolved first). */
  finishSkillIfDone(): void {
    const s = this.skill;
    const done =
      s?.id === 'phantom-step'
        ? (s.travel ?? PHANTOM_STEP.duration)
        : s?.id === 'warding-bell'
          ? s.rungAt === undefined ? Infinity : s.rungAt + WARDING_BELL.recovery
          : s ? PlayerController.skillDone(s.id) : 0;
    if (!s || s.t < done || (s.id === 'phantom-step' && !s.fired)) return;
    // Out of a Phantom Step at a run, as out of a dash.
    if (s.id === 'phantom-step') {
      this.body.vx = Math.sign(this.body.vx) * Math.min(Math.abs(this.body.vx), PHYS.run);
      this.drawT = TREE_FX.drawingCut.window;
    }
    this.skill = null;
  }

  /** Ends a completed swing after PlayerCombat.resolveBlade() (keeps null guard if a hit cleared atk). */
  finishSwingIfDone(): void {
    if (this.atk && this.atk.t >= PlayerController.swingTimes(this.atk).done) this.atk = null;
  }

  /** Ages dash afterimages and compacts expired entries in place. */
  ageGhosts(sdt: number): void {
    const ghosts = this.ghosts;
    let write = 0;
    for (let i = 0; i < ghosts.length; i++) {
      const g = ghosts[i];
      g.life -= sdt;
      if (g.life > 0) ghosts[write++] = g;
    }
    ghosts.length = write;
  }

  /** Selects the hero animation frame (after foes, traps and pickups) and plays footstep audio. */
  updateAnimation(sdt: number, stunned: boolean, deadOrFallen: boolean, deathT: number, sitting: boolean): void {
    const p = this.body;
    const prevFrame = this.anim.frame;
    let name: string;
    if (deadOrFallen) name = 'death';
    else if (stunned) name = 'hurt';
    else if (this.dash || this.phantomMoving || this.bashCharging) name = 'dash';
    else if (this.atk || this.skill) name = 'attack';
    else if (sitting) name = 'sit';
    else name = !p.grounded ? (p.vy < 0 ? 'jump' : 'fall') : Math.abs(p.vx) > 8 ? 'walk' : 'idle';
    if (name !== this.anim.name) {
      this.anim.name = name;
      this.anim.frame = 0;
      this.anim.t = 0;
    }
    // The walk cycle advances with distance covered (its cadence is tuned to the base run
    // speed), so feet never skate while speeding up, slowing down or under Wanderer's Grace.
    this.anim.t += name === 'walk' ? (sdt * Math.abs(p.vx)) / PHYS.run : sdt;
    if (name === 'attack' && this.skill) this.anim.frame = skillPose(this.skill);
    else if (name === 'attack') {
      const w = PlayerController.swingTimes(this.atk!);
      const t = this.atk!.t;
      // The follow-through settles back towards guard over its second half.
      this.anim.frame = t < w.start ? 0 : t < w.end + 0.03 ? 1 : t < (w.end + 0.03 + w.done) / 2 ? 2 : 3;
    }
    else if (name === 'dash') this.anim.frame = this.dash ? Math.floor(this.dash.t * 20) % 2 : this.bashCharging ? 0 : Math.floor(this.skill!.t * 20) % 2;
    else if (name === 'death') this.anim.frame = Math.min(4, Math.floor(deathT / 0.14));
    else if (name === 'hurt') this.anim.frame = 0;
    else {
      // Eight strides to the run's 0.54 s, six breaths to the 1.68 s of standing: the old cycles, drawn finer (T-172).
      const rate = name === 'walk' ? 0.0675 : name === 'sit' ? 0.8 : name === 'idle' ? 0.28 : 0.11;
      const count = name === 'walk' ? 8 : name === 'idle' ? 6 : 2;
      if (this.anim.t > rate) {
        this.anim.t -= rate;
        this.anim.frame = (this.anim.frame + 1) % count;
      }
    }
    if (name === 'walk' && prevFrame !== this.anim.frame && (this.anim.frame === 1 || this.anim.frame === 5)) this.host.sfx('step');
  }

  /** Draws afterimages, the wanderer (blinking while untouchable, hurt tint) and the slash crescent. */
  draw(r: Renderer, camX: number, camY: number, px: number, py: number, blink: boolean, hurtTint: boolean): void {
    const p = this.body;
    for (const g of this.ghosts) r.drawFeet(g.key, g.x - camX, g.y - camY, g.flip, Math.max(0, Math.min(1, g.life / 0.22)) * 0.55, g.tint ?? '#8a71a8');
    const key = `hero.${this.anim.name}.${this.anim.frame}`;
    const heroX = px + p.w / 2 - camX;
    const heroY = py + p.h - camY + 1;
    r.drawFeet(key, heroX, heroY, this.facing < 0, blink ? 0.35 : 1);
    if (hurtTint) r.drawFeet(key, heroX, heroY, this.facing < 0, 0.7, '#c45a47');
    if (this.atk?.n === 3) {
      // The Third Cut (T-076): the Rising Arc's crescent played backwards (frames 2, 1, 0), a hammer coming down.
      const at = this.atk.t;
      const tc = TREE_FX.thirdCut;
      const f = at < tc.activeStart ? 2 : at < tc.activeEnd ? 1 : at < tc.doneAt - 0.06 ? 0 : -1;
      if (f >= 0) {
        const key = `fx.arc.${f}`;
        const b = RISING_ARC.sprite;
        const cx = px + p.w / 2;
        const x = this.atk.dir > 0 ? cx - b.back : cx + b.back - r.size(key)[2];
        r.draw(key, x - camX, py - b.above - camY, this.atk.dir < 0);
      }
    } else if (this.atk && this.atk.t >= BLADE.activeStart && this.atk.t < 0.21) {
      // The full crescent holds through the impact freeze so the hit reads.
      const at = this.atk.t;
      const f = at >= BLADE.activeEnd ? 2 : at >= 0.067 || this.atk.hit.size > 0 ? 1 : 0;
      const sy2 = py + p.h / 2 - 17 - camY;
      if (this.atk.dir > 0) r.draw(`fx.slash.${f}`, px + p.w / 2 - 1 - camX, sy2);
      else r.draw(`fx.slash.${f}`, px + p.w / 2 - 33 - camX, sy2, true);
    }
  }
}

/** The phantom's afterimages and lingering echo (pale teal). */
export const PHANTOM_TINT = '#8fd6c8';

/** The attack frame a planted skill shows: drawn back in the wind-up, the blow, then the follow-through. */
function skillPose(s: PlayerSkill): number {
  if (s.id === 'rising-arc') return s.t < RISING_ARC.windup ? 0 : s.t < RISING_ARC.activeEnd ? 1 : 2;
  if (s.id === 'ember-bolt') return s.t < EMBER_BOLT.windup ? 0 : s.t < EMBER_BOLT.windup + 0.06 ? 1 : 2;
  if (s.id === 'shield-bash') return s.t < SHIELD_BASH.windup ? 0 : 2;
  // T-077: the gyre's blade low behind, then out through the spin; the pillar and the shade called with the hand; the
  // bell's shield raised.
  if (s.id === 'iron-gyre') return s.t < IRON_GYRE.windup ? 0 : s.t < IRON_GYRE.activeEnd ? 1 : 2;
  if (s.id === 'kindling-pillar') return s.t < KINDLING_PILLAR.windup * 0.6 ? 0 : 2;
  if (s.id === 'lingering-shade') return s.t < LINGERING_SHADE.windup ? 0 : 2;
  if (isCast(s.id)) return castFrame(s.t) < TRACK.release ? 0 : castFrame(s.t) <= CASTS[s.id].last ? 1 : 2;
  if (s.id === 'warding-bell') return s.t < WARDING_BELL.windup ? 0 : 2;
  return 1;
}

/** Run speed while a skill is in flight on the ground, as a share of the run (ratio; 0 is planted). */
function skillRun(s: PlayerSkill): number {
  switch (s.id) {
    case 'rising-arc':
      return RISING_ARC.plantedSlow;
    case 'ember-bolt':
      return EMBER_BOLT.plantedSlow;
    case 'iron-gyre':
      return s.t < IRON_GYRE.windup ? 0 : s.t < IRON_GYRE.activeEnd ? IRON_GYRE.spinRun : IRON_GYRE.recoveryRun;
    case 'lingering-shade':
      return LINGERING_SHADE.castRun;
    default:
      return 0;
  }
}

/** Whether the body stands on a one-way ledge alone: nothing solid under either foot (T-153). */
export function onLedge(map: TileMap, b: Body): boolean {
  const row = Math.floor((b.y + b.h + 1) / map.size);
  const cells = [map.cell(Math.floor((b.x + 0.25) / map.size), row), map.cell(Math.floor((b.x + b.w - 0.25) / map.size), row)];
  return cells.includes(Cell.OneWay) && !cells.includes(Cell.Solid);
}
