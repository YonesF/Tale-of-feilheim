/**
 * Player controller (T-006, D-026): owns the player's movement, jump, dash,
 * swing, afterimage and animation state behind a narrow, Node-safe interface.
 * No browser globals at import time; side effects go through PlayerHost.
 */
import type { Action, Renderer } from '../engine/core.ts';
import { moveBody, PHYS, type Body, type TileMap } from '../engine/physics.ts';
import { BLADE, DASH, PLAYER_MOVEMENT } from '../data/player.ts';
import { BLESSINGS, RELICS } from '../data/relics.ts';
import type { Box } from '../combat/types.ts';
import type { ClassLean } from '../data/looks.ts';
import type { Sfx } from '../../scripts/sound.ts';

export interface PlayerAttack {
  t: number;
  dir: number;
  hit: Set<object>;
  struck: boolean;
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
  anim: PlayerAnim = { name: 'idle', frame: 0, t: 0 };
  ghosts: PlayerGhost[] = [];
  ghostT = 0;

  constructor(body: Body, host: PlayerHost) {
    this.body = body;
    this.host = host;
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

  /** Clears in-flight attack and dash on area entry (cooldowns, buffers, facing and anim carry over). */
  clearActionsOnEnter(): void {
    this.atk = null;
    this.dash = null;
  }

  /** Clears in-flight attack and dash when taking damage. */
  clearActionsOnHurt(): void {
    this.atk = null;
    this.dash = null;
  }

  /** Clears only an in-flight attack (e.g. shove). */
  clearAttack(): void {
    this.atk = null;
  }

  /** Clears in-flight attack, dash and dash shield on death or scripted defeat. */
  clearActionsOnDeath(): void {
    this.atk = null;
    this.dash = null;
    this.dashShield = 0;
  }

  /** Advances cooldown, shield and input-buffer timers on scaled dt. */
  tickTimers(sdt: number): void {
    this.dashCd = Math.max(0, this.dashCd - sdt);
    this.dashShield = Math.max(0, this.dashShield - sdt);
    this.atkBuffer = Math.max(0, this.atkBuffer - sdt);
    this.dashBuffer = Math.max(0, this.dashBuffer - sdt);
  }

  private startAttack(): void {
    this.atk = { t: 0, dir: this.facing, hit: new Set(), struck: false };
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
    if (!p.grounded) this.airDash = false;
    this.dashShield = DASH.duration + (this.host.hasRelic('phantom-sigil') ? RELICS['phantom-sigil'].dashShieldExtra : DASH.shieldExtra);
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
  ): void {
    const p = this.body;
    if (!locked && !stunned) {
      if (inp.wasPressed('jump') || (inp.wasPressed('up') && !nearPresent)) this.buffer = PHYS.buffer;
      if (inp.wasPressed('attack')) this.atkBuffer = BLADE.buffer;
      if (inp.wasPressed('dash')) this.dashBuffer = DASH.buffer;
    }
    if (p.grounded) this.airDash = true;
    const canAct = !locked && !stunned;
    if (canAct && this.dashBuffer > 0 && !this.dash && this.dashCd <= 0 && (p.grounded || this.airDash)) this.startDash(move || this.facing);
    else if (canAct && this.atkBuffer > 0 && !this.dash && (!this.atk || this.atk.t >= BLADE.chainAt)) {
      if (move) this.facing = move;
      this.startAttack();
    }

    const lean = this.host.lean?.();
    const run = PHYS.run * (this.host.hasRelic('wanderers-grace') ? RELICS['wanderers-grace'].runMultiplier : 1) * (lean?.runScale ?? 1);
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
        this.dashCd =
          (this.host.hasRelic('phantom-sigil') ? RELICS['phantom-sigil'].dashCooldown : DASH.cooldown) *
          (this.host.hasWindBlessing() ? BLESSINGS.wind.dashCooldownMultiplier : 1) *
          (lean?.dashCooldownScale ?? 1);
      }
    } else if (stunned || dying) {
      const dmp = PHYS.decel * sdt * PLAYER_MOVEMENT.stunDecelFactor;
      p.vx = Math.abs(p.vx) <= dmp ? 0 : p.vx - Math.sign(p.vx) * dmp;
    } else {
      const control = p.grounded ? 1 : PHYS.airControl;
      // Planting your feet to swing slows you down.
      const cap = this.atk && p.grounded && this.atk.t < BLADE.doneAt ? run * PLAYER_MOVEMENT.attackSlowFactor : run;
      if (move !== 0) {
        p.vx += move * PHYS.accel * control * sdt;
        p.vx = Math.max(-cap, Math.min(cap, p.vx));
        if (!this.atk) this.facing = move;
      } else {
        const d = PHYS.decel * sdt * (p.grounded ? 1 : PLAYER_MOVEMENT.airDecelFactor);
        p.vx = Math.abs(p.vx) <= d ? 0 : p.vx - Math.sign(p.vx) * d;
      }
      if (Math.abs(p.vx) > cap) p.vx = Math.sign(p.vx) * Math.max(cap, Math.abs(p.vx) - PHYS.decel * sdt);
    }

    if (!this.dash) {
      this.coyote = p.grounded ? PHYS.coyote : Math.max(0, this.coyote - sdt);
      this.buffer = Math.max(0, this.buffer - sdt);
      if (this.buffer > 0 && this.coyote > 0 && !locked && !stunned) {
        p.vy = -PHYS.jump;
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
    }

    const landed = moveBody(p, sdt, map);
    if (this.dash && p.vx === 0) {
      // Dashed into a wall.
      this.dash = null;
      this.dashCd = DASH.wallBounceCooldown;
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

  /** Ends a completed swing after PlayerCombat.resolveBlade() (keeps null guard if a hit cleared atk). */
  finishSwingIfDone(): void {
    if (this.atk && this.atk.t >= BLADE.doneAt) this.atk = null;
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
    else if (this.dash) name = 'dash';
    else if (this.atk) name = 'attack';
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
    if (name === 'attack') this.anim.frame = this.atk!.t < BLADE.activeStart ? 0 : this.atk!.t < BLADE.activeEnd + 0.03 ? 1 : 2;
    else if (name === 'dash') this.anim.frame = Math.floor(this.dash!.t * 20) % 2;
    else if (name === 'death') this.anim.frame = deathT < 0.25 ? 0 : deathT < 0.5 ? 1 : 2;
    else if (name === 'hurt') this.anim.frame = 0;
    else {
      const rate = name === 'walk' ? 0.09 : name === 'sit' ? 0.8 : 0.42;
      const count = name === 'walk' ? 6 : name === 'idle' ? 4 : name === 'sit' ? 2 : 1;
      if (this.anim.t > rate) {
        this.anim.t -= rate;
        this.anim.frame = (this.anim.frame + 1) % count;
      }
    }
    if (name === 'walk' && prevFrame !== this.anim.frame && (this.anim.frame === 1 || this.anim.frame === 4)) this.host.sfx('step');
  }

  /** Draws afterimages, the wanderer (blinking while untouchable, hurt tint) and the slash crescent. */
  draw(r: Renderer, camX: number, camY: number, px: number, py: number, blink: boolean, hurtTint: boolean): void {
    const p = this.body;
    for (const g of this.ghosts) r.drawFeet(g.key, g.x - camX, g.y - camY, g.flip, Math.max(0, g.life / 0.22) * 0.55, '#8a71a8');
    const key = `hero.${this.anim.name}.${this.anim.frame}`;
    const heroX = px + p.w / 2 - camX;
    const heroY = py + p.h - camY + 1;
    r.drawFeet(key, heroX, heroY, this.facing < 0, blink ? 0.35 : 1);
    if (hurtTint) r.drawFeet(key, heroX, heroY, this.facing < 0, 0.7, '#c45a47');
    if (this.atk && this.atk.t >= BLADE.activeStart && this.atk.t < 0.21) {
      // The full crescent holds through the impact freeze so the hit reads.
      const at = this.atk.t;
      const f = at >= BLADE.activeEnd ? 2 : at >= 0.067 || this.atk.hit.size > 0 ? 1 : 0;
      const sy2 = py + p.h / 2 - 17 - camY;
      if (this.atk.dir > 0) r.draw(`fx.slash.${f}`, px + p.w / 2 - 1 - camX, sy2);
      else r.draw(`fx.slash.${f}`, px + p.w / 2 - 33 - camX, sy2, true);
    }
  }
}
