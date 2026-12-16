/**
 * Balance measurement and regression script (T-004).
 * Measures movement, jump, blade timing/damage, dash (with/without relics and
 * blessings), health/invulnerability/knockback/shove, foe & boss hits-to-kill
 * (base and Bloodstone), attack timings, and soul/flask drops in Node and via
 * the browser `window.__game` harness.
 *
 * Usage:
 *   npm run measure              # compare live measurements against tests/balance-baseline.json
 *   npm run measure -- --update  # capture a new baseline JSON
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { Cell, type Body, type TileMap } from '../src/game/engine/physics.ts';
import type { World } from '../src/game/combat/types.ts';
import type { Rng } from '../src/game/engine/rng.ts';
import { Crow, Dummy, Guardian, Skeleton } from '../src/game/combat/foes.ts';
import { DawnArcher, GildedChampion, RoyalSentinel, RoyalSwordsman } from '../src/game/aurelheim/foes.ts';
import {
  ALDRIC_FINAL_HP,
  ALDRIC_MAX_HP,
  ALDRIC_PATIENCE,
  ALDRIC_PHASE2_HP,
  KingAldric,
} from '../src/game/aurelheim/aldric.ts';
import { beginFromTitle, withBrowserSession } from './lib/cdp.ts';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const BASELINE_PATH = join(ROOT, 'tests', 'balance-baseline.json');
const DT = 1 / 60;
const T = 16;

function withRandom<TResult>(value: number, fn: () => TResult): TResult {
  const orig = Math.random;
  Math.random = () => value;
  try {
    return fn();
  } finally {
    Math.random = orig;
  }
}

/** Flat open arena with solid walls at columns 0 and 59 and solid floor at row 12. */
function flatMap(): TileMap {
  const cols = 60;
  const rows = 15;
  return {
    cols,
    rows,
    size: T,
    cell(c: number, r: number): Cell {
      if (c <= 0 || c >= cols - 1 || r >= 12) return Cell.Solid;
      return Cell.Air;
    },
  };
}

interface ProbeWorld extends World {
  time: number;
  drops: Array<{ souls: number; flaskChance: number }>;
  projectiles: Array<{ kind: string; vx: number; vy: number; damage?: number }>;
}

/** Gameplay draws in these probes follow the Math.random stubs around them (T-011). */
const MATH_RNG: Rng = { next: () => Math.random() };

function makeWorld(playerX = 200): ProbeWorld {
  const map = flatMap();
  const floorY = 12 * T;
  const player: Body = { x: playerX - 5, y: floorY - 22, w: 10, h: 22, vx: 0, vy: 0, grounded: true };
  const at = (x: number, y: number): Cell => {
    const c = Math.floor(x / T);
    const r = Math.floor(y / T);
    if (c < 0 || c >= map.cols || r >= map.rows) return Cell.Solid;
    if (r < 0) return Cell.Air;
    return map.cell(c, r);
  };
  const drops: Array<{ souls: number; flaskChance: number }> = [];
  const projectiles: Array<{ kind: string; vx: number; vy: number; damage?: number }> = [];
  return {
    time: 0,
    map,
    player,
    reduced: false,
    playerActive: true,
    rng: MATH_RNG,
    solidAt: (x, y) => at(x, y) === Cell.Solid,
    groundAt: (x, y) => at(x, y) !== Cell.Air,
    hurtPlayer: () => {},
    shove: () => {},
    burst: () => {},
    shake: () => {},
    stop: () => {},
    sfx: () => {},
    drop: (_x, _y, souls, flaskChance) => void drops.push({ souls, flaskChance }),
    shock: () => {},
    spawnProjectile: (p) => void projectiles.push(p),
    spawnBeam: () => {},
    spawnRune: () => {},
    spawnSlash: () => {},
    bark: () => {},
    drops,
    projectiles,
  };
}

function measureNode(): Record<string, unknown> {
  const floorY = 12 * T;

  // ── Skeleton ──
  const killSkeleton = (dmg: number, randVal: number) =>
    withRandom(randVal, () => {
      const w = makeWorld(400);
      const f = new Skeleton(320, floorY, MATH_RNG, false);
      let hits = 0;
      while (!f.dead && hits < 100) {
        if (f.hit(dmg, 1, w)) hits++;
      }
      return { hits, drop: w.drops[0] };
    });
  const skelBaseMin = killSkeleton(1, 0);
  const skelBaseMax = killSkeleton(1, 0.999999);
  const skelBlood = killSkeleton(2, 0);

  const skelTimings = withRandom(0, () => {
    const w = makeWorld(340);
    const f = new Skeleton(320, floorY, MATH_RNG, true);
    f.update(DT, w); // wakes to rise
    let riseHittableFrames = 0;
    let riseFrames = 1;
    while (f.state === 'rise' && riseFrames < 200) {
      if (riseHittableFrames === 0 && f.hurtbox() !== null) riseHittableFrames = riseFrames;
      f.update(DT, w);
      riseFrames++;
    }
    const fPatrol = new Skeleton(320, floorY, MATH_RNG, false);
    const wFar = makeWorld(800);
    const pStartX = fPatrol.x;
    fPatrol.update(DT, wFar);
    const patrolSpeed = Math.abs(fPatrol.x - pStartX) / DT;

    const fChase = new Skeleton(320, floorY, MATH_RNG, false);
    const wMid = makeWorld(400);
    fChase.update(DT, wMid); // patrol -> chase
    const cStartX = fChase.x;
    fChase.update(DT, wMid);
    const chaseSpeed = Math.abs(fChase.x - cStartX) / DT;

    const fAtk = new Skeleton(320, floorY, MATH_RNG, false);
    const wNear = makeWorld(336);
    fAtk.update(DT, wNear); // patrol -> chase
    fAtk.update(DT, wNear); // chase -> windup
    let windupFrames = 0;
    while (fAtk.state === 'windup' && windupFrames < 200) {
      fAtk.update(DT, wNear);
      windupFrames++;
    }
    let strikeActiveFrames = 0;
    let strikeTotalFrames = 0;
    let lungeVx = 0;
    while (fAtk.state === 'strike' && strikeTotalFrames < 200) {
      const before = fAtk.x;
      if (fAtk.attackBox() !== null) strikeActiveFrames++;
      fAtk.update(DT, wNear);
      if (strikeTotalFrames === 0) lungeVx = Math.abs(fAtk.x - before) / DT;
      strikeTotalFrames++;
    }
    let recoverFrames = 0;
    while (fAtk.state === 'recover' && recoverFrames < 200) {
      fAtk.update(DT, wNear);
      recoverFrames++;
    }
    return {
      riseHittableFrames,
      riseFrames,
      windupFrames,
      strikeActiveFrames,
      strikeTotalFrames,
      recoverFrames,
      patrolSpeed,
      chaseSpeed,
      lungeVx,
    };
  });

  // ── Crow ──
  const killCrow = (dmg: number, randVal: number) =>
    withRandom(randVal, () => {
      const w = makeWorld(400);
      const f = new Crow(320, 96, MATH_RNG, 200, 440);
      let hits = 0;
      while (!f.dead && hits < 100) {
        if (f.hit(dmg, 1, w)) hits++;
      }
      return { hits, drop: w.drops[0] };
    });
  const crowBaseMin = killCrow(1, 0);
  const crowBaseMax = killCrow(1, 0.999999);
  const crowBlood = killCrow(2, 0);

  const crowTimings = withRandom(0, () => {
    const w = makeWorld(320);
    const f = new Crow(320, 120, MATH_RNG, 200, 440);
    f.state = 'telegraph';
    f.t = 0;
    let telegraphFrames = 0;
    while (f.state === 'telegraph' && telegraphFrames < 200) {
      f.update(DT, w);
      telegraphFrames++;
    }
    const bx = f.x;
    const by = f.y;
    f.update(DT, w);
    const diveSpeed = Math.hypot(f.x - bx, f.y - by) / DT;
    return { telegraphFrames, diveSpeed };
  });

  const crowCycle = withRandom(0, () => {
    const w = makeWorld(320);
    const f = new Crow(320, 120, MATH_RNG, 200, 440);
    const step = () => {
      w.time += DT;
      f.update(DT, w);
    };
    step(); // perch -> takeoff
    let takeoffFrames = 0;
    while (f.state === 'takeoff' && takeoffFrames < 200) {
      step();
      takeoffFrames++;
    }
    let hoverFrames = 0;
    while (f.state === 'hover' && hoverFrames < 300) {
      step();
      hoverFrames++;
    }
    let cycleTelegraphFrames = 0;
    while (f.state === 'telegraph' && cycleTelegraphFrames < 200) {
      step();
      cycleTelegraphFrames++;
    }
    let diveFrames = 0;
    let diveActiveFrames = 0;
    while (f.state === 'dive' && diveFrames < 200) {
      if (f.attackBox() !== null) diveActiveFrames++;
      step();
      diveFrames++;
    }
    let recoverFrames = 0;
    while (f.state === 'recover' && recoverFrames < 200) {
      step();
      recoverFrames++;
    }
    let postRecoverHoverFrames = 0;
    while (f.state === 'hover' && postRecoverHoverFrames < 300) {
      step();
      postRecoverHoverFrames++;
    }
    return {
      takeoffFrames,
      hoverFrames,
      cycleTelegraphFrames,
      diveFrames,
      diveActiveFrames,
      recoverFrames,
      postRecoverHoverFrames,
    };
  });

  // ── Forgotten Guardian ──
  const killGuardian = (dmg: number) =>
    withRandom(0, () => {
      const w = makeWorld(300);
      const g = new Guardian(400, floorY, MATH_RNG, false);
      g.wake();
      for (let i = 0; i < 100 && g.state === 'rise'; i++) g.update(DT, w);
      let hits = 0;
      let phase2AtHp: number | null = null;
      while (!g.dead && hits < 200) {
        if (g.state === 'roar') {
          g.update(DT, w);
          continue;
        }
        if (g.hit(dmg, 1, w)) {
          hits++;
          if (g.phase2 && phase2AtHp === null) phase2AtHp = g.hp;
        }
      }
      return { maxHp: g.maxHp, hits, phase2AtHp, drop: w.drops[0] };
    });
  const guardBase = killGuardian(1);
  const guardBlood = killGuardian(2);

  const guardTimings = withRandom(0, () => {
    const measurePhase = (phase2: boolean) => {
      const w = makeWorld(300);
      const g = new Guardian(400, floorY, MATH_RNG, false);
      g.phase2 = phase2;
      g.state = 'slamWind';
      g.t = 0;
      let slamWindFrames = 0;
      while (g.state === 'slamWind' && slamWindFrames < 200) {
        g.update(DT, w);
        slamWindFrames++;
      }
      const slamDamage = g.damage;

      const gCh = new Guardian(400, floorY, MATH_RNG, false);
      gCh.phase2 = phase2;
      gCh.facing = 1;
      gCh.state = 'chargeWind';
      gCh.t = 0;
      let chargeWindFrames = 0;
      while (gCh.state === 'chargeWind' && chargeWindFrames < 200) {
        gCh.update(DT, w);
        chargeWindFrames++;
      }
      const before = gCh.x;
      gCh.update(DT, w);
      const chargeVx = Math.abs(gCh.x - before) / DT;
      const chargeDamage = gCh.damage;

      let staggerFrames = 0;
      if (!phase2) {
        gCh.state = 'stagger';
        gCh.t = 0;
        while (gCh.state === 'stagger' && staggerFrames < 200) {
          gCh.update(DT, w);
          staggerFrames++;
        }
      }

      const gSw = new Guardian(400, floorY, MATH_RNG, false);
      gSw.state = 'sweepWind';
      gSw.t = 0;
      while (gSw.state === 'sweepWind') gSw.update(DT, w);
      const sweepDamage = gSw.damage;

      return { slamWindFrames, slamDamage, chargeWindFrames, chargeVx, chargeDamage, sweepDamage, staggerFrames };
    };
    const p1 = measurePhase(false);
    const p2 = measurePhase(true);
    return {
      sweepDamage: p1.sweepDamage,
      slamDamage: p1.slamDamage,
      chargeDamage: p1.chargeDamage,
      slamWindP1Frames: p1.slamWindFrames,
      slamWindP2Frames: p2.slamWindFrames,
      chargeWindP1Frames: p1.chargeWindFrames,
      chargeWindP2Frames: p2.chargeWindFrames,
      chargeVxP1: p1.chargeVx,
      chargeVxP2: p2.chargeVx,
      staggerFrames: p1.staggerFrames,
    };
  });

  // ── Training dummy ──
  const dummy = new Dummy(320, floorY, MATH_RNG);
  const wDummy = makeWorld(300);
  const dummyHit1 = dummy.hit(1, 1, wDummy);
  const dummyHit2 = dummy.hit(2, 1, wDummy);

  // ── Aurelheim: Royal Swordsman ──
  const killRsword = (dmg: number) =>
    withRandom(0, () => {
      const w = makeWorld(400);
      const f = new RoyalSwordsman(320, floorY, MATH_RNG);
      let hits = 0;
      while (!f.dead && hits < 100) {
        if (f.hit(dmg, f.facing, w)) hits++;
      }
      return { maxHp: f.maxHp, damage: f.damage, hits, drop: w.drops[0] };
    });
  const rswordBase = killRsword(1);
  const rswordBlood = killRsword(2);
  const rswordCycle = withRandom(0, () => {
    const fPatrol = new RoyalSwordsman(320, floorY, MATH_RNG);
    const wFar = makeWorld(800);
    const pStartX = fPatrol.x;
    fPatrol.update(DT, wFar);
    const patrolSpeed = Math.abs(fPatrol.x - pStartX) / DT;

    const fApproach = new RoyalSwordsman(320, floorY, MATH_RNG);
    const wMid = makeWorld(400);
    fApproach.update(DT, wMid); // patrol -> approach
    const aStartX = fApproach.x;
    fApproach.update(DT, wMid);
    const approachSpeed = Math.abs(fApproach.x - aStartX) / DT;

    const f = new RoyalSwordsman(320, floorY, MATH_RNG);
    const wNear = makeWorld(340);
    f.update(DT, wNear); // patrol -> approach
    f.update(DT, wNear); // approach -> windup
    let windupFrames = 0;
    while (f.state === 'windup' && windupFrames < 200) {
      f.update(DT, wNear);
      windupFrames++;
    }
    let strikeActiveFrames = 0;
    let strikeTotalFrames = 0;
    let lungeVx = 0;
    while (f.state === 'strike' && strikeTotalFrames < 200) {
      const before = f.x;
      if (f.attackBox() !== null) strikeActiveFrames++;
      f.update(DT, wNear);
      if (strikeTotalFrames === 0) lungeVx = Math.abs(f.x - before) / DT;
      strikeTotalFrames++;
    }
    let recoverFrames = 0;
    while (f.state === 'recover' && recoverFrames < 200) {
      f.update(DT, wNear);
      recoverFrames++;
    }
    return { patrolSpeed, approachSpeed, windupFrames, strikeActiveFrames, strikeTotalFrames, lungeVx, recoverFrames };
  });

  // ── Aurelheim: Royal Sentinel ──
  const killRsent = (dmg: number) =>
    withRandom(0, () => {
      const w = makeWorld(400);
      const f = new RoyalSentinel(320, floorY, MATH_RNG);
      const blocksFrontal = !f.hit(1, -f.facing, w);
      f.state = 'march';
      f.t = 0;
      let hits = 0;
      while (!f.dead && hits < 100) {
        if (f.hit(dmg, f.facing, w)) hits++;
      }
      return { maxHp: f.maxHp, damage: f.damage, blocksFrontal, hits, drop: w.drops[0] };
    });
  const rsentBase = killRsent(1);
  const rsentBlood = killRsent(2);
  const rsentCycle = withRandom(0, () => {
    const fPatrol = new RoyalSentinel(320, floorY, MATH_RNG);
    const wFar = makeWorld(800);
    const pStartX = fPatrol.x;
    fPatrol.update(DT, wFar);
    const patrolSpeed = Math.abs(fPatrol.x - pStartX) / DT;

    const fMarch = new RoyalSentinel(320, floorY, MATH_RNG);
    const wMid = makeWorld(400);
    fMarch.update(DT, wMid); // patrol -> march
    const mStartX = fMarch.x;
    fMarch.update(DT, wMid);
    const marchSpeed = Math.abs(fMarch.x - mStartX) / DT;

    const f = new RoyalSentinel(320, floorY, MATH_RNG);
    const wNear = makeWorld(344);
    f.update(DT, wNear); // patrol -> march
    f.update(DT, wNear); // march -> windup
    let windupFrames = 0;
    while (f.state === 'windup' && windupFrames < 200) {
      f.update(DT, wNear);
      windupFrames++;
    }
    let bashActiveFrames = 0;
    let bashTotalFrames = 0;
    let lungeVx = 0;
    while (f.state === 'bash' && bashTotalFrames < 200) {
      const before = f.x;
      if (f.attackBox() !== null) bashActiveFrames++;
      f.update(DT, wNear);
      if (bashTotalFrames === 0) lungeVx = Math.abs(f.x - before) / DT;
      bashTotalFrames++;
    }
    let recoverFrames = 0;
    while (f.state === 'recover' && recoverFrames < 200) {
      f.update(DT, wNear);
      recoverFrames++;
    }
    return { patrolSpeed, marchSpeed, windupFrames, bashActiveFrames, bashTotalFrames, lungeVx, recoverFrames };
  });

  // ── Aurelheim: Dawn Archer ──
  const killRarch = (dmg: number) =>
    withRandom(0, () => {
      const w = makeWorld(400);
      const f = new DawnArcher(320, floorY, MATH_RNG);
      let hits = 0;
      while (!f.dead && hits < 100) {
        if (f.hit(dmg, 1, w)) hits++;
      }
      return { maxHp: f.maxHp, damage: f.damage, hits, drop: w.drops[0] };
    });
  const rarchBase = killRarch(1);
  const rarchBlood = killRarch(2);
  const rarchShot = withRandom(0, () => {
    const w = makeWorld(460);
    const f = new DawnArcher(320, floorY, MATH_RNG);
    f.state = 'draw';
    f.t = 0;
    let drawFrames = 0;
    while (f.state === 'draw' && drawFrames < 200) {
      f.update(DT, w);
      drawFrames++;
    }
    const proj = w.projectiles[0];
    return {
      drawFrames,
      arrowSpeed: Math.hypot(proj.vx, proj.vy),
      arrowDamage: proj.damage ?? 1,
    };
  });
  const rarchCycle = withRandom(0, () => {
    const w = makeWorld(460);
    const f = new DawnArcher(320, floorY, MATH_RNG);
    let initialCooldownFrames = 0;
    while (f.state === 'watch' && initialCooldownFrames < 200) {
      f.update(DT, w);
      initialCooldownFrames++;
    }
    let cycleDrawFrames = 0;
    while (f.state === 'draw' && cycleDrawFrames < 200) {
      f.update(DT, w);
      cycleDrawFrames++;
    }
    let recoverFrames = 0;
    while (f.state === 'recover' && recoverFrames < 200) {
      f.update(DT, w);
      recoverFrames++;
    }
    let postShotCooldownFrames = 0;
    while (f.state === 'watch' && postShotCooldownFrames < 200) {
      f.update(DT, w);
      postShotCooldownFrames++;
    }

    const wClose = makeWorld(350);
    const fStep = new DawnArcher(320, floorY, MATH_RNG);
    fStep.update(DT, wClose); // watch -> backstep
    let backstepFrames = 0;
    let backstepSpeed = 0;
    while (fStep.state === 'backstep' && backstepFrames < 200) {
      const before = fStep.x;
      fStep.update(DT, wClose);
      if (backstepFrames === 0) backstepSpeed = Math.abs(fStep.x - before) / DT;
      backstepFrames++;
    }
    return {
      initialCooldownFrames,
      cycleDrawFrames,
      recoverFrames,
      postShotCooldownFrames,
      backstepFrames,
      backstepSpeed,
    };
  });

  // ── Aurelheim: Gilded Champion ──
  const killRchamp = (dmg: number) =>
    withRandom(0, () => {
      const w = makeWorld(400);
      const f = new GildedChampion(320, floorY, MATH_RNG);
      let hits = 0;
      while (!f.dead && hits < 100) {
        if (f.hit(dmg, f.facing, w)) hits++;
      }
      return { maxHp: f.maxHp, damage: f.damage, hits, drop: w.drops[0] };
    });
  const rchampBase = killRchamp(1);
  const rchampBlood = killRchamp(2);
  const rchampCycle = withRandom(0, () => {
    const fPatrol = new GildedChampion(320, floorY, MATH_RNG);
    const wFar = makeWorld(800);
    const pStartX = fPatrol.x;
    fPatrol.update(DT, wFar);
    const patrolSpeed = Math.abs(fPatrol.x - pStartX) / DT;

    const fEngage = new GildedChampion(320, floorY, MATH_RNG);
    const wMid = makeWorld(400);
    fEngage.update(DT, wMid); // patrol -> engage
    const eStartX = fEngage.x;
    fEngage.update(DT, wMid);
    const engageSpeed = Math.abs(fEngage.x - eStartX) / DT;

    const f = new GildedChampion(320, floorY, MATH_RNG);
    const wNear = makeWorld(350);
    f.update(DT, wNear); // patrol -> engage
    f.update(DT, wNear); // engage -> windup
    let windupFrames = 0;
    while (f.state === 'windup' && windupFrames < 200) {
      f.update(DT, wNear);
      windupFrames++;
    }
    let slash1ActiveFrames = 0;
    let slash1TotalFrames = 0;
    let slash1LungeVx = 0;
    while (f.state === 'slash1' && slash1TotalFrames < 200) {
      const before = f.x;
      if (f.attackBox() !== null) slash1ActiveFrames++;
      f.update(DT, wNear);
      if (slash1TotalFrames === 0) slash1LungeVx = Math.abs(f.x - before) / DT;
      slash1TotalFrames++;
    }
    let comboPauseFrames = 0;
    while (f.state === 'comboPause' && comboPauseFrames < 200) {
      f.update(DT, wNear);
      comboPauseFrames++;
    }
    let slash2ActiveFrames = 0;
    let slash2TotalFrames = 0;
    let slash2LungeVx = 0;
    while (f.state === 'slash2' && slash2TotalFrames < 200) {
      const before = f.x;
      if (f.attackBox() !== null) slash2ActiveFrames++;
      f.update(DT, wNear);
      if (slash2TotalFrames === 0) slash2LungeVx = Math.abs(f.x - before) / DT;
      slash2TotalFrames++;
    }
    let recoverFrames = 0;
    while (f.state === 'recover' && recoverFrames < 200) {
      f.update(DT, wNear);
      recoverFrames++;
    }
    return {
      patrolSpeed,
      engageSpeed,
      windupFrames,
      slash1ActiveFrames,
      slash1TotalFrames,
      slash1LungeVx,
      comboPauseFrames,
      slash2ActiveFrames,
      slash2TotalFrames,
      slash2LungeVx,
      recoverFrames,
    };
  });

  // ── Aurelheim: King Aldric ──
  const measureAldricHits = (dmg: number) =>
    withRandom(0, () => {
      const w = makeWorld(300);
      const a = new KingAldric(400, floorY, MATH_RNG);
      a.beginBattle();
      let hits = 0;
      let phase2AtHp: number | null = null;
      let finalAtHp: number | null = null;
      while (a.bossPhase < 3 && hits < 200) {
        if (a.state === 'phase2Shift') {
          a.update(DT, w);
          continue;
        }
        // Attack during recovery (open window, bypassing Radiant Aegis).
        a.state = 'slashRecover';
        a.t = 0;
        if (a.hit(dmg, 1, w)) {
          hits++;
          if (a.bossPhase === 2 && phase2AtHp === null) phase2AtHp = a.hp;
          if (a.bossPhase === 3 && finalAtHp === null) finalAtHp = a.hp;
        }
      }
      return { hits, phase2AtHp, finalAtHp };
    });
  const aldricBase = measureAldricHits(1);
  const aldricBlood = measureAldricHits(2);

  const aldricTimings = withRandom(0, () => {
    const runCast = (phase: 1 | 2) => {
      const w = makeWorld(300);
      const a = new KingAldric(400, floorY, MATH_RNG);
      a.beginBattle();
      a.bossPhase = phase;
      a.state = 'slashWind';
      a.t = 0;
      let slashWindFrames = 0;
      while (a.state === 'slashWind' && slashWindFrames < 200) {
        a.update(DT, w);
        slashWindFrames++;
      }
      const aOrb = new KingAldric(400, floorY, MATH_RNG);
      aOrb.beginBattle();
      aOrb.bossPhase = phase;
      aOrb.state = 'crownWind';
      aOrb.t = 0;
      for (let i = 0; i < 100 && w.projectiles.length === 0; i++) aOrb.update(DT, w);
      const orbCount = w.projectiles.length;
      const orbSpeed = Math.hypot(w.projectiles[0].vx, w.projectiles[0].vy);
      return { slashWindFrames, orbCount, orbSpeed, slashDamage: a.damage };
    };
    const p1 = runCast(1);
    const p2 = runCast(2);

    // Measure Phase II patience frames until onFinalOverwhelm(false).
    const wPat = makeWorld(300);
    const aPat = new KingAldric(400, floorY, MATH_RNG);
    aPat.beginBattle();
    aPat.triggerPhase2(wPat);
    let ended = false;
    let earnedFlag: boolean | null = null;
    aPat.onFinalOverwhelm = (earned) => {
      ended = true;
      earnedFlag = earned;
    };
    while (aPat.state === 'phase2Shift') aPat.update(DT, wPat);
    let patienceFrames = 0;
    while (!ended && patienceFrames < 6000) {
      aPat.state = 'idle';
      aPat.t = 0;
      aPat.update(DT, wPat);
      patienceFrames++;
    }
    return {
      maxHp: ALDRIC_MAX_HP,
      phase2Hp: ALDRIC_PHASE2_HP,
      finalHp: ALDRIC_FINAL_HP,
      patience: ALDRIC_PATIENCE,
      slashDamage: p1.slashDamage,
      slashWindP1Frames: p1.slashWindFrames,
      slashWindP2Frames: p2.slashWindFrames,
      orbCountP1: p1.orbCount,
      orbCountP2: p2.orbCount,
      orbSpeedP1: p1.orbSpeed,
      orbSpeedP2: p2.orbSpeed,
      patienceFrames,
      patienceEarned: earnedFlag,
    };
  });

  return {
    skeleton: {
      maxHp: 3,
      damage: new Skeleton(320, floorY, MATH_RNG, false).damage,
      hitsToKillBase: skelBaseMin.hits,
      hitsToKillBloodstone: skelBlood.hits,
      soulsMin: skelBaseMin.drop.souls,
      soulsMax: skelBaseMax.drop.souls,
      flaskChance: skelBaseMin.drop.flaskChance,
      ...skelTimings,
    },
    crow: {
      maxHp: 1,
      damage: new Crow(320, 96, MATH_RNG, 200, 440).damage,
      hitsToKillBase: crowBaseMin.hits,
      hitsToKillBloodstone: crowBlood.hits,
      soulsMin: crowBaseMin.drop.souls,
      soulsMax: crowBaseMax.drop.souls,
      flaskChance: crowBaseMin.drop.flaskChance,
      ...crowTimings,
      ...crowCycle,
    },
    guardian: {
      maxHp: guardBase.maxHp,
      hitsToKillBase: guardBase.hits,
      hitsToKillBloodstone: guardBlood.hits,
      phase2AtHp: guardBase.phase2AtHp,
      soulsMin: guardBase.drop.souls,
      soulsMax: guardBase.drop.souls,
      flaskChance: guardBase.drop.flaskChance,
      ...guardTimings,
    },
    dummy: {
      maxHp: dummy.maxHp,
      survivesHitBase: dummyHit1 && !dummy.dead,
      survivesHitBloodstone: dummyHit2 && !dummy.dead,
    },
    rsword: {
      maxHp: rswordBase.maxHp,
      damage: rswordBase.damage,
      hitsToKillBase: rswordBase.hits,
      hitsToKillBloodstone: rswordBlood.hits,
      soulsMin: rswordBase.drop.souls,
      soulsMax: rswordBase.drop.souls,
      flaskChance: rswordBase.drop.flaskChance,
      ...rswordCycle,
    },
    rsent: {
      maxHp: rsentBase.maxHp,
      damage: rsentBase.damage,
      blocksFrontal: rsentBase.blocksFrontal,
      hitsToKillBase: rsentBase.hits,
      hitsToKillBloodstone: rsentBlood.hits,
      soulsMin: rsentBase.drop.souls,
      soulsMax: rsentBase.drop.souls,
      flaskChance: rsentBase.drop.flaskChance,
      ...rsentCycle,
    },
    rarch: {
      maxHp: rarchBase.maxHp,
      damage: rarchBase.damage,
      hitsToKillBase: rarchBase.hits,
      hitsToKillBloodstone: rarchBlood.hits,
      soulsMin: rarchBase.drop.souls,
      soulsMax: rarchBase.drop.souls,
      flaskChance: rarchBase.drop.flaskChance,
      ...rarchShot,
      ...rarchCycle,
    },
    rchamp: {
      maxHp: rchampBase.maxHp,
      damage: rchampBase.damage,
      hitsToKillBase: rchampBase.hits,
      hitsToKillBloodstone: rchampBlood.hits,
      soulsMin: rchampBase.drop.souls,
      soulsMax: rchampBase.drop.souls,
      flaskChance: rchampBase.drop.flaskChance,
      ...rchampCycle,
    },
    aldric: {
      ...aldricTimings,
      hitsToFinalBase: aldricBase.hits,
      hitsToFinalBloodstone: aldricBlood.hits,
      phase2AtHp: aldricBase.phase2AtHp,
      finalAtHp: aldricBase.finalAtHp,
    },
  };
}

async function measureBrowser(): Promise<Record<string, unknown>> {
  return withBrowserSession('feiliheim-measure-', async ({ cdp, baseUrl, assertNoErrors, waitFor }) => {
    await cdp.send('Page.navigate', { url: baseUrl });
    await waitFor(
      `document.readyState === 'complete' && Boolean(document.querySelector('[data-start]'))`,
      'title ready',
    );
    await beginFromTitle(cdp, waitFor);
    await waitFor(
      `Boolean(window.__game) && Boolean(document.querySelector('[data-adv-loading]')?.hidden)`,
      'game mounted',
    );

    const result = await cdp.evaluate<Record<string, unknown>>(`(() => {
      const DT = 1 / 60;
      const g = window.__game;
      g.rng = { next: () => Math.random() }; // gameplay draws follow this page's Math.random stub (T-011)
      const pc = g.pc;
      const cb = g.combat;
      const lt = g.loot;
      const tp = g.traps;
      const gr = g.grid;
      g.loop.stop();

      const reset = (opts = {}) => {
        const relics = opts.relics ?? [];
        g.save.character.relics = [...relics];
        g.blessing = opts.blessing ?? null;
        cb.ward = g.blessing === 'ward' ? 1 : 0;
        cb.hp = g.maxHp;
        cb.inv = 0;
        cb.hurtT = 0;
        cb.shoveT = 0;
        pc.atk = null;
        pc.atkBuffer = 0;
        pc.dash = null;
        pc.dashBuffer = 0;
        pc.dashCd = 0;
        pc.dashShield = 0;
        pc.airDash = true;
        cb.dying = null;
        tp.returning = false;
        g.sitting = false;
        g.resting = 0;
        g.awakeningT = 0;
        g.transitioning = false;
        g.fade = { a: 0, dir: 0, then: null };
        g.feel.reset();
        g.input.clear();
        lt.pickups = [];
        g.foes = [];
        pc.facing = 1;
        const x = opts.x ?? 120;
        const groundY = gr.groundBelow(x);
        g.player.x = x;
        g.player.y = groundY - g.player.h;
        g.player.vx = 0;
        g.player.vy = 0;
        g.player.grounded = true;
        pc.coyote = 0.1;
        pc.buffer = 0;
        g.cam.x = g.clampCam(g.player.x - g.r.w / 2);
      };

      // 1. Run speed & 1 s distance (base vs Wanderer's Grace)
      const measureRun = (relics) => {
        reset({ relics, x: 120 });
        const startX = g.player.x;
        g.input.down.add('right');
        for (let i = 0; i < 60; i++) g.update(DT);
        g.input.down.clear();
        return { distance1s: g.player.x - startX, finalVx: g.player.vx };
      };
      const run = {
        base: measureRun([]),
        wanderersGrace: measureRun(['wanderers-grace']),
      };

      // 2. Jump height (full hold vs 1-frame short hop)
      const measureJump = (hold) => {
        reset({ x: 120 });
        const startY = g.player.y;
        let minY = startY;
        let apexFrames = 0;
        let totalAirFrames = 0;
        g.input.pressed.add('jump');
        if (hold) g.input.down.add('jump');
        for (let f = 1; f <= 120; f++) {
          g.update(DT);
          if (g.player.y < minY) {
            minY = g.player.y;
            apexFrames = f;
          }
          if (!g.player.grounded) totalAirFrames = f;
          else if (f > 2) break;
        }
        g.input.down.clear();
        return { heightPx: startY - minY, apexFrames, totalAirFrames };
      };
      const jump = {
        full: measureJump(true),
        shortCut: measureJump(false),
      };

      // 3. Blade swing timings, hit box, damage (base vs Bloodstone), grounded recoil
      const measureBlade = () => {
        reset({ x: 120 });
        const box = pc.bladeBox(1);
        g.input.pressed.add('attack');
        let activeStartFrame = -1;
        let activeEndFrame = -1;
        let doneFrame = -1;
        for (let f = 1; f <= 40; f++) {
          const hitFrames = [];
          // Probe whether resolveBlade strikes a target on frame f.
          const probe = {
            kind: 'probe',
            x: g.player.x + g.player.w / 2 + 12,
            y: g.player.y + g.player.h,
            dead: false,
            gone: false,
            isBoss: false,
            hurtbox: () => ({ x: g.player.x + g.player.w / 2 + 8, y: g.player.y, w: 10, h: 20 }),
            attackBox: () => null,
            update: () => {},
            hit: (dmg) => {
              hitFrames.push(dmg);
              return true;
            },
          };
          g.foes = [probe];
          g.feel.hitstop = 0;
          g.update(DT);
          if (hitFrames.length > 0) {
            if (activeStartFrame === -1) activeStartFrame = f;
            activeEndFrame = f;
          }
          if (pc.atk === null && doneFrame === -1) {
            doneFrame = f;
            break;
          }
        }

        // Measure earliest chain frame (pressing attack each frame until a new swing starts).
        reset({ x: 120 });
        g.input.pressed.add('attack');
        g.update(DT);
        const firstAtk = pc.atk;
        let chainFrame = -1;
        for (let f = 2; f <= 30; f++) {
          g.input.pressed.add('attack');
          g.update(DT);
          if (pc.atk !== null && pc.atk !== firstAtk) {
            chainFrame = f;
            break;
          }
        }

        // Measure blade damage (base vs Bloodstone) & grounded recoil.
        const measureDamage = (relics) => {
          reset({ relics, x: 120 });
          let dealt = 0;
          const target = {
            kind: 'skeleton',
            x: g.player.x + g.player.w / 2 + 12,
            y: g.player.y + g.player.h,
            dead: false,
            gone: false,
            isBoss: false,
            hurtbox: () => ({ x: g.player.x + g.player.w / 2 + 8, y: g.player.y, w: 10, h: 20 }),
            attackBox: () => null,
            update: () => {},
            hit: (dmg) => {
              dealt += dmg;
              return true;
            },
          };
          g.foes = [target];
          g.input.pressed.add('attack');
          let recoilVx = 0;
          for (let f = 1; f <= 20; f++) {
            g.update(DT);
            if (dealt > 0) {
              recoilVx = g.player.vx;
              break;
            }
          }
          return { damage: dealt, recoilVx };
        };
        const dmgBase = measureDamage([]);
        const dmgBlood = measureDamage(['bloodstone']);

        return {
          boxW: box.w,
          boxH: box.h,
          activeStartFrame,
          activeEndFrame,
          chainFrame,
          doneFrame,
          damageBase: dmgBase.damage,
          damageBloodstone: dmgBlood.damage,
          groundedRecoilVx: dmgBase.recoilVx,
        };
      };
      const blade = measureBlade();

      // 4. Dash (all relic/blessing combos + wall-bounce cooldown)
      const measureDash = (relics, blessing) => {
        reset({ relics, blessing, x: 120 });
        const startX = g.player.x;
        g.input.pressed.add('dash');
        g.update(DT);
        const initialVx = g.player.vx;
        const initialShield = pc.dashShield;
        let durationFrames = 1;
        let shieldFrames = pc.dashShield > 0 ? 1 : 0;
        let postDashVx = 0;
        let cooldownAfterDash = 0;
        let distancePx = 0;
        let cooldownFrames = 0;
        for (let f = 2; f <= 120; f++) {
          const wasDashing = pc.dash !== null;
          g.update(DT);
          if (pc.dash !== null) durationFrames = f;
          if (wasDashing && pc.dash === null) {
            distancePx = g.player.x - startX;
            postDashVx = g.player.vx;
            cooldownAfterDash = pc.dashCd;
          }
          if (pc.dashShield > 0) shieldFrames = f;
          if (pc.dash === null && pc.dashCd > 0) cooldownFrames++;
          if (pc.dash === null && pc.dashShield <= 0 && pc.dashCd <= 0) break;
        }
        return {
          initialVx,
          initialShield,
          durationFrames,
          distancePx,
          postDashVx,
          shieldFrames,
          cooldownAfterDash,
          cooldownFrames,
        };
      };
      const measureDashWall = () => {
        // Place player right beside left arena border (col 0 solid -> x = 16).
        reset({ x: 18 });
        pc.facing = -1;
        g.input.pressed.add('dash');
        g.update(DT);
        return { wallBounceCooldown: pc.dashCd };
      };
      const dash = {
        base: measureDash([], null),
        phantomSigil: measureDash(['phantom-sigil'], null),
        blessingOfWind: measureDash([], 'wind'),
        phantomSigilAndWind: measureDash(['phantom-sigil'], 'wind'),
        ...measureDashWall(),
      };

      // 5. Health, ward, invulnerability, hurt stun, knockback, flask heal, shove
      const measureHealth = () => {
        reset({ relics: [] });
        const baseMaxHp = g.maxHp;
        reset({ relics: ['emberheart'] });
        const emberheartMaxHp = g.maxHp;

        // Taking a regular hit
        reset({ relics: [], x: 120 });
        const hpBefore = cb.hp;
        const px = g.player.x + g.player.w / 2;
        cb.hurtPlayer(1, px - 20);
        const hpAfter = cb.hp;
        const hurtInvInitial = cb.inv;
        const hurtStunInitial = cb.hurtT;
        const knockbackVx = g.player.vx;
        const knockbackVy = g.player.vy;
        const hurtHitstop = g.feel.hitstop;
        // Clear hitstop to count invulnerability and hurt-stun frames directly.
        g.feel.hitstop = 0;
        let hurtInvFrames = 0;
        let hurtStunFrames = 0;
        for (let f = 1; f <= 120; f++) {
          g.update(DT);
          if (cb.inv > 0) hurtInvFrames = f;
          if (cb.hurtT > 0) hurtStunFrames = f;
          if (cb.inv <= 0 && cb.hurtT <= 0) break;
        }

        // Blessing of Embers ward absorbs hit before HP
        reset({ relics: [], blessing: 'ward', x: 120 });
        const wardBefore = cb.ward;
        const wardHpBefore = cb.hp;
        cb.hurtPlayer(2, g.player.x + g.player.w / 2 - 20);
        const wardBlocksHit = wardBefore === 1 && cb.ward === 0 && cb.hp === wardHpBefore;

        // Ember flask heal (+2 hearts)
        reset({ relics: [], x: 120 });
        cb.hp = 1;
        lt.pickups.push({
          kind: 'flask',
          x: g.player.x + g.player.w / 2,
          y: g.player.y + g.player.h / 2,
          vx: 0,
          vy: 0,
          t: 0.5,
          taken: false,
        });
        g.update(DT);
        const flaskHeal = cb.hp - 1;

        // Shove inside vs outside 90 px range
        reset({ x: 120 });
        cb.shove(g.player.x + g.player.w / 2 - 30, 220);
        const shoveInRangeVx = g.player.vx;
        const shoveInRangeVy = g.player.vy;
        const shoveInRangeT = cb.shoveT;
        reset({ x: 120 });
        cb.shove(g.player.x + g.player.w / 2 - 100, 220);
        const shoveOutOfRangeVx = g.player.vx;

        return {
          baseMaxHp,
          emberheartMaxHp,
          hpLossOnHit: hpBefore - hpAfter,
          wardBlocksHit,
          hurtInvInitial,
          hurtInvFrames,
          hurtStunInitial,
          hurtStunFrames,
          knockbackVx,
          knockbackVy,
          hurtHitstop,
          flaskHeal,
          shoveInRangeVx,
          shoveInRangeVy,
          shoveInRangeT,
          shoveOutOfRangeVx,
        };
      };
      const health = measureHealth();

      // 6. Drops & Blessing of Souls (stubbed Math.random)
      const measureDrops = () => {
        const origRandom = Math.random;
        const runDrop = (blessing, souls, flaskChance, randVal) => {
          Math.random = () => randVal;
          try {
            reset({ blessing, x: 120 });
            lt.drop(120, 160, souls, flaskChance);
            return {
              souls: lt.pickups.filter((k) => k.kind === 'soul').length,
              flasks: lt.pickups.filter((k) => k.kind === 'flask').length,
            };
          } finally {
            Math.random = origRandom;
          }
        };

        // Urn break drop (min/max via Math.random stub)
        const runUrn = (randVal) => {
          Math.random = () => randVal;
          try {
            reset({ x: 120 });
            const urn = {
              kind: 'urn',
              x: g.player.x + g.player.w / 2 + 12,
              y: g.player.y + g.player.h,
              w: 10,
              h: 13,
              phase: 0,
              opened: false,
              read: false,
              seen: false,
              openT: 0,
              done: false,
              lit: false,
            };
            g.ents.push(urn);
            g.input.pressed.add('attack');
            for (let f = 1; f <= 15 && !urn.done; f++) g.update(DT);
            const res = {
              souls: lt.pickups.filter((k) => k.kind === 'soul').length,
              flasks: lt.pickups.filter((k) => k.kind === 'flask').length,
            };
            g.ents = g.ents.filter((e) => e !== urn);
            return res;
          } finally {
            Math.random = origRandom;
          }
        };

        // Relic chest fallback when all 4 relics already owned
        const runRelicFallback = (randVal) => {
          Math.random = () => randVal;
          try {
            reset({ relics: ['emberheart', 'phantom-sigil', 'bloodstone', 'wanderers-grace'], x: 120 });
            lt.relicFrom(120, 160);
            return {
              souls: lt.pickups.filter((k) => k.kind === 'soul').length,
              flasks: lt.pickups.filter((k) => k.kind === 'flask').length,
            };
          } finally {
            Math.random = origRandom;
          }
        };

        const urnMin = runUrn(0);
        const urnMax = runUrn(0.999999);
        const fallbackAt0 = runRelicFallback(0);
        const fallbackAtHalf = runRelicFallback(0.5);
        return {
          dropBase10: runDrop(null, 10, 0.5, 0).souls,
          dropBlessingSouls10: runDrop('souls', 10, 0.5, 0).souls,
          dropBlessingSouls30Cap: runDrop('souls', 30, 1, 0).souls,
          urnSoulsMin: urnMin.souls,
          urnSoulsMax: urnMax.souls,
          urnFlaskAt0: urnMin.flasks,
          urnFlaskAtMax: urnMax.flasks,
          relicFallbackSouls: fallbackAt0.souls,
          relicFallbackFlaskAt0: fallbackAt0.flasks,
          relicFallbackFlaskAtHalf: fallbackAtHalf.flasks,
        };
      };
      const drops = measureDrops();

      return { run, jump, blade, dash, health, drops };
    })()`);

    // 7. Area spawn snapshots through Game's own enter() / enterAurelheim()
    //    with a deterministic seeded Math.random() sequence. Runs after all
    //    existing measurements so none of the earlier values can shift.
    const spawns = await cdp.evaluate<Record<string, unknown>>(`(async () => {
      const DT = 1 / 60;
      const g = window.__game;
      g.rng = { next: () => Math.random() }; // gameplay draws follow this page's Math.random stub (T-011)
      const ar = g.bossArena;
      g.loop.stop();

      const makeSeeded = (seed) => {
        let s = seed >>> 0;
        return () => {
          s = (s + 0x6d2b79f5) >>> 0;
          let t = Math.imul(s ^ (s >>> 15), 1 | s);
          t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
          return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
        };
      };

      const snapshotFoes = () =>
        g.foes.map((f) => {
          const rec = {
            kind: f.kind,
            x: f.x,
            y: f.y,
            hp: f.hp,
            maxHp: f.maxHp,
            damage: f.damage,
            state: f.state,
            facing: f.facing,
            phase: f.phase,
            isBoss: f.isBoss,
          };
          if (f.kind === 'crow') {
            rec.roamX0 = f.x0;
            rec.roamX1 = f.x1;
          }
          if (f.kind === 'guardian') {
            rec.isGameBoss = ar.boss === f;
            rec.hasOnDefeat = typeof f.onDefeat === 'function';
          }
          if (f.kind === 'aldric') {
            rec.isGameAldric = g.aldric === f;
            rec.hasOnPhase2 = typeof f.onPhase2 === 'function';
            rec.hasOnFinalOverwhelm = typeof f.onFinalOverwhelm === 'function';
          }
          return rec;
        });

      const origRandom = Math.random;
      Math.random = makeSeeded(0x5eedf0e5);
      try {
        g.time = 0;
        g.feel.reset();
        g.fade = { a: 0, dir: 0, then: null };
        g.transitioning = false;

        g.save.progress.flags.guardian = false;
        g.enter('kingdom', 'start', false);
        const kingdom = snapshotFoes();

        g.enter('hall', 'entry', false);
        const hall = snapshotFoes();

        g.enter('library', 'entry', false);
        const library = snapshotFoes();

        g.enter('guild', 'entry', false);
        const guild = snapshotFoes();

        g.save.progress.flags.guardian = false;
        g.enter('crypt', 'entry', false);
        const cryptUndefeated = snapshotFoes();

        g.save.progress.flags.guardian = true;
        g.enter('crypt', 'entry', false);
        const cryptDefeated = snapshotFoes();

        // Wait for Game's own preloadAurelheim() before the memory crossing, then
        // transition through Game's own enterAurelheim() without touching foes or registry.
        await g.preloadAurelheim();
        g.fade = { a: 0, dir: 0, then: null };
        g.transitioning = false;
        g.save.progress.flags.maera = true;
        g.save.progress.flags.sorenna = true;
        g.enterAurelheim();
        for (let i = 0; i < 60 && g.area.id !== 'aurelheim'; i++) g.update(DT);
        if (g.area.id !== 'aurelheim') {
          throw new Error('Failed to enter aurelheim via Game.enterAurelheim() (area=' + g.area.id + ')');
        }
        const aurelheim = snapshotFoes();

        return { kingdom, hall, library, guild, cryptUndefeated, cryptDefeated, aurelheim };
      } finally {
        Math.random = origRandom;
      }
    })()`);

    assertNoErrors('balance measurement');

    // 8. Seeded player trace on a fresh page (runs after all existing
    //    measurements so no existing value can shift). Records only observable
    //    outputs (Body, hp, cam.x, hero/slash draw calls, per-frame RNG count).
    await cdp.evaluate<void>(`try { localStorage.removeItem('yf:adventure'); } catch {}`);
    await cdp.send('Page.navigate', { url: baseUrl });
    await waitFor(
      `document.readyState === 'complete' && Boolean(document.querySelector('[data-start]'))`,
      'fresh title ready for player trace',
    );
    await beginFromTitle(cdp, waitFor);
    await waitFor(
      `Boolean(window.__game) && Boolean(document.querySelector('[data-adv-loading]')?.hidden)`,
      'fresh game mounted for player trace',
    );

    const trace = await cdp.evaluate<Record<string, string[]>>(`(() => {
      const DT = 1 / 60;
      const g = window.__game;
      g.rng = { next: () => Math.random() }; // gameplay draws follow this page's Math.random stub (T-011)
      const pc = g.pc;
      const cb = g.combat;
      const lt = g.loot;
      const tp = g.traps;
      const ar = g.bossArena;
      const gr = g.grid;
      g.loop.stop();

      const makeSeeded = (seed) => {
        let s = seed >>> 0;
        return () => {
          s = (s + 0x6d2b79f5) >>> 0;
          let t = Math.imul(s ^ (s >>> 15), 1 | s);
          t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
          return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
        };
      };

      const origRandom = Math.random;
      let rngCalls = 0;
      let seededFn = makeSeeded(0x7aace001);
      Math.random = () => {
        rngCalls++;
        return seededFn();
      };

      const origDrawFeet = g.r.drawFeet.bind(g.r);
      const origDraw = g.r.draw.bind(g.r);
      let drawLog = [];
      let inDrawFeet = false;
      const fmtDraw = (tag, key, x, y, flip, alpha, tint) =>
        tag + ':' + key + '@' + x + ',' + y + ',' + (flip ? 1 : 0) + ',' + (alpha === undefined ? 1 : alpha) + ',' + (tint ?? '');

      g.r.drawFeet = (key, x, y, flip = false, alpha = 1, tint) => {
        if (key.startsWith('hero.') || key.startsWith('fx.slash.')) {
          drawLog.push(fmtDraw('F', key, x, y, flip, alpha, tint));
        }
        inDrawFeet = true;
        try {
          return origDrawFeet(key, x, y, flip, alpha, tint);
        } finally {
          inDrawFeet = false;
        }
      };
      g.r.draw = (key, x, y, flip = false, alpha = 1, tint) => {
        if (!inDrawFeet && (key.startsWith('hero.') || key.startsWith('fx.slash.'))) {
          drawLog.push(fmtDraw('D', key, x, y, flip, alpha, tint));
        }
        return origDraw(key, x, y, flip, alpha, tint);
      };

      const resetSeg = (seed, opts = {}) => {
        seededFn = makeSeeded(seed);
        if (g.ui.panelOpen) {
          g.ui.closePanel();
          g.loop.stop();
        }
        g.save.character.relics = [...(opts.relics ?? [])];
        g.blessing = opts.blessing ?? null;
        cb.ward = g.blessing === 'ward' ? 1 : 0;
        cb.hp = opts.hp ?? g.maxHp;
        cb.inv = 0;
        cb.hurtT = 0;
        cb.shoveT = 0;
        cb.hurtFlash = 0;
        cb.dying = null;
        tp.returning = false;
        g.sitting = false;
        g.resting = 0;
        g.awakeningT = 0;
        g.transitioning = false;
        g.fade = { a: 0, dir: 0, then: null };
        g.time = 0;
        g.feel.reset();
        g.input.uiCapture = false;
        g.input.clear();
        lt.pickups = [];
        g.foes = [];
        ar.shocks = [];
        g.tip = null;
        pc.atk = null;
        pc.atkBuffer = 0;
        pc.dash = null;
        pc.dashBuffer = 0;
        pc.dashCd = 0;
        pc.dashShield = 0;
        pc.airDash = true;
        pc.facing = opts.facing ?? 1;
        pc.anim = { name: 'idle', frame: 0, t: 0 };
        pc.ghosts = [];
        pc.ghostT = 0;
        pc.coyote = opts.coyote ?? 0.1;
        pc.buffer = 0;
        const x = opts.x ?? 120;
        const groundY = gr.groundBelow(x);
        g.player.x = x;
        g.player.y = opts.y ?? groundY - g.player.h;
        g.player.vx = opts.vx ?? 0;
        g.player.vy = opts.vy ?? 0;
        g.player.grounded = opts.grounded ?? true;
        g.look = pc.facing * 24;
        g.cam.x = g.clampCam(g.player.x - g.r.w / 2);
        g.prev = { x: g.player.x, y: g.player.y, cam: g.cam.x };
      };

      const stepFrame = (out) => {
        rngCalls = 0;
        drawLog = [];
        g.update(DT);
        g.render(1);
        const p = g.player;
        out.push(
          p.x + ',' + p.y + ',' + p.vx + ',' + p.vy + ',' + (p.grounded ? 1 : 0) +
          '|' + cb.hp + ',' + g.cam.x +
          '|' + rngCalls +
          '|' + drawLog.join(';'),
        );
      };

      try {
        // 1. idle
        const idle = [];
        resetSeg(0x1001, { x: 120 });
        for (let i = 0; i < 35; i++) stepFrame(idle);

        // 2. walking right & left (turnaround, walk cadence), also with Wanderer's Grace
        const walk = [];
        resetSeg(0x1002, { x: 120 });
        g.input.down.add('right');
        for (let i = 0; i < 24; i++) stepFrame(walk);
        g.input.down.delete('right');
        g.input.down.add('left');
        for (let i = 0; i < 24; i++) stepFrame(walk);
        g.input.down.clear();
        for (let i = 0; i < 8; i++) stepFrame(walk);
        resetSeg(0x1003, { x: 120, relics: ['wanderers-grace'] });
        g.input.down.add('right');
        for (let i = 0; i < 24; i++) stepFrame(walk);
        g.input.down.clear();

        // 3. full jump and short hop, turning and letting go in the air
        const jump = [];
        resetSeg(0x1004, { x: 120 });
        g.input.down.add('right');
        g.input.down.add('jump');
        g.input.pressed.add('jump');
        for (let i = 0; i < 12; i++) stepFrame(jump);
        g.input.down.delete('right');
        g.input.down.add('left');
        for (let i = 0; i < 12; i++) stepFrame(jump);
        g.input.down.delete('left');
        g.input.down.delete('jump');
        for (let i = 0; i < 20; i++) stepFrame(jump);

        resetSeg(0x1005, { x: 120 });
        g.input.down.add('right');
        g.input.pressed.add('jump');
        stepFrame(jump); // short hop: jump released immediately on frame 2 -> jumpCut
        for (let i = 0; i < 4; i++) stepFrame(jump);
        g.input.down.delete('right');
        g.input.down.add('left');
        for (let i = 0; i < 4; i++) stepFrame(jump);
        g.input.down.clear();
        for (let i = 0; i < 10; i++) stepFrame(jump);

        // 4. jump buffer before landing
        const jumpBuffer = [];
        resetSeg(0x1006, { x: 120, y: 192 - g.player.h - 20, vy: 140, grounded: false, coyote: 0 });
        for (let i = 0; i < 4; i++) stepFrame(jumpBuffer);
        g.input.pressed.add('jump');
        g.input.down.add('jump');
        for (let i = 0; i < 20; i++) stepFrame(jumpBuffer);
        g.input.down.clear();

        // 5. coyote jump off the one-way platform ledge (cols 36..39, row 8 => y = 128), and a late one after window
        const coyote = [];
        const ledgeY = 8 * 16 - g.player.h;
        resetSeg(0x1007, { x: 632, y: ledgeY, grounded: true });
        g.input.down.add('right');
        let air = 0;
        for (let i = 0; i < 30; i++) {
          if (!g.player.grounded) {
            air++;
            if (air === 3) {
              g.input.pressed.add('jump');
              g.input.down.add('jump');
            }
          }
          stepFrame(coyote);
        }
        g.input.down.clear();

        resetSeg(0x1008, { x: 632, y: ledgeY, grounded: true });
        g.input.down.add('right');
        air = 0;
        for (let i = 0; i < 25; i++) {
          if (!g.player.grounded) {
            air++;
            if (air === 8) {
              g.input.pressed.add('jump');
              g.input.down.add('jump');
            }
          }
          stepFrame(coyote);
        }
        g.input.down.clear();

        // 6. ground swing, chained second swing, swing while running, jump cancelling swing tail
        const swing = [];
        resetSeg(0x1009, { x: 120 });
        g.input.pressed.add('attack');
        for (let i = 0; i < 19; i++) stepFrame(swing);

        resetSeg(0x100a, { x: 120 });
        g.input.pressed.add('attack');
        for (let i = 1; i <= 32; i++) {
          if (i === 13) g.input.pressed.add('attack');
          stepFrame(swing);
        }

        resetSeg(0x100b, { x: 120 });
        g.input.down.add('right');
        for (let i = 0; i < 10; i++) stepFrame(swing);
        g.input.pressed.add('attack');
        for (let i = 0; i < 18; i++) stepFrame(swing);
        g.input.down.clear();

        resetSeg(0x100c, { x: 120 });
        g.input.pressed.add('attack');
        for (let i = 1; i <= 18; i++) {
          if (i === 10) {
            g.input.pressed.add('jump');
            g.input.down.add('jump');
          }
          stepFrame(swing);
        }
        g.input.down.clear();

        // 7. ground dash with afterimages, air dash + refused 2nd air dash, dash into wall, attack pressed during dash
        const dash = [];
        resetSeg(0x100d, { x: 120 });
        g.input.pressed.add('dash');
        for (let i = 0; i < 24; i++) stepFrame(dash);

        // High airborne start so base dashCd (0.45s = 28f) finishes while still airborne,
        // testing a refused second air dash specifically due to airDash === false.
        resetSeg(0x100e, { x: 120, y: 20, grounded: false, coyote: 0 });
        g.input.pressed.add('dash');
        for (let i = 1; i <= 50; i++) {
          if (i === 40) g.input.pressed.add('dash');
          stepFrame(dash);
        }

        resetSeg(0x100f, { x: 18, facing: -1 });
        g.input.pressed.add('dash');
        for (let i = 0; i < 8; i++) stepFrame(dash);

        resetSeg(0x1010, { x: 120 });
        g.input.pressed.add('dash');
        for (let i = 1; i <= 22; i++) {
          if (i === 4) g.input.pressed.add('attack');
          stepFrame(dash);
        }

        // 8. in-frame hit delivered inside g.update() via a Guardian shockwave
        const inFrameHit = [];
        resetSeg(0x1011, { x: 180 });
        ar.shocks.push({ x: g.player.x + g.player.w / 2 + 12, y: g.player.y + g.player.h, dir: -1, t: 0 });
        for (let i = 0; i < 32; i++) stepFrame(inFrameHit);

        // 9. panel opened mid-jump while holding jump + right, then closed
        const panelMidJump = [];
        resetSeg(0x1012, { x: 120 });
        g.input.down.add('right');
        g.input.down.add('jump');
        g.input.pressed.add('jump');
        for (let i = 0; i < 6; i++) stepFrame(panelMidJump);
        g.openMap();
        for (let i = 0; i < 3; i++) stepFrame(panelMidJump);
        g.ui.closePanel();
        g.loop.stop();
        for (let i = 0; i < 35; i++) stepFrame(panelMidJump);
        g.input.down.clear();

        // 10. death mid-swing (hp 1 + in-frame shockwave), through respawn via enter() and 1 s after it
        const deathMidSwing = [];
        resetSeg(0x1013, { x: 180, hp: 1 });
        g.checkpoint = { area: 'kingdom', spawn: 'start' };
        g.input.pressed.add('attack');
        let postRespawn = -1;
        for (let i = 1; i <= 320; i++) {
          if (i === 4) {
            ar.shocks.push({ x: g.player.x + g.player.w / 2 + 12, y: g.player.y + g.player.h, dir: -1, t: 0 });
          }
          const wasDying = Boolean(cb.dying);
          stepFrame(deathMidSwing);
          if (wasDying && !cb.dying) postRespawn = 0;
          else if (postRespawn >= 0) {
            postRespawn++;
            if (postRespawn >= 60) break;
          }
        }
        if (postRespawn < 60) {
          throw new Error('deathMidSwing did not complete respawn + 1 s (postRespawn=' + postRespawn + ')');
        }

        return { idle, walk, jump, jumpBuffer, coyote, swing, dash, inFrameHit, panelMidJump, deathMidSwing };
      } finally {
        Math.random = origRandom;
        g.r.drawFeet = origDrawFeet;
        g.r.draw = origDraw;
      }
    })()`);

    assertNoErrors('player trace');

    // 9. Seeded combat trace on a fresh page (runs after all existing
    //    measurements and player trace so no earlier value can shift).
    await cdp.evaluate<void>(`try { localStorage.removeItem('yf:adventure'); } catch {}`);
    await cdp.send('Page.navigate', { url: baseUrl });
    await waitFor(
      `document.readyState === 'complete' && Boolean(document.querySelector('[data-start]'))`,
      'fresh title ready for combat trace',
    );
    await beginFromTitle(cdp, waitFor);
    await waitFor(
      `Boolean(window.__game) && Boolean(document.querySelector('[data-adv-loading]')?.hidden)`,
      'fresh game mounted for combat trace',
    );

    const combatTrace = await cdp.evaluate<Record<string, string[]>>(`(async () => {
      const DT = 1 / 60;
      const g = window.__game;
      g.rng = { next: () => Math.random() }; // gameplay draws follow this page's Math.random stub (T-011)
      const pc = g.pc;
      const cb = g.combat;
      const lt = g.loot;
      const tp = g.traps;
      const ar = g.bossArena;
      const gr = g.grid;
      g.loop.stop();

      const makeSeeded = (seed) => {
        let s = seed >>> 0;
        return () => {
          s = (s + 0x6d2b79f5) >>> 0;
          let t = Math.imul(s ^ (s >>> 15), 1 | s);
          t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
          return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
        };
      };

      const origRandom = Math.random;
      let rngCalls = 0;
      let seededFn = makeSeeded(0xc0ba7001);
      Math.random = () => {
        rngCalls++;
        return seededFn();
      };

      const origDrawFeet = g.r.drawFeet.bind(g.r);
      const origDraw = g.r.draw.bind(g.r);
      let drawLog = [];
      let inDrawFeet = false;
      const fmtDraw = (tag, key, x, y, flip, alpha, tint) =>
        tag + ':' + key + '@' + x + ',' + y + ',' + (flip ? 1 : 0) + ',' + (alpha === undefined ? 1 : alpha) + ',' + (tint ?? '');

      g.r.drawFeet = (key, x, y, flip = false, alpha = 1, tint) => {
        if (key.startsWith('hero.') || key.startsWith('fx.slash.')) {
          drawLog.push(fmtDraw('F', key, x, y, flip, alpha, tint));
        }
        inDrawFeet = true;
        try {
          return origDrawFeet(key, x, y, flip, alpha, tint);
        } finally {
          inDrawFeet = false;
        }
      };
      g.r.draw = (key, x, y, flip = false, alpha = 1, tint) => {
        if (!inDrawFeet && (key.startsWith('hero.') || key.startsWith('fx.slash.'))) {
          drawLog.push(fmtDraw('D', key, x, y, flip, alpha, tint));
        }
        return origDraw(key, x, y, flip, alpha, tint);
      };

      const placePlayer = (x, yOpt) => {
        const groundY = gr.groundBelow(x);
        g.player.x = x;
        g.player.y = yOpt !== undefined ? yOpt : groundY - g.player.h;
        g.player.vx = 0;
        g.player.vy = 0;
        g.player.grounded = yOpt === undefined;
        g.look = pc.facing * 24;
        g.cam.x = g.clampCam(g.player.x - g.r.w / 2);
        g.prev = { x: g.player.x, y: g.player.y, cam: g.cam.x };
      };

      const resetCombatSeg = (seed, opts = {}) => {
        seededFn = makeSeeded(seed);
        if (g.ui.panelOpen) {
          g.ui.closePanel();
          g.loop.stop();
        }
        if (g.ui.busy) g.ui.endDialogue();
        g.save.character.relics = [...(opts.relics ?? [])];
        g.save.progress.flags.guardian = Boolean(opts.guardianDefeated);
        g.save.progress.flags.ossuary = false;
        g.fade = { a: 0, dir: 0, then: null };
        g.transitioning = false;
        g.defeatSeq = null;
        if (opts.area && opts.area !== 'aurelheim') {
          g.enter(opts.area, opts.spawn ?? 'entry', false);
        }
        g.blessing = opts.blessing ?? null;
        cb.ward = opts.ward !== undefined ? opts.ward : g.blessing === 'ward' ? 1 : 0;
        cb.hp = opts.hp ?? g.maxHp;
        cb.inv = 0;
        cb.hurtT = 0;
        cb.shoveT = 0;
        cb.hurtFlash = 0;
        cb.dying = null;
        tp.returning = false;
        g.sitting = false;
        g.resting = 0;
        g.awakeningT = 0;
        g.transitioning = false;
        g.fade = { a: 0, dir: 0, then: null };
        g.time = opts.time ?? 0;
        g.feel.reset();
        g.input.uiCapture = false;
        g.input.clear();
        lt.pickups = [];
        ar.shocks = [];
        g.auProjectiles = [];
        g.auBeams = [];
        g.auRunes = [];
        g.tip = null;
        pc.atk = null;
        pc.atkBuffer = 0;
        pc.dash = null;
        pc.dashBuffer = 0;
        pc.dashCd = 0;
        pc.dashShield = 0;
        pc.airDash = true;
        pc.facing = opts.facing ?? 1;
        pc.anim = { name: 'idle', frame: 0, t: 0 };
        pc.ghosts = [];
        pc.ghostT = 0;
        pc.coyote = opts.coyote ?? 0.1;
        pc.buffer = 0;
        if (opts.x !== undefined) {
          placePlayer(opts.x, opts.y);
          if (opts.vx !== undefined) g.player.vx = opts.vx;
          if (opts.vy !== undefined) g.player.vy = opts.vy;
          if (opts.grounded !== undefined) g.player.grounded = opts.grounded;
        }
      };

      const stepCombatFrame = (out, trackedFoes = [], breakablesFn = null) => {
        rngCalls = 0;
        drawLog = [];
        g.update(DT);
        g.render(1);
        const p = g.player;
        const foePart = trackedFoes.map((f) => String(f.hp)).join(',');
        const brkPart = breakablesFn ? breakablesFn() : '';
        const dyingT = cb.dying ? cb.dying.t : -1;
        out.push(
          p.x + ',' + p.y + ',' + p.vx + ',' + p.vy + ',' + (p.grounded ? 1 : 0) +
          '|' + cb.hp + ',' + cb.ward + ',' + cb.inv + ',' + cb.hurtT + ',' + cb.shoveT + ',' + cb.hurtFlash + ',' + dyingT + ',' + g.cam.x +
          '|' + foePart +
          '|' + brkPart +
          '|' + lt.pickups.length +
          '|' + rngCalls +
          '|' + drawLog.join(';'),
        );
      };

      try {
        // ── Segment 1: liveHitAndShove ──────────────────────────────────────
        // - non-lethal hit during a swing from a live Skeleton's attack
        // - live in-frame shove during a swing from Guardian's phase-2 roar
        // - f.hit() refusal during Guardian's roar (not added to atk.hit, so same swing hits once roar ends)
        // - shove refused during a dash, and shove during post-dash dashShield tail (shield kept)
        const liveHitAndShove = [];

        // 1a. Live Skeleton hits player mid-swing
        resetCombatSeg(0xc101, { area: 'crypt', spawn: 'entry' });
        const skel = g.foes.find((f) => f.kind === 'skeleton');
        if (!skel) throw new Error('combatTrace: no skeleton in crypt');
        g.foes = [skel];
        placePlayer(skel.x - 24);
        // Step naturally until skeleton winds up and is 2 frames from lunging into player.
        let skelReady = false;
        for (let i = 0; i < 180; i++) {
          g.update(DT);
          if (skel.state === 'windup' && skel.t >= 0.45) {
            skelReady = true;
            break;
          }
        }
        if (!skelReady) throw new Error('combatTrace: skeleton did not reach windup (state=' + skel.state + ')');
        g.input.pressed.add('attack');
        let hitDuringSwing = false;
        for (let i = 0; i < 24; i++) {
          const hadAtk = Boolean(pc.atk);
          const prevHp = cb.hp;
          stepCombatFrame(liveHitAndShove, [skel]);
          if (hadAtk && cb.hp < prevHp) hitDuringSwing = true;
        }
        if (!hitDuringSwing) throw new Error('combatTrace: skeleton did not hit player mid-swing');

        // 1b. Guardian phase-2 roar shove in-frame during active swing + refused hit during roar
        resetCombatSeg(0xc102, { area: 'crypt', spawn: 'shrine2', guardianDefeated: false });
        const boss = ar.boss;
        if (!boss) throw new Error('combatTrace: no guardian in crypt');
        // Enter chamber so boss wakes and arena locks cleanly.
        placePlayer(boss.x - 28);
        for (let i = 0; i < 130; i++) {
          g.update(DT);
          if (boss.state === 'idle') break;
        }
        if (boss.state !== 'idle') throw new Error('combatTrace: guardian did not wake (state=' + boss.state + ')');
        boss.hp = Math.floor(boss.maxHp / 2) + 1; // 1 hit above maxHp/2 -> next hit triggers phase2 roar + in-frame w.shove()
        cb.hp = g.maxHp;
        cb.inv = 0;
        cb.hurtT = 0;
        cb.shoveT = 0;
        g.feel.reset();
        placePlayer(boss.x - 28);
        g.input.pressed.add('attack');
        for (let i = 0; i < 24; i++) stepCombatFrame(liveHitAndShove, [boss]);
        if (!boss.phase2 || boss.state !== 'roar') {
          throw new Error('combatTrace: guardian did not enter phase2 roar (phase2=' + boss.phase2 + ', state=' + boss.state + ')');
        }
        // Advance roar until just 3 frames remain before returning to idle, then swing so the
        // swing's active window overlaps 2 roar-refused frames and then lands once roar ends!
        while (boss.state === 'roar' && boss.t < 1.05) g.update(DT);
        cb.shoveT = 0;
        g.feel.reset();
        placePlayer(boss.x - 28);
        const hpBeforeRoarSwing = boss.hp;
        g.input.pressed.add('attack');
        for (let i = 0; i < 16; i++) stepCombatFrame(liveHitAndShove, [boss]);
        if (boss.hp !== hpBeforeRoarSwing - 1) {
          throw new Error('combatTrace: roar-straddling swing did not hit after roar ended (hp=' + boss.hp + ')');
        }

        // 1c. Shove refused during a dash, and shove during post-dash dashShield tail (shield stays active)
        resetCombatSeg(0xc103, { area: 'kingdom', spawn: 'start', x: 140, relics: ['phantom-sigil'] });
        g.foes = [];
        g.input.pressed.add('dash');
        for (let i = 1; i <= 22; i++) {
          if (i === 4) {
            // Mid-dash: shove must be refused (dash continues untouched).
            cb.shove(g.player.x + g.player.w / 2 + 20, 220);
          }
          if (i === 12) {
            // Dash ended on frame 10, dashShield still active (0.28s): shove applies without clearing shield,
            // and a shockwave on the next frame is still blocked by dashShield.
            cb.shove(g.player.x + g.player.w / 2 + 20, 220);
            ar.shocks.push({ x: g.player.x + g.player.w / 2 + 6, y: g.player.y + g.player.h, dir: -1, t: 0 });
          }
          stepCombatFrame(liveHitAndShove);
        }

        // ── Segment 2: playerEdges ──────────────────────────────────────────
        // - turning and swinging on the same frame
        // - dash pressed on the exact landing frame after an air dash
        // - jump released while a panel is open mid-jump, then panel closed
        // - area change through a door AND on respawn with dashCd, dashShield, buffers and hurtFlash running
        const playerEdges = [];

        // 2a. Turn left + attack on the exact same frame (facing starts +1)
        resetCombatSeg(0xc201, { area: 'kingdom', spawn: 'start', x: 160, facing: 1 });
        g.foes = [];
        g.input.down.add('left');
        g.input.pressed.add('attack');
        for (let i = 0; i < 14; i++) stepCombatFrame(playerEdges);
        g.input.down.clear();

        // 2b. Dash pressed on the exact landing frame after an air dash
        resetCombatSeg(0xc202, { area: 'kingdom', spawn: 'start', x: 120, y: 20, grounded: false, coyote: 0 });
        g.foes = [];
        g.input.pressed.add('dash');
        let airDashed = false;
        let landedDashTriggered = false;
        for (let i = 1; i <= 90; i++) {
          if (pc.dash && !g.player.grounded) airDashed = true;
          // Once airDash is spent and dashCd is clear, press dash on the exact frame feet are about to land.
          if (airDashed && !pc.airDash && !pc.dash && pc.dashCd <= 0 && !g.player.grounded) {
            const nextY = g.player.y + g.player.h + Math.min(360, g.player.vy + 900 * 1.55 * DT) * DT;
            if (nextY >= 192 && !landedDashTriggered) {
              g.input.pressed.add('dash');
              landedDashTriggered = true;
            }
          }
          stepCombatFrame(playerEdges);
          if (landedDashTriggered && !pc.dash && i > 60) break;
        }
        if (!landedDashTriggered) throw new Error('combatTrace: exact landing-frame dash after air dash did not trigger');

        // 2c. Jump released while panel is open mid-jump, then panel closed
        resetCombatSeg(0xc203, { area: 'kingdom', spawn: 'start', x: 120 });
        g.foes = [];
        g.input.down.add('right');
        g.input.down.add('jump');
        g.input.pressed.add('jump');
        for (let i = 0; i < 5; i++) stepCombatFrame(playerEdges);
        g.openMap();
        g.input.down.delete('jump'); // player releases jump while panel is open
        for (let i = 0; i < 2; i++) stepCombatFrame(playerEdges);
        g.ui.closePanel();
        g.loop.stop();
        for (let i = 0; i < 22; i++) stepCombatFrame(playerEdges);
        g.input.down.clear();

        // 2d. Area change through a real door (Hartgate -> crypt, Cinder Stair already cleared) while dashCd, dashShield, buffers and hurtFlash are running
        resetCombatSeg(0xc204, { area: 'hartgate', spawn: 'return', relics: ['phantom-sigil'] });
        g.foes = [];
        const previousProgress = g.save.progress;
        g.save.progress = structuredClone(previousProgress);
        for (const e of g.areas.charnel.entities) {
          if (e.kind === 'foe') g.save.progress.flags['seal.charnel.' + Math.floor(e.x / 16)] = true;
          if (e.kind === 'chest') g.save.progress.chests.push(e.id);
        }
        const door = g.ents.find((e) => e.kind === 'door' && e.to?.area === 'crypt');
        if (!door) throw new Error('combatTrace: crypt door not found in Hartgate');
        placePlayer(door.x - g.player.w / 2);
        // Step 1 frame so g.near picks up the door, then press interact to begin fade-out.
        stepCombatFrame(playerEdges);
        g.input.pressed.add('interact');
        let doorSeeded = false;
        for (let i = 0; i < 28; i++) {
          // Right before fade reaches 1 and enter() runs, ensure all 6 timers are active so every carry-over is checked.
          if (!doorSeeded && g.fade.dir > 0 && g.fade.a + DT * 4 >= 1) {
            pc.dashCd = 0.35;
            pc.dashShield = 0.15;
            pc.atkBuffer = 0.14;
            pc.dashBuffer = 0.1;
            pc.buffer = 0.1;
            cb.hurtFlash = 0.35;
            doorSeeded = true;
          }
          stepCombatFrame(playerEdges);
        }
        if (!doorSeeded || g.area.id !== 'crypt') {
          throw new Error('combatTrace: door area change did not complete (area=' + g.area.id + ')');
        }
        g.save.progress = previousProgress;
        // Verify hurtFlash carried across door enter() and keep stepping through respawn too.
        // 2e. Area change on respawn while dashCd, dashShield, buffers and hurtFlash are running
        g.foes = [];
        g.checkpoint = { area: 'crypt', spawn: 'shrine1' };
        cb.hp = 1;
        cb.inv = 0;
        cb.ward = 0;
        ar.shocks.push({ x: g.player.x + g.player.w / 2 + 10, y: g.player.y + g.player.h, dir: -1, t: 0 });
        // Step first 16 frames (records hurtFlash decaying during die()'s slowmo as well!).
        for (let i = 0; i < 16; i++) stepCombatFrame(playerEdges);
        // Advance dying.t close to respawnDelay (2.3s) without inflating the trace.
        while (cb.dying && cb.dying.t < 2.25) g.update(DT);
        let respawnSeeded = false;
        for (let i = 0; i < 30; i++) {
          if (!respawnSeeded && g.fade.dir > 0 && g.fade.a + DT * 4 >= 1) {
            pc.dashCd = 0.35;
            pc.dashShield = 0.15;
            pc.atkBuffer = 0.14;
            pc.dashBuffer = 0.1;
            pc.buffer = 0.1;
            cb.hurtFlash = 0.35;
            respawnSeeded = true;
          }
          stepCombatFrame(playerEdges);
        }
        if (!respawnSeeded || cb.dying !== null) {
          throw new Error('combatTrace: respawn area change did not complete');
        }

        // ── Segment 3: wardAndInvuln ────────────────────────────────────────
        // - Blessing of Embers ward absorbing a live 2-damage Guardian slam in-frame
        // - second in-frame hit during invulnerability ignored
        // - after invulnerability expires: TWO overlapping shockwaves on the SAME frame (proves vulnerable is live, not cached)
        // - after invulnerability expires again: hit during a dash ignored
        const wardAndInvuln = [];
        resetCombatSeg(0xc301, { area: 'crypt', spawn: 'shrine2', guardianDefeated: false, blessing: 'ward' });
        const bossW = ar.boss;
        if (!bossW) throw new Error('combatTrace: no guardian for wardAndInvuln');
        // Wake Guardian and position at slam range (52 px: > sweepRange 44, < slamRange 74).
        placePlayer(bossW.x - 52);
        let slamReady = false;
        for (let i = 0; i < 1800; i++) {
          cb.inv = 1;
          if (bossW.state === 'idle') placePlayer(bossW.x - 52);
          g.update(DT);
          if (bossW.state === 'slamWind' && bossW.t >= 0.66) {
            slamReady = true;
            break;
          }
        }
        if (!slamReady) throw new Error('combatTrace: guardian did not reach slamWind (state=' + bossW.state + ')');
        // Move within slam box (33 px left of boss) right before active slam frames!
        placePlayer(bossW.x - 26);
        cb.ward = 1;
        cb.hp = g.maxHp;
        cb.inv = 0;
        let wardAbsorbed = false;
        for (let i = 0; i < 20; i++) {
          const prevWard = cb.ward;
          stepCombatFrame(wardAndInvuln, [bossW]);
          if (prevWard === 1 && cb.ward === 0) wardAbsorbed = true;
        }
        if (!wardAbsorbed || cb.hp !== g.maxHp) {
          throw new Error('combatTrace: ward did not absorb 2-damage Guardian slam (ward=' + cb.ward + ', hp=' + cb.hp + ')');
        }

        // Remove boss for clean deterministic shockwave tests:
        // (a) hit during invulnerability -> ignored
        g.foes = [];
        ar.shocks = [];
        ar.shocks.push({ x: g.player.x + g.player.w / 2 + 8, y: g.player.y + g.player.h, dir: -1, t: 0 });
        for (let i = 0; i < 8; i++) stepCombatFrame(wardAndInvuln);
        if (cb.hp !== g.maxHp) throw new Error('combatTrace: hit during invulnerability dealt damage');

        // (b) step until inv expires, then push TWO overlapping shockwaves on the exact same frame
        while (cb.inv > 0) g.update(DT);
        ar.shocks = [];
        g.feel.reset();
        const cxSame = g.player.x + g.player.w / 2;
        const fySame = g.player.y + g.player.h;
        ar.shocks.push({ x: cxSame + 6, y: fySame, dir: -1, t: 0 });
        ar.shocks.push({ x: cxSame - 6, y: fySame, dir: 1, t: 0 });
        for (let i = 0; i < 12; i++) stepCombatFrame(wardAndInvuln);
        if (cb.hp !== g.maxHp - 1) {
          throw new Error('combatTrace: same-frame double hit should deal exactly 1 damage (hp=' + cb.hp + ')');
        }

        // (c) step until inv expires, then dash through a shockwave -> ignored
        while (cb.inv > 0) g.update(DT);
        ar.shocks = [];
        g.feel.reset();
        pc.dashCd = 0;
        g.input.pressed.add('dash');
        ar.shocks.push({ x: g.player.x + g.player.w / 2 + 10, y: g.player.y + g.player.h, dir: -1, t: 0 });
        const hpBeforeDashHit = cb.hp;
        for (let i = 0; i < 14; i++) stepCombatFrame(wardAndInvuln);
        if (cb.hp !== hpBeforeDashHit || cb.inv !== 0) {
          throw new Error('combatTrace: hit during dash was not ignored');
        }

        // ── Segment 4: bladeAndBreakables ───────────────────────────────────
        // - blade vs live Skeleton (base and Bloodstone) through kill and drop, overlapping for multiple active frames
        // - blade vs training dummy (impact weight 0.3)
        // - blade vs urn, hollow wall (3 hits -> broken), and Aurelheim barricade (2 hits -> broken)
        const bladeAndBreakables = [];

        const runSkeletonKill = (seed, relics) => {
          resetCombatSeg(seed, { area: 'crypt', spawn: 'entry', relics });
          const f = g.foes.find((x) => x.kind === 'skeleton');
          if (!f) throw new Error('combatTrace: no skeleton for kill');
          g.foes = [f];
          placePlayer(f.x - 20);
          // Let skeleton rise past hittable threshold naturally.
          for (let i = 0; i < 40; i++) {
            g.update(DT);
            if (f.hurtbox()) break;
          }
          if (!f.hurtbox()) throw new Error('combatTrace: skeleton did not become hittable');
          cb.inv = 0;
          cb.hurtT = 0;
          g.feel.reset();
          for (let swingIdx = 0; swingIdx < 4 && !f.dead; swingIdx++) {
            // Re-position cleanly in front of skeleton (it gets knocked back on each hit) and swing.
            placePlayer(f.x - 18);
            pc.facing = 1;
            g.input.pressed.add('attack');
            for (let i = 0; i < 18; i++) stepCombatFrame(bladeAndBreakables, [f]);
          }
          if (!f.dead) throw new Error('combatTrace: skeleton did not die (relics=' + relics.join(',') + ', hp=' + f.hp + ')');
        };
        runSkeletonKill(0xc401, []);
        runSkeletonKill(0xc402, ['bloodstone']);

        // 4c. Blade vs training dummy in kingdom
        resetCombatSeg(0xc403, { area: 'kingdom', spawn: 'start' });
        const dummy = g.foes.find((f) => f.kind === 'dummy');
        if (!dummy) throw new Error('combatTrace: dummy not found in kingdom');
        placePlayer(dummy.x - 22);
        pc.facing = 1;
        g.input.pressed.add('attack');
        for (let i = 0; i < 16; i++) stepCombatFrame(bladeAndBreakables, [dummy]);

        // 4d. Blade vs urn and hollow wall in crypt
        resetCombatSeg(0xc404, { area: 'crypt', spawn: 'entry' });
        g.foes = [];
        const urn = g.ents.find((e) => e.kind === 'urn' && !e.done);
        if (!urn) throw new Error('combatTrace: urn not found in crypt');
        placePlayer(urn.x - 18);
        pc.facing = 1;
        g.input.pressed.add('attack');
        for (let i = 0; i < 12; i++) stepCombatFrame(bladeAndBreakables, [], () => 'u:' + (urn.done ? 1 : 0));
        if (!urn.done) throw new Error('combatTrace: urn did not break');

        // Hollow wall at col 103, rows 3..5; stand on ledge col 101..102 row 6 (y = 6 * 16 - h = 74)
        placePlayer(102 * 16 - 4, 6 * 16 - g.player.h);
        g.player.grounded = true;
        pc.facing = 1;
        for (let s = 0; s < 3; s++) {
          g.input.pressed.add('attack');
          for (let i = 0; i < 18; i++) {
            stepCombatFrame(bladeAndBreakables, [], () => 'w:' + gr.cracked.hits + '/' + (gr.cracked.broken ? 1 : 0));
          }
        }
        if (!gr.cracked.broken) throw new Error('combatTrace: hollow wall did not break (hits=' + gr.cracked.hits + ')');

        // ── Segment 5: cryptHazards ─────────────────────────────────────────
        // - timed spike (damage + upward bounce vy = -230)
        // - pit spike at full health (damage + pitReturn), then again while invulnerable (0 damage + pitReturn)
        // - pendulum hit
        const cryptHazards = [];
        resetCombatSeg(0xc501, { area: 'crypt', spawn: 'cloister', time: 1.6 });
        g.foes = [];
        // 5a. Timed spike at col 73, row 11 (bared at time=1.6 since (1.6 + 73*0.04)%2.4 = 2.12 in [1.5, 2.3))
        placePlayer(73 * 16 + 2);
        for (let i = 0; i < 14; i++) stepCombatFrame(cryptHazards);
        if (cb.hp !== g.maxHp - 1) throw new Error('combatTrace: timed spike did not hurt player');

        // 5b. Pit spike at full health, then again while invulnerable
        resetCombatSeg(0xc502, { area: 'crypt', spawn: 'entry' });
        g.foes = [];
        // Stand on solid col 47 (row 12) for 2 frames so tp.safe records solid footing.
        placePlayer(47 * 16 - 4);
        stepCombatFrame(cryptHazards);
        stepCombatFrame(cryptHazards);
        const safeX = tp.safe.x;
        // Fall onto pit spike at col 48, row 13 (spike box y=216..224) while airborne so tp.safe stays on col 47.
        placePlayer(48 * 16 + 2, 13 * 16 + 10 - g.player.h);
        g.player.grounded = false;
        g.player.vy = 80;
        for (let i = 0; i < 24; i++) stepCombatFrame(cryptHazards);
        if (cb.hp !== g.maxHp - 1 || Math.abs(g.player.x - safeX) > 2 || cb.inv <= 0) {
          throw new Error('combatTrace: first pit spike did not damage & return with inv remaining (hp=' + cb.hp + ', inv=' + cb.inv + ', x=' + g.player.x + ')');
        }
        // While still invulnerable, fall onto the pit spike again: 0 damage, STILL triggers pitReturn!
        const hpBeforeSecondPit = cb.hp;
        placePlayer(48 * 16 + 2, 13 * 16 + 10 - g.player.h);
        g.player.grounded = false;
        g.player.vy = 80;
        for (let i = 0; i < 24; i++) stepCombatFrame(cryptHazards);
        if (cb.hp !== hpBeforeSecondPit || Math.abs(g.player.x - safeX) > 2) {
          throw new Error('combatTrace: invulnerable pit spike did not return safely (hp=' + cb.hp + ', x=' + g.player.x + ')');
        }

        // 5c. Pendulum blade at { x: 960, y: 30, len: 92, amp: 0.85, period: 2.2, offset: 0 }
        // At time = 0, blade head is directly at (960, 130).
        resetCombatSeg(0xc503, { area: 'crypt', spawn: 'entry', time: 0 });
        g.foes = [];
        placePlayer(955, 118);
        g.player.grounded = false;
        for (let i = 0; i < 12; i++) stepCombatFrame(cryptHazards);
        if (cb.hp !== g.maxHp - 1) throw new Error('combatTrace: pendulum did not hurt player');

        // ── Segment 6: aurelheimCombat ──────────────────────────────────────
        // - Aurelheim barricade broken (2 hits -> broken)
        // - projectile while vulnerable (consumed + damage) and while invulnerable (flies on, 0 damage)
        // - Royal Judgment beam and Sacred Dominion floor rune
        // - lethal hit in Aldric fight -> startAldricDefeat(false) instead of die() (plus hurtFlash ticking on dt during slowmo!)
        const aurelheimCombat = [];
        await g.preloadAurelheim();
        g.save.progress.flags.guardian = true;
        g.fade = { a: 0, dir: 0, then: null };
        g.transitioning = false;
        g.save.progress.flags.maera = true;
        g.save.progress.flags.sorenna = true;
        g.enterAurelheim();
        for (let i = 0; i < 60 && g.area.id !== 'aurelheim'; i++) g.update(DT);
        if (g.area.id !== 'aurelheim') throw new Error('combatTrace: failed to enter aurelheim');

        // 6a. Aurelheim barricade at col 83 (rows 10..11, floor at row 12 -> y = 192)
        resetCombatSeg(0xc601, { x: 83 * 16 - 20, facing: 1 });
        const bar = g.auBarricades.find((b) => b.col === 83);
        if (!bar) throw new Error('combatTrace: garden barricade not found');
        const savedFoes = g.foes;
        g.foes = [];
        for (let s = 0; s < 2; s++) {
          g.input.pressed.add('attack');
          for (let i = 0; i < 18; i++) {
            stepCombatFrame(aurelheimCombat, [], () => 'b:' + bar.hits + '/' + (bar.broken ? 1 : 0));
          }
        }
        if (!bar.broken) throw new Error('combatTrace: aurelheim barricade did not break (hits=' + bar.hits + ')');

        // 6b. Projectile while vulnerable (consumed), then projectile while invulnerable (passes through unconsumed)
        resetCombatSeg(0xc602, { x: 160, facing: 1 });
        g.foes = [];
        g.api.spawnProjectile({ kind: 'arrow', x: g.player.x + g.player.w / 2 + 12, y: g.player.y + 10, vx: -180, vy: 0, damage: 1 });
        for (let i = 0; i < 10; i++) {
          stepCombatFrame(aurelheimCombat, [], () => 'p:' + g.auProjectiles.length);
        }
        if (cb.hp !== g.maxHp - 1 || g.auProjectiles.length !== 0) {
          throw new Error('combatTrace: vulnerable projectile did not hit and vanish');
        }
        // Now while still invulnerable, shoot an arrow straight through the player: must NOT vanish!
        g.api.spawnProjectile({ kind: 'arrow', x: g.player.x + g.player.w / 2 + 10, y: g.player.y + 10, vx: -180, vy: 0, damage: 1 });
        for (let i = 0; i < 8; i++) {
          stepCombatFrame(aurelheimCombat, [], () => 'p:' + g.auProjectiles.length);
        }
        if (cb.hp !== g.maxHp - 1 || g.auProjectiles.length !== 1) {
          throw new Error('combatTrace: invulnerable projectile was wrongly consumed or dealt damage (len=' + g.auProjectiles.length + ')');
        }

        // 6c. Royal Judgment beam and Sacred Dominion floor rune
        resetCombatSeg(0xc603, { x: 160, facing: 1 });
        g.foes = [];
        g.api.spawnBeam(g.player.x + g.player.w / 2, g.player.y + g.player.h, 0.05, false);
        for (let i = 0; i < 14; i++) stepCombatFrame(aurelheimCombat, [], () => 'bm:' + g.auBeams.length);
        if (cb.hp !== g.maxHp - 1) throw new Error('combatTrace: beam did not hurt player');

        resetCombatSeg(0xc604, { x: 160, facing: 1 });
        g.foes = [];
        g.api.spawnRune(g.player.x + g.player.w / 2, g.player.y + g.player.h, 0.05, false);
        for (let i = 0; i < 14; i++) stepCombatFrame(aurelheimCombat, [], () => 'rn:' + g.auRunes.length);
        if (cb.hp !== g.maxHp - 1) throw new Error('combatTrace: rune did not hurt player');

        // 6d. Lethal hit in King Aldric fight -> defeat sequence instead of die(), plus hurtFlash ticking on dt during slowmo!
        g.foes = savedFoes;
        resetCombatSeg(0xc605, { x: 258 * 16, facing: 1 });
        const king = g.aldric;
        if (!king) throw new Error('combatTrace: King Aldric not found');
        // Step in Sunlit Court past arena trigger (col 257) so arena enters 'intro', then finish intro dialogue -> 'fight'.
        g.update(DT);
        if (g.ui.busy) g.ui.endDialogue();
        g.update(DT);
        if (ar.arena !== 'fight') throw new Error('combatTrace: Aldric arena did not enter fight (arena=' + ar.arena + ')');
        cb.hp = 1;
        cb.inv = 0;
        cb.ward = 0;
        g.feel.reset();
        g.api.spawnBeam(g.player.x + g.player.w / 2, g.player.y + g.player.h, 0.03, true);
        for (let i = 0; i < 20; i++) {
          stepCombatFrame(aurelheimCombat, [king], () => 'df:' + (g.defeatSeq ? g.defeatSeq.stage : 'none'));
        }
        if (!g.defeatSeq || cb.dying !== null || cb.hp !== 0) {
          throw new Error('combatTrace: Aldric lethal hit did not start defeatSeq (defeatSeq=' + Boolean(g.defeatSeq) + ', dying=' + Boolean(cb.dying) + ', hp=' + cb.hp + ')');
        }

        return {
          liveHitAndShove,
          playerEdges,
          wardAndInvuln,
          bladeAndBreakables,
          cryptHazards,
          aurelheimCombat,
        };
      } finally {
        Math.random = origRandom;
        g.r.drawFeet = origDrawFeet;
        g.r.draw = origDraw;
      }
    })()`);

    assertNoErrors('combat trace');

    // 10. Seeded loot trace on a fresh page (runs after all existing
    //     measurements, player trace and combat trace so no earlier value can shift).
    await cdp.evaluate<void>(`try { localStorage.removeItem('yf:adventure'); } catch {}`);
    await cdp.send('Page.navigate', { url: baseUrl });
    await waitFor(
      `document.readyState === 'complete' && Boolean(document.querySelector('[data-start]'))`,
      'fresh title ready for loot trace',
    );
    await beginFromTitle(cdp, waitFor);
    await waitFor(
      `Boolean(window.__game) && Boolean(document.querySelector('[data-adv-loading]')?.hidden)`,
      'fresh game mounted for loot trace',
    );

    const lootTrace = await cdp.evaluate<Record<string, string[]>>(`(async () => {
      const DT = 1 / 60;
      const g = window.__game;
      g.rng = { next: () => Math.random() }; // gameplay draws follow this page's Math.random stub (T-011)
      const pc = g.pc;
      const cb = g.combat;
      const lt = g.loot;
      const tp = g.traps;
      const ar = g.bossArena;
      const gr = g.grid;
      g.loop.stop();

      // Preload Aurelheim BEFORE any segment opens a chest or defeats the Guardian so no
      // real-time later() setTimeout callback can ever fire during an await mid-trace.
      await g.preloadAurelheim();

      const makeSeeded = (seed) => {
        let s = seed >>> 0;
        return () => {
          s = (s + 0x6d2b79f5) >>> 0;
          let t = Math.imul(s ^ (s >>> 15), 1 | s);
          t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
          return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
        };
      };

      // Deterministic 64-bit hex fingerprint (two independent 32-bit mixers) for long per-frame lists.
      const hashList = (items) => {
        let h1 = 0x811c9dc5 >>> 0;
        let h2 = 0x9e3779b9 >>> 0;
        for (let i = 0; i < items.length; i++) {
          const str = items[i];
          for (let j = 0; j < str.length; j++) {
            const c = str.charCodeAt(j);
            h1 = Math.imul(h1 ^ c, 0x01000193) >>> 0;
            h2 = Math.imul((h2 + c + ((h2 << 6) >>> 0) + (h2 >>> 2)) >>> 0, 0x85ebca6b) >>> 0;
          }
          h1 = Math.imul(h1 ^ 0xff, 0x01000193) >>> 0;
          h2 = Math.imul(h2 ^ 0xa5, 0xc2b2ae35) >>> 0;
        }
        return items.length + '#' + h1.toString(16).padStart(8, '0') + h2.toString(16).padStart(8, '0');
      };

      const origRandom = Math.random;
      let rngCalls = 0;
      let seededFn = makeSeeded(0x10070001);
      Math.random = () => {
        rngCalls++;
        return seededFn();
      };

      const origMarkDirty = g.saves.markDirty.bind(g.saves);
      let saveWrites = 0;
      g.saves.markDirty = () => {
        saveWrites++;
        return origMarkDirty();
      };

      const origFxEmit = g.fx.emit.bind(g.fx);
      let fxEmits = 0;
      g.fx.emit = (...args) => {
        fxEmits++;
        return origFxEmit(...args);
      };

      const origDrawFeet = g.r.drawFeet.bind(g.r);
      const origDraw = g.r.draw.bind(g.r);
      const origGlow = g.r.glow.bind(g.r);
      const origLight = g.lighting.light.bind(g.lighting);

      let drawLog = [];
      let glowLog = [];
      let lightLog = [];
      let inDrawFeet = false;
      const isPickupSprite = (key) => key.startsWith('prop.soul.') || key.startsWith('prop.flask.') || key.startsWith('relic.');
      const fmtDraw = (tag, key, x, y, flip, alpha, tint) =>
        tag + ':' + key + '@' + x + ',' + y + ',' + (flip ? 1 : 0) + ',' + (alpha === undefined ? 1 : alpha) + ',' + (tint ?? '');

      g.r.drawFeet = (key, x, y, flip = false, alpha = 1, tint) => {
        if (isPickupSprite(key)) drawLog.push(fmtDraw('F', key, x, y, flip, alpha, tint));
        inDrawFeet = true;
        try {
          return origDrawFeet(key, x, y, flip, alpha, tint);
        } finally {
          inDrawFeet = false;
        }
      };
      g.r.draw = (key, x, y, flip = false, alpha = 1, tint) => {
        if (!inDrawFeet && isPickupSprite(key)) drawLog.push(fmtDraw('D', key, x, y, flip, alpha, tint));
        return origDraw(key, x, y, flip, alpha, tint);
      };
      g.r.glow = (key, x, y, alpha = 1) => {
        glowLog.push(key + '@' + x + ',' + y + ',' + alpha);
        return origGlow(key, x, y, alpha);
      };
      g.lighting.light = (x, y, radius, strength = 1) => {
        lightLog.push(x + ',' + y + ',' + radius + ',' + strength);
        return origLight(x, y, radius, strength);
      };

      const placePlayer = (x, yOpt) => {
        const groundY = gr.groundBelow(x);
        g.player.x = x;
        g.player.y = yOpt !== undefined ? yOpt : groundY - g.player.h;
        g.player.vx = 0;
        g.player.vy = 0;
        g.player.grounded = yOpt === undefined;
        g.look = pc.facing * 24;
        g.cam.x = g.clampCam(g.player.x - g.r.w / 2);
        g.prev = { x: g.player.x, y: g.player.y, cam: g.cam.x };
      };

      const resetLootSeg = (seed, opts = {}) => {
        seededFn = makeSeeded(seed);
        if (g.ui.panelOpen) {
          g.ui.closePanel();
          g.loop.stop();
        }
        if (g.ui.busy) g.ui.endDialogue();
        g.save.character.relics = [...(opts.relics ?? [])];
        g.save.character.souls = opts.souls ?? 0;
        g.save.progress.chests = [...(opts.chests ?? [])];
        g.save.progress.flags.guardian = Boolean(opts.guardianDefeated);
        g.save.progress.flags.ossuary = false;
        g.fade = { a: 0, dir: 0, then: null };
        g.transitioning = false;
        g.defeatSeq = null;
        if (opts.area && opts.area !== 'aurelheim') {
          g.enter(opts.area, opts.spawn ?? 'entry', false);
        }
        g.blessing = opts.blessing ?? null;
        cb.ward = opts.ward !== undefined ? opts.ward : g.blessing === 'ward' ? 1 : 0;
        cb.hp = opts.hp ?? g.maxHp;
        cb.inv = 0;
        cb.hurtT = 0;
        cb.shoveT = 0;
        cb.hurtFlash = 0;
        cb.dying = null;
        tp.returning = false;
        g.sitting = false;
        g.resting = 0;
        g.awakeningT = 0;
        g.transitioning = false;
        g.fade = { a: 0, dir: 0, then: null };
        g.time = opts.time ?? 0;
        g.feel.reset();
        g.input.uiCapture = false;
        g.input.clear();
        if (!opts.keepPickups) lt.pickups = [];
        ar.shocks = [];
        g.tip = null;
        g.ui.title.textContent = '';
        pc.atk = null;
        pc.atkBuffer = 0;
        pc.dash = null;
        pc.dashBuffer = 0;
        pc.dashCd = 0;
        pc.dashShield = 0;
        pc.airDash = true;
        pc.facing = opts.facing ?? 1;
        pc.anim = { name: 'idle', frame: 0, t: 0 };
        pc.ghosts = [];
        pc.ghostT = 0;
        pc.coyote = 0.1;
        pc.buffer = 0;
        if (opts.x !== undefined) {
          placePlayer(opts.x, opts.y);
          if (opts.grounded !== undefined) g.player.grounded = opts.grounded;
        }
      };

      const stepLootFrame = (out) => {
        rngCalls = 0;
        saveWrites = 0;
        fxEmits = 0;
        drawLog = [];
        glowLog = [];
        lightLog = [];
        g.update(DT);
        g.render(1);
        const p = g.player;
        const pkStrings = lt.pickups.map(
          (k) => k.kind + ',' + (k.id ?? '') + ',' + k.x + ',' + k.y + ',' + k.vx + ',' + k.vy + ',' + k.t + ',' + (k.taken ? 1 : 0),
        );
        const titleText = (g.ui.title.textContent ?? '').replace(/\|/g, '/');
        out.push(
          p.x + ',' + p.y + ',' + p.vx + ',' + p.vy + ',' + (p.grounded ? 1 : 0) +
          '|' + cb.hp + ',' + g.maxHp + ',' + g.cam.x +
          '|' + g.save.character.souls + ';' + g.save.character.relics.join(',') + ';' + g.save.progress.chests.join(',') +
          '|' + hashList(pkStrings) +
          '|' + saveWrites + ',' + fxEmits + ',' + rngCalls +
          '|' + titleText +
          '|' + hashList(drawLog) +
          '|' + hashList(glowLog) +
          '|' + hashList(lightLog),
        );
      };

      try {
        // ── Segment 1: dropsAndMotion ───────────────────────────────────────
        // - skeleton killed by blade: souls scatter, bounce, settle, magnetise & collect as player walks up
        // - souls falling off Bone Corridor dais ledge to floor below + off-screen pickup (updated, not drawn)
        // - urn broken by blade and its souls collected
        // - souls within magnet reach while player is dying, through respawn that clears them
        const dropsAndMotion = [];

        // 1a. Skeleton kill -> souls scatter, bounce, settle, then walk up to pull & collect
        resetLootSeg(0x10a1, { area: 'crypt', spawn: 'entry' });
        const skel = g.foes.find((f) => f.kind === 'skeleton');
        if (!skel) throw new Error('lootTrace: no skeleton in crypt');
        g.foes = [skel];
        placePlayer(skel.x - 20);
        for (let i = 0; i < 40 && !skel.hurtbox(); i++) g.update(DT);
        skel.hp = 1;
        cb.inv = 0; cb.hurtT = 0; g.feel.reset();
        lt.pickups = [];
        placePlayer(skel.x - 18);
        pc.facing = 1;
        g.input.pressed.add('attack');
        // Record kill + initial scatter & bounce
        for (let i = 0; i < 28; i++) stepLootFrame(dropsAndMotion);
        if (lt.pickups.filter((k) => k.kind === 'soul').length < 3) {
          throw new Error('lootTrace: skeleton kill did not drop >= 3 souls');
        }
        // Walk toward dropped souls so magnet pulls and collects them
        g.input.down.add('right');
        for (let i = 0; i < 36; i++) stepLootFrame(dropsAndMotion);
        g.input.down.clear();
        if (g.save.character.souls <= 0) throw new Error('lootTrace: skeleton souls were not collected');

        // 1b. Souls falling off dais ledge (col 31 row 10 -> floor row 12) + off-screen pickup
        resetLootSeg(0x10a2, { area: 'crypt', spawn: 'entry' });
        g.foes = [];
        placePlayer(29 * 16, 10 * 16 - g.player.h);
        g.player.grounded = true;
        // Ledge drop soul falling off right edge of col 31 (x = 512) down to floor row 12 (y = 192)
        lt.pickups.push({ kind: 'soul', x: 506, y: 152, vx: 45, vy: -30, t: 0, taken: false });
        // Off-screen soul far to the right (x = 1200): updated (falls & bounces) but culled from draws/glows
        lt.pickups.push({ kind: 'soul', x: 1200, y: 160, vx: 0, vy: 0, t: 0.5, taken: false });
        for (let i = 0; i < 30; i++) stepLootFrame(dropsAndMotion);
        if (lt.pickups[0].y < 185) throw new Error('lootTrace: ledge soul did not fall to floor below (y=' + lt.pickups[0].y + ')');

        // 1c. Urn broken by blade, souls collected (seed chosen so urn soul-count draw differs before vs after clay burst)
        resetLootSeg(0x10a5, { area: 'crypt', spawn: 'entry' });
        g.foes = [];
        const urn = g.ents.find((e) => e.kind === 'urn' && !e.done);
        if (!urn) throw new Error('lootTrace: no urn in crypt');
        placePlayer(urn.x - 18);
        pc.facing = 1;
        g.input.pressed.add('attack');
        for (let i = 0; i < 16; i++) stepLootFrame(dropsAndMotion);
        if (!urn.done) throw new Error('lootTrace: urn did not break');
        g.input.down.add('right');
        for (let i = 0; i < 36; i++) stepLootFrame(dropsAndMotion);
        g.input.down.clear();
        if (g.save.character.souls <= 0) throw new Error('lootTrace: urn souls not collected');

        // 1d. Souls within magnet reach while dying, through respawn that clears them
        resetLootSeg(0x10a4, { area: 'crypt', spawn: 'shrine1', hp: 1 });
        g.foes = [];
        g.checkpoint = { area: 'crypt', spawn: 'shrine1' };
        const pxD = g.player.x + g.player.w / 2;
        const pyD = g.player.y + g.player.h / 2;
        lt.pickups.push({ kind: 'soul', x: pxD + 30, y: pyD, vx: 0, vy: 0, t: 0.6, taken: false });
        lt.pickups.push({ kind: 'soul', x: pxD - 30, y: pyD, vx: 0, vy: 0, t: 0.6, taken: false });
        ar.shocks.push({ x: pxD + 10, y: g.player.y + g.player.h, dir: -1, t: 0 });
        for (let i = 0; i < 18; i++) stepLootFrame(dropsAndMotion);
        if (!cb.dying) throw new Error('lootTrace: player did not die');
        while (cb.dying && cb.dying.t < 2.25) g.update(DT);
        for (let i = 0; i < 24; i++) stepLootFrame(dropsAndMotion);
        if (cb.dying !== null) throw new Error('lootTrace: respawn did not finish');
        if (lt.pickups.some((k) => k.kind === 'soul')) throw new Error('lootTrace: respawn did not clear souls');

        // ── Segment 2: blessingAndCompaction ────────────────────────────────
        // - doubled drop under Blessing of Souls
        // - Guardian defeat under Blessing of Souls: hits 40-soul cap; after dyingDuration, winBoss() spawns relic inside foe loop (saved at once, T-019) -> rises & collected
        // - compaction: <= 60 entries (some taken) stays uncompacted; > 60 compacts keeping untaken order
        const blessingAndCompaction = [];

        // 2a. Doubled drop (6 -> 12 souls) under Blessing of Souls
        resetLootSeg(0x10b1, { area: 'crypt', spawn: 'shrine2', blessing: 'souls', guardianDefeated: false });
        lt.drop(g.player.x + 20, g.player.y, 6, 0);
        for (let i = 0; i < 4; i++) stepLootFrame(blessingAndCompaction);
        if (lt.pickups.filter((k) => k.kind === 'soul').length !== 12) {
          throw new Error('lootTrace: Blessing of Souls did not double 6 -> 12');
        }

        // 2b. Guardian defeat under Blessing of Souls (30 * 2 -> capped to 40 souls + flask; then relic rises inside foe loop -> granted!)
        const boss = ar.boss;
        if (!boss) throw new Error('lootTrace: Guardian not found');
        lt.pickups = [];
        placePlayer(boss.x - 28);
        for (let i = 0; i < 120 && boss.state !== 'idle'; i++) g.update(DT);
        boss.hp = 1;
        cb.hp = g.maxHp; cb.inv = 0; cb.hurtT = 0; cb.shoveT = 0; g.feel.reset();
        placePlayer(boss.x - 28);
        pc.facing = 1;
        g.input.pressed.add('attack');
        // Record kill frame + 4 frames (40-soul cap + 1 flask!)
        for (let i = 0; i < 8; i++) stepLootFrame(blessingAndCompaction);
        const bossSouls = lt.pickups.filter((k) => k.kind === 'soul').length;
        if (bossSouls !== 40) throw new Error('lootTrace: Guardian drop under Blessing of Souls expected 40 souls, got ' + bossSouls);
        // Advance Guardian dying timer close to dyingDuration (1.7s) without inflating trace frames
        while (!boss.gone && boss.t < 1.64) g.update(DT);
        // Step through winBoss() creating the relic INSIDE the foe loop (catches updatePickups-before-foe-loop break!)
        // and let it rise for a few frames (crypt darkness draws radius-40 relic light!)
        let relicSpawned = false;
        for (let i = 0; i < 14; i++) {
          stepLootFrame(blessingAndCompaction);
          if (lt.pickups.some((k) => k.kind === 'relic')) relicSpawned = true;
        }
        if (!relicSpawned) throw new Error('lootTrace: Guardian relic did not spawn from winBoss()');
        // Fast-forward relic rise near 0.9s, then record fly-in and collection + grant!
        const relicP = lt.pickups.find((k) => k.kind === 'relic');
        relicP.t = 0.88;
        let postGrant = -1;
        for (let i = 0; i < 80; i++) {
          stepLootFrame(blessingAndCompaction);
          if (relicP.taken) {
            postGrant++;
            if (postGrant >= 2) break;
          }
        }
        if (g.save.character.relics.length !== 1 || !relicP.taken) {
          throw new Error('lootTrace: Guardian relic was not collected (relics=' + g.save.character.relics.length + ')');
        }

        // 2c. Compaction threshold: 60 pickups (10 taken) does NOT compact; 62 pickups DOES compact to 52
        resetLootSeg(0x10b2, { area: 'crypt', spawn: 'entry' });
        g.foes = [];
        for (let i = 0; i < 60; i++) {
          lt.pickups.push({ kind: 'soul', x: 500 + (i % 10) * 4, y: 180, vx: 0, vy: 0, t: 0, taken: i < 10 });
        }
        stepLootFrame(blessingAndCompaction);
        if (lt.pickups.length !== 60) throw new Error('lootTrace: compacted early at length 60 (len=' + lt.pickups.length + ')');
        lt.pickups.push({ kind: 'soul', x: 540, y: 180, vx: 0, vy: 0, t: 0, taken: false });
        lt.pickups.push({ kind: 'soul', x: 544, y: 180, vx: 0, vy: 0, t: 0, taken: false });
        stepLootFrame(blessingAndCompaction);
        if (lt.pickups.length !== 52) throw new Error('lootTrace: did not compact at length 62 -> 52 (len=' + lt.pickups.length + ')');

        // ── Segment 3: flasks ───────────────────────────────────────────────
        // - flask at full health stays, then drunk after a hit
        // - heal capped at maxHp, with and without Emberheart
        // - two flasks reached on same frame 2 hearts down -> only first drunk
        // - crypt placed flask (col 114) drunk immediately when hurt player reaches it
        // - dropped flask not collected before collectDelay (0.3s) even when hurt
        const flasks = [];

        // 3a. Full health flask stays, then drunk after hit (capped at maxHp = 5)
        resetLootSeg(0x10c1, { area: 'crypt', spawn: 'entry' });
        g.foes = [];
        const pxF = g.player.x + g.player.w / 2;
        const pyF = g.player.y + g.player.h;
        lt.pickups.push({ kind: 'flask', x: pxF, y: pyF, vx: 0, vy: 0, t: 0.5, taken: false });
        for (let i = 0; i < 3; i++) stepLootFrame(flasks);
        if (lt.pickups[0].taken) throw new Error('lootTrace: flask was drunk at full health');
        cb.hurtPlayer(1, pxF - 20);
        g.feel.hitstop = 0;
        g.player.vx = 0; g.player.vy = 0;
        placePlayer(g.player.x);
        lt.pickups[0].x = g.player.x + g.player.w / 2;
        lt.pickups[0].y = g.player.y + g.player.h;
        for (let i = 0; i < 3; i++) stepLootFrame(flasks);
        if (!lt.pickups[0].taken || cb.hp !== 5) throw new Error('lootTrace: flask not drunk after hit or not capped at 5');

        // 3b. Dropped flask not collected before collectDelay (0.3s) even when hurt
        resetLootSeg(0x10c2, { area: 'crypt', spawn: 'entry', hp: 3 });
        g.foes = [];
        lt.pickups.push({ kind: 'flask', x: g.player.x + g.player.w / 2, y: g.player.y + g.player.h, vx: 0, vy: 0, t: 0, taken: false });
        for (let i = 0; i < 20; i++) stepLootFrame(flasks);
        if (!lt.pickups[0].taken || cb.hp !== 5) throw new Error('lootTrace: dropped flask did not heal after collectDelay');

        // 3c. Heal capped at maxHp WITH Emberheart (maxHp = 6, hp = 5 -> 6)
        resetLootSeg(0x10c3, { area: 'crypt', spawn: 'entry', relics: ['emberheart'], hp: 5 });
        g.foes = [];
        lt.pickups.push({ kind: 'flask', x: g.player.x + g.player.w / 2, y: g.player.y + g.player.h, vx: 0, vy: 0, t: 0.5, taken: false });
        stepLootFrame(flasks);
        if (cb.hp !== 6 || g.maxHp !== 6) throw new Error('lootTrace: Emberheart flask heal expected hp=6/6');

        // 3d. Two flasks on SAME frame 2 hearts down (hp=3, maxHp=5) -> only first drunk!
        resetLootSeg(0x10c4, { area: 'crypt', spawn: 'entry', hp: 3 });
        g.foes = [];
        const px2 = g.player.x + g.player.w / 2;
        const py2 = g.player.y + g.player.h;
        lt.pickups.push({ kind: 'flask', x: px2, y: py2, vx: 0, vy: 0, t: 0.5, taken: false });
        lt.pickups.push({ kind: 'flask', x: px2, y: py2, vx: 0, vy: 0, t: 0.5, taken: false });
        stepLootFrame(flasks);
        stepLootFrame(flasks);
        if (!lt.pickups[0].taken || lt.pickups[1].taken || cb.hp !== 5) {
          throw new Error('lootTrace: two flasks same frame expected only first taken');
        }

        // 3e. Crypt placed flask (col 114, x=1832) drunk immediately when hurt player reaches it
        resetLootSeg(0x10c5, { area: 'crypt', spawn: 'shrine2', hp: 3, keepPickups: true });
        g.foes = [];
        const placedFlask = lt.pickups.find((k) => k.kind === 'flask');
        if (!placedFlask) throw new Error('lootTrace: crypt placed flask missing');
        placePlayer(placedFlask.x - g.player.w / 2);
        stepLootFrame(flasks);
        stepLootFrame(flasks);
        if (!placedFlask.taken || cb.hp !== 5) {
          throw new Error('lootTrace: crypt placed flask not drunk immediately (taken=' + placedFlask.taken + ', t=' + placedFlask.t + ')');
        }

        // ── Segment 4: relics ───────────────────────────────────────────────
        // - relic chest opened with interact: saved as it appears (T-019), rises, hangs, flies in & shown (title card + crypt light r=40)
        // - Emberheart granted at full health (hp 5 -> 6) and when hurt (hp 3 -> 4)
        // - relic chest opened with all relics held -> fallback drop
        // - two relic pickups with same id -> duplicate guard
        // - leaving area while relic rises -> relic kept, chest stays opened (BUG-005 fixed in T-019)
        const relics = [];

        // 4a. Relic chest opened with interact (trial chest at col 52, row 6 -> x=840, y=96)
        resetLootSeg(0x10d1, { area: 'crypt', spawn: 'entry' });
        g.foes = [];
        const trialChest = g.ents.find((e) => e.kind === 'chest' && e.id === 'trial');
        if (!trialChest) throw new Error('lootTrace: trial chest not found');
        placePlayer(trialChest.x - g.player.w / 2, trialChest.y - g.player.h);
        g.player.grounded = true;
        stepLootFrame(relics); // detects g.near = trialChest
        g.input.pressed.add('interact');
        // Record open + rise (6 frames), fast-forward near 0.9s, then record hang -> chase -> grant!
        for (let i = 0; i < 8; i++) stepLootFrame(relics);
        const chestRelic = lt.pickups.find((k) => k.kind === 'relic');
        if (!chestRelic) throw new Error('lootTrace: chest did not spawn relic');
        chestRelic.t = 0.87;
        for (let i = 0; i < 22; i++) {
          stepLootFrame(relics);
          if (chestRelic.taken && i > 6) break;
        }
        if (g.save.character.relics.length !== 1 || !chestRelic.taken) throw new Error('lootTrace: chest relic not granted');

        // 4b. Emberheart granted at full health (5 -> 6) AND when hurt (3 -> 4)
        for (const [seed, startHp, expectHp] of [
          [0x10d2, 5, 6],
          [0x10d3, 3, 4],
        ]) {
          resetLootSeg(seed, {
            area: 'crypt',
            spawn: 'entry',
            relics: ['phantom-sigil', 'bloodstone', 'wanderers-grace'],
            hp: startHp,
          });
          g.foes = [];
          lt.relicFrom(g.player.x + g.player.w / 2, g.player.y + g.player.h / 2);
          // Step 2 frames (records relicFrom RNG & initial rise), then advance to collect
          stepLootFrame(relics);
          stepLootFrame(relics);
          lt.pickups[0].t = 0.89;
          for (let i = 0; i < 12; i++) stepLootFrame(relics);
          if (cb.hp !== expectHp || g.maxHp !== 6 || !g.save.character.relics.includes('emberheart')) {
            throw new Error('lootTrace: Emberheart grant failed (hp=' + cb.hp + ', expect=' + expectHp + ', maxHp=' + g.maxHp + ')');
          }
        }

        // 4c. Relic chest opened with all 4 relics held -> fallback drop (12 souls + 50% flask, no relic)
        resetLootSeg(0x10d4, {
          area: 'crypt',
          spawn: 'entry',
          relics: ['emberheart', 'phantom-sigil', 'bloodstone', 'wanderers-grace'],
        });
        g.foes = [];
        const chestAll = g.ents.find((e) => e.kind === 'chest' && e.id === 'trial');
        placePlayer(chestAll.x - g.player.w / 2, chestAll.y - g.player.h);
        g.player.grounded = true;
        stepLootFrame(relics);
        g.input.pressed.add('interact');
        for (let i = 0; i < 6; i++) stepLootFrame(relics);
        if (lt.pickups.filter((k) => k.kind === 'soul').length !== 12 || lt.pickups.some((k) => k.kind === 'relic')) {
          throw new Error('lootTrace: all-relics chest did not produce 12-soul fallback');
        }

        // 4d. Two relic pickups with the same id -> duplicate guard
        resetLootSeg(0x10d5, { area: 'crypt', spawn: 'entry' });
        g.foes = [];
        const pxR = g.player.x + g.player.w / 2;
        const pyR = g.player.y + g.player.h / 2;
        lt.pickups.push({ kind: 'relic', id: 'bloodstone', x: pxR, y: pyR, vx: 0, vy: 0, t: 0.95, taken: false });
        lt.pickups.push({ kind: 'relic', id: 'bloodstone', x: pxR, y: pyR, vx: 0, vy: 0, t: 0.95, taken: false });
        stepLootFrame(relics);
        stepLootFrame(relics);
        if (g.save.character.relics.length !== 1 || !lt.pickups[0].taken || !lt.pickups[1].taken) {
          throw new Error('lootTrace: duplicate relic guard failed');
        }

        // 4e. Leaving area while relic rises -> relic kept, chest stays opened (BUG-005 fixed in T-019)
        resetLootSeg(0x10d6, { area: 'crypt', spawn: 'entry' });
        g.foes = [];
        const chestBug = g.ents.find((e) => e.kind === 'chest' && e.id === 'trial');
        placePlayer(chestBug.x - g.player.w / 2, chestBug.y - g.player.h);
        g.player.grounded = true;
        stepLootFrame(relics);
        g.input.pressed.add('interact');
        for (let i = 0; i < 4; i++) stepLootFrame(relics);
        g.enter('kingdom', 'crypt', false);
        stepLootFrame(relics);
        stepLootFrame(relics);
        if (lt.pickups.length !== 0 || !g.save.progress.chests.includes('trial') || g.save.character.relics.length !== 1) {
          throw new Error('lootTrace: BUG-005 scenario did not match expected state');
        }

        // ── Segment 5: aurelheimKeepsake ────────────────────────────────────
        // - garden keepsake chest (au-garden-chest): 12 souls and 1 sure flask
        const aurelheimKeepsake = [];
        g.save.progress.flags.guardian = true;
        g.fade = { a: 0, dir: 0, then: null };
        g.transitioning = false;
        g.portalAppearT = 1;
        g.save.progress.flags.maera = true;
        g.save.progress.flags.sorenna = true;
        g.enterAurelheim();
        for (let i = 0; i < 60 && g.area.id !== 'aurelheim'; i++) g.update(DT);
        if (g.area.id !== 'aurelheim') throw new Error('lootTrace: failed to enter aurelheim');

        resetLootSeg(0x10e1, {});
        g.foes = [];
        const gardenChest = g.ents.find((e) => e.kind === 'chest' && e.id === 'au-garden-chest');
        if (!gardenChest) throw new Error('lootTrace: au-garden-chest not found');
        placePlayer(gardenChest.x - g.player.w / 2, gardenChest.y - g.player.h);
        g.player.grounded = true;
        stepLootFrame(aurelheimKeepsake);
        g.input.pressed.add('interact');
        for (let i = 0; i < 16; i++) stepLootFrame(aurelheimKeepsake);
        const auSouls = lt.pickups.filter((k) => k.kind === 'soul').length;
        const auFlasks = lt.pickups.filter((k) => k.kind === 'flask').length;
        if (auSouls !== 12 || auFlasks !== 1) {
          throw new Error('lootTrace: garden keepsake chest expected 12 souls + 1 flask, got ' + auSouls + '/' + auFlasks);
        }

        return { dropsAndMotion, blessingAndCompaction, flasks, relics, aurelheimKeepsake };
      } finally {
        Math.random = origRandom;
        g.saves.markDirty = origMarkDirty;
        g.fx.emit = origFxEmit;
        g.r.drawFeet = origDrawFeet;
        g.r.draw = origDraw;
        g.r.glow = origGlow;
        g.lighting.light = origLight;
      }
    })()`);

    assertNoErrors('loot trace');

    // Fresh page for the seeded trap trace (T-025) so no prior timers or state carry over.
    await cdp.send('Page.navigate', { url: baseUrl });
    await waitFor(
      `document.readyState === 'complete' && Boolean(document.querySelector('[data-start]'))`,
      'title screen ready for trap trace',
    );
    await beginFromTitle(cdp, waitFor);
    await waitFor(
      `Boolean(window.__game) && Boolean(document.querySelector('[data-adv-loading]')?.hidden)`,
      'fresh game mounted for trap trace',
    );

    const trapTrace = await cdp.evaluate<Record<string, string[]>>(`(async () => {
      const DT = 1 / 60;
      const T = 16;
      const g = window.__game;
      g.rng = { next: () => Math.random() }; // gameplay draws follow this page's Math.random stub (T-011)
      const pc = g.pc;
      const cb = g.combat;
      const lt = g.loot;
      const tp = g.traps;
      const ar = g.bossArena;
      const gr = g.grid;
      g.loop.stop();

      // Preload Aurelheim BEFORE any crypt segment enters so no async load resolves mid-trace.
      await g.preloadAurelheim();

      const makeSeeded = (seed) => {
        let s = seed >>> 0;
        return () => {
          s = (s + 0x6d2b79f5) >>> 0;
          let t = Math.imul(s ^ (s >>> 15), 1 | s);
          t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
          return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
        };
      };

      const hashList = (items) => {
        let h1 = 0x811c9dc5 >>> 0;
        let h2 = 0x9e3779b9 >>> 0;
        for (let i = 0; i < items.length; i++) {
          const str = items[i];
          for (let j = 0; j < str.length; j++) {
            const c = str.charCodeAt(j);
            h1 = Math.imul(h1 ^ c, 0x01000193) >>> 0;
            h2 = Math.imul((h2 + c + ((h2 << 6) >>> 0) + (h2 >>> 2)) >>> 0, 0x85ebca6b) >>> 0;
          }
          h1 = Math.imul(h1 ^ 0xff, 0x01000193) >>> 0;
          h2 = Math.imul(h2 ^ 0xa5, 0xc2b2ae35) >>> 0;
        }
        return items.length + '#' + h1.toString(16).padStart(8, '0') + h2.toString(16).padStart(8, '0');
      };

      const origRandom = Math.random;
      let rngCalls = 0;
      let seededFn = makeSeeded(0x7a900001);
      Math.random = () => {
        rngCalls++;
        return seededFn();
      };

      const origFxEmit = g.fx.emit.bind(g.fx);
      let fxEmits = 0;
      g.fx.emit = (...args) => {
        fxEmits++;
        return origFxEmit(...args);
      };

      const origDrawFeet = g.r.drawFeet.bind(g.r);
      const origDraw = g.r.draw.bind(g.r);
      const origEdge = g.lighting.edge.bind(g.lighting);
      const origTranslate = g.r.ctx.translate.bind(g.r.ctx);
      const origRotate = g.r.ctx.rotate.bind(g.r.ctx);

      let drawLog = [];
      let edgeLog = [];
      let pendulumLog = [];
      let inDrawFeet = false;
      let lastTx = 0;
      let lastTy = 0;

      const isTrapSprite = (key) => key.startsWith('tile.spikes-') || key.startsWith('tile.crumble-');
      const fmtDraw = (tag, key, x, y, flip, alpha, tint) =>
        tag + ':' + key + '@' + x + ',' + y + ',' + (flip ? 1 : 0) + ',' + (alpha === undefined ? 1 : alpha) + ',' + (tint ?? '');

      g.r.drawFeet = (key, x, y, flip = false, alpha = 1, tint) => {
        if (isTrapSprite(key)) drawLog.push(fmtDraw('F', key, x, y, flip, alpha, tint));
        inDrawFeet = true;
        try {
          return origDrawFeet(key, x, y, flip, alpha, tint);
        } finally {
          inDrawFeet = false;
        }
      };
      g.r.draw = (key, x, y, flip = false, alpha = 1, tint) => {
        if (!inDrawFeet && isTrapSprite(key)) drawLog.push(fmtDraw('D', key, x, y, flip, alpha, tint));
        return origDraw(key, x, y, flip, alpha, tint);
      };
      g.lighting.edge = (x, y, len, strength) => {
        edgeLog.push(x + ',' + y + ',' + len + ',' + strength);
        return origEdge(x, y, len, strength);
      };
      // Pendulum head is the only call site in render() that calls ctx.translate followed by ctx.rotate.
      g.r.ctx.translate = (x, y) => {
        lastTx = x;
        lastTy = y;
        return origTranslate(x, y);
      };
      g.r.ctx.rotate = (angle) => {
        pendulumLog.push(lastTx + ',' + lastTy + ',' + angle);
        return origRotate(angle);
      };

      const placePlayer = (x, yOpt) => {
        const groundY = gr.groundBelow(x);
        g.player.x = x;
        g.player.y = yOpt !== undefined ? yOpt : groundY - g.player.h;
        g.player.vx = 0;
        g.player.vy = 0;
        g.player.grounded = yOpt === undefined;
        g.look = pc.facing * 24;
        g.cam.x = g.clampCam(g.player.x - g.r.w / 2);
        g.prev = { x: g.player.x, y: g.player.y, cam: g.cam.x };
      };

      const resetTrapSeg = (seed, opts = {}) => {
        seededFn = makeSeeded(seed);
        if (g.ui.panelOpen) {
          g.ui.closePanel();
          g.loop.stop();
        }
        if (g.ui.busy) g.ui.endDialogue();
        g.reduced = Boolean(opts.reduced);
        g.save.character.relics = [...(opts.relics ?? [])];
        g.save.progress.flags.guardian = false;
        g.save.progress.flags.ossuary = false;
        g.fade = { a: 0, dir: 0, then: null };
        g.transitioning = false;
        g.defeatSeq = null;
        if (opts.area) {
          g.enter(opts.area, opts.spawn ?? 'entry', false);
        }
        g.blessing = null;
        cb.ward = 0;
        cb.hp = opts.hp ?? g.maxHp;
        cb.inv = 0;
        cb.hurtT = 0;
        cb.shoveT = 0;
        cb.hurtFlash = 0;
        cb.dying = null;
        tp.returning = false;
        g.sitting = false;
        g.resting = 0;
        g.awakeningT = 0;
        g.transitioning = false;
        g.fade = { a: 0, dir: 0, then: null };
        g.time = opts.time ?? 0;
        g.feel.reset();
        g.input.uiCapture = false;
        g.input.clear();
        lt.pickups = [];
        g.foes = [];
        ar.shocks = [];
        g.tip = null;
        pc.atk = null;
        pc.atkBuffer = 0;
        pc.dash = null;
        pc.dashBuffer = 0;
        pc.dashCd = 0;
        pc.dashShield = 0;
        pc.airDash = true;
        pc.facing = opts.facing ?? 1;
        pc.anim = { name: 'idle', frame: 0, t: 0 };
        pc.ghosts = [];
        pc.ghostT = 0;
        pc.coyote = 0.1;
        pc.buffer = 0;
        if (opts.x !== undefined) {
          placePlayer(opts.x, opts.y);
          if (opts.grounded !== undefined) g.player.grounded = opts.grounded;
        }
      };

      const stepTrapFrame = (out) => {
        rngCalls = 0;
        fxEmits = 0;
        drawLog = [];
        edgeLog = [];
        pendulumLog = [];
        g.update(DT);
        g.render(1);
        const p = g.player;
        const cols = gr.map.cols;
        const slabStrings = tp.crumbles.map(
          (s) => s.c + ',' + s.r + ',' + s.state + ',' + s.t + ',' + gr.cells[s.r * cols + s.c],
        );
        out.push(
          p.x + ',' + p.y + ',' + p.vx + ',' + p.vy + ',' + (p.grounded ? 1 : 0) +
          '|' + cb.hp + ',' + cb.inv + ',' + g.cam.x +
          '|' + tp.safe.x + ',' + tp.safe.y + ',' + (tp.returning ? 1 : 0) +
          '|' + g.fade.a + ',' + g.fade.dir +
          '|' + g.prev.x + ',' + g.prev.y +
          '|' + hashList(slabStrings) +
          '|' + rngCalls + ',' + fxEmits +
          '|' + hashList(drawLog) +
          '|' + hashList(edgeLog) +
          '|' + pendulumLog.join(';'),
        );
      };

      try {
        // ── Segment 1: slabs ────────────────────────────────────────────────
        // - left half of (53,10)-(54,10): crack + partner 1-frame offset, fall (cell Air + burst + drop), return after 3 s
        // - right half of (55,8)-(56,8): opposite 1-frame offset, blocked return while player overlaps top 8 px, return on clear
        // - (70,11)-(71,11) with g.reduced = true: no wobble and burst count halved (3 instead of 6)
        const slabs = [];
        resetTrapSeg(0x7a01, { area: 'crypt', spawn: 'entry' });
        // 1a. Step on left half (53, 10); partner (54, 10) is later in array so gets t += dt on same frame.
        placePlayer(53 * T + 3, 10 * T - g.player.h);
        g.player.grounded = true;
        // Record cracking (0.5 s) + falling sprite (0.5 s) + player dropping through
        for (let i = 0; i < 64; i++) stepTrapFrame(slabs);
        const s53 = tp.crumbles.find((s) => s.c === 53 && s.r === 10);
        const s54 = tp.crumbles.find((s) => s.c === 54 && s.r === 10);
        if (!s53 || !s54 || s53.state !== 2 || s54.state !== 2 || gr.cells[10 * gr.map.cols + 53] !== 0) {
          throw new Error('trapTrace: (53,10)-(54,10) did not fall cleanly');
        }
        // Advance quietly through empty mid-wait (t ~ 0.55 -> 2.55) keeping player safely on pillar (57,10)
        placePlayer(57 * T + 3, 10 * T - g.player.h);
        g.player.grounded = true;
        tp.returning = false;
        g.fade = { a: 0, dir: 0, then: null };
        for (let i = 0; i < 120; i++) g.update(DT);
        // Record fade-in (t > 2.6) and return to whole (t > 3.0)
        for (let i = 0; i < 36; i++) stepTrapFrame(slabs);
        if (s53.state !== 0 || s54.state !== 0 || gr.cells[10 * gr.map.cols + 53] !== 2) {
          throw new Error('trapTrace: (53,10)-(54,10) did not return to OneWay after 3 s');
        }

        // 1b. Right half of (55, 8)-(56, 8): partner (55, 8) is earlier in array (opposite 1-frame offset).
        resetTrapSeg(0x7a02, { area: 'crypt', spawn: 'entry' });
        placePlayer(56 * T + 3, 8 * T - g.player.h);
        g.player.grounded = true;
        for (let i = 0; i < 36; i++) stepTrapFrame(slabs);
        const s55 = tp.crumbles.find((s) => s.c === 55 && s.r === 8);
        const s56 = tp.crumbles.find((s) => s.c === 56 && s.r === 8);
        if (!s55 || !s56 || s55.state !== 2 || s56.state !== 2) {
          throw new Error('trapTrace: (55,8)-(56,8) did not fall');
        }
        // Advance fallen wait on safe ledge (51, 6) until just before t = 3.0
        placePlayer(52 * T, 6 * T - g.player.h);
        g.player.grounded = true;
        for (let i = 0; i < 168; i++) g.update(DT);
        // Position player overlapping top 8 px of (56, 8) (y in [128, 136]) so return is blocked while falling past it
        placePlayer(56 * T + 3, 8 * T - g.player.h + 4);
        g.player.grounded = false;
        let sawBlocked = false;
        for (let i = 0; i < 24; i++) {
          stepTrapFrame(slabs);
          if (s56.state === 2 && s56.t > 3) sawBlocked = true;
        }
        if (!sawBlocked || s56.state !== 0) {
          throw new Error('trapTrace: blocked slab return did not block then restore (sawBlocked=' + sawBlocked + ', state=' + s56.state + ')');
        }

        // 1c. (70, 11)-(71, 11) fall with g.reduced = true (no wobble, burst halved)
        resetTrapSeg(0x7a03, { area: 'crypt', spawn: 'entry', reduced: true });
        placePlayer(70 * T + 3, 11 * T - g.player.h);
        g.player.grounded = true;
        let reducedFallFx = 0;
        for (let i = 0; i < 36; i++) {
          stepTrapFrame(slabs);
          if (i >= 28 && i <= 33) reducedFallFx += fxEmits;
        }
        const s70 = tp.crumbles.find((s) => s.c === 70 && s.r === 11);
        if (!s70 || s70.state !== 2 || reducedFallFx === 0) {
          throw new Error('trapTrace: reduced-motion slab fall failed (state=' + s70?.state + ', fx=' + reducedFallFx + ')');
        }
        g.reduced = false;

        // ── Segment 2: safeFooting ──────────────────────────────────────────
        // - recorded on solid ground (walking & landing), not half over ledge, not in air,
        //   not on OneWay plank or crumbling slab, and not while dying
        const safeFooting = [];
        resetTrapSeg(0x7a04, { area: 'crypt', spawn: 'entry' });
        // Start slightly airborne over solid col 46, land on solid ground, walk right across col 46 -> col 47 edge
        placePlayer(46 * T + 2, 12 * T - g.player.h - 4);
        g.player.grounded = false;
        g.input.down.add('right');
        for (let i = 0; i < 22; i++) stepTrapFrame(safeFooting);
        g.input.down.clear();
        const solidSafeX = tp.safe.x;
        // Stand half over the right edge of solid col 47 (left foot on col 47 Solid, right foot over col 48 Air)
        placePlayer(47 * T + 10, 12 * T - g.player.h);
        g.player.grounded = true;
        for (let i = 0; i < 4; i++) stepTrapFrame(safeFooting);
        if (tp.safe.x !== solidSafeX) {
          throw new Error('trapTrace: safe footing updated while half over ledge');
        }
        // Stand on OneWay plank (49, 11) and crumbling slab (53, 10) -> safe must NOT update
        placePlayer(49 * T + 3, 11 * T - g.player.h);
        g.player.grounded = true;
        for (let i = 0; i < 4; i++) stepTrapFrame(safeFooting);
        placePlayer(53 * T + 3, 10 * T - g.player.h);
        g.player.grounded = true;
        for (let i = 0; i < 4; i++) stepTrapFrame(safeFooting);
        if (tp.safe.x !== solidSafeX) {
          throw new Error('trapTrace: safe footing updated on OneWay tile');
        }
        // Die on solid ground at col 44 -> safe must NOT update while dying
        placePlayer(44 * T + 2, 12 * T - g.player.h);
        g.player.grounded = true;
        cb.hp = 1;
        cb.hurtPlayer(1, 45 * T);
        for (let i = 0; i < 8; i++) stepTrapFrame(safeFooting);
        if (!cb.dying || tp.safe.x !== solidSafeX) {
          throw new Error('trapTrace: safe footing updated while dying');
        }

        // ── Segment 3: timedSpikes ──────────────────────────────────────────
        // - full 2.4 s cycle standing on (73, 11): phases 0 -> 1 -> 2 (hurt + vy = -230 + invuln stay) -> 1 -> 0
        // - standing on bared timed spikes while playerActive() is false (g.resting > 0, shrine rest), then true
        const timedSpikes = [];
        resetTrapSeg(0x7a05, { area: 'crypt', spawn: 'cloister', time: 0 });
        placePlayer(73 * T + 2, 12 * T - g.player.h);
        g.player.grounded = true;
        let sawBounceVy = false;
        for (let i = 0; i < 146; i++) {
          stepTrapFrame(timedSpikes);
          if (g.player.vy === -230) sawBounceVy = true;
        }
        if (!sawBounceVy || cb.hp >= g.maxHp) {
          throw new Error('trapTrace: timed spike cycle did not hurt & bounce to -230 (hp=' + cb.hp + ')');
        }

        // Standing on bared timed spike while playerActive() is false (g.resting = 0.1), then true as resting expires
        resetTrapSeg(0x7a06, { area: 'crypt', spawn: 'cloister', time: 1.55 });
        placePlayer(73 * T + 2, 12 * T - g.player.h);
        g.player.grounded = true;
        g.resting = 0.1;
        for (let i = 0; i < 5; i++) stepTrapFrame(timedSpikes);
        if (cb.hp !== g.maxHp) throw new Error('trapTrace: timed spike hurt player while resting (playerActive=false)');
        for (let i = 0; i < 6; i++) stepTrapFrame(timedSpikes);
        if (cb.hp !== g.maxHp - 1) throw new Error('trapTrace: timed spike did not hurt once resting ended');

        // ── Segment 4: spikePits ────────────────────────────────────────────
        // - full health fall onto (48, 13): damage, faster fade, lands on solid row 14 during fade (safe must not move),
        //   teleport to safe, prev snapped, fade back out
        // - fall while invulnerable: no damage, still returns
        // - lethal fall at 1 heart: death, no pitReturn, then respawn
        // - dashing across pit spike with dashShield > 0 and inv = 0: nothing
        const spikePits = [];
        resetTrapSeg(0x7a07, { area: 'crypt', spawn: 'entry' });
        placePlayer(47 * T - 2, 12 * T - g.player.h);
        g.player.grounded = true;
        stepTrapFrame(spikePits);
        stepTrapFrame(spikePits);
        const pitSafeX = tp.safe.x;
        const pitSafeY = tp.safe.y;
        // 4a. Fall into pit at col 48, row 13 at full health: damage, faster fade, teleport to safe, prev snapped, fade out
        placePlayer(48 * T + 2, 13 * T + 10 - g.player.h);
        g.player.grounded = false;
        g.player.vy = 80;
        for (let i = 0; i < 32; i++) stepTrapFrame(spikePits);
        if (cb.hp !== g.maxHp - 1 || tp.safe.x !== pitSafeX || tp.safe.y !== pitSafeY || Math.abs(g.player.x - pitSafeX) > 1 || cb.inv <= 0) {
          throw new Error('trapTrace: full-health pit return failed (hp=' + cb.hp + ', x=' + g.player.x + ')');
        }
        // 4b. Fall again while still invulnerable: 0 damage, lands on solid row 14 during the fade (safe must not move), still returns
        const hpBeforeInvPit = cb.hp;
        placePlayer(48 * T + 2, 13 * T + 10 - g.player.h);
        g.player.grounded = false;
        g.player.vy = 80;
        let sawGroundedDuringReturn = false;
        for (let i = 0; i < 28; i++) {
          stepTrapFrame(spikePits);
          if (tp.returning && g.player.grounded) sawGroundedDuringReturn = true;
        }
        if (!sawGroundedDuringReturn || cb.hp !== hpBeforeInvPit || tp.safe.x !== pitSafeX || tp.safe.y !== pitSafeY || Math.abs(g.player.x - pitSafeX) > 1) {
          throw new Error('trapTrace: invulnerable pit return failed (groundedDuringReturn=' + sawGroundedDuringReturn + ', hp=' + cb.hp + ', x=' + g.player.x + ')');
        }
        // 4c. Lethal fall at 1 heart: death, NO pitReturn, then respawn after respawnDelay
        resetTrapSeg(0x7a08, { area: 'crypt', spawn: 'entry', hp: 1 });
        placePlayer(47 * T - 2, 12 * T - g.player.h);
        g.player.grounded = true;
        stepTrapFrame(spikePits);
        placePlayer(48 * T + 2, 13 * T + 10 - g.player.h);
        g.player.grounded = false;
        g.player.vy = 80;
        for (let i = 0; i < 10; i++) stepTrapFrame(spikePits);
        if (!cb.dying || tp.returning || g.fade.dir !== 0) {
          throw new Error('trapTrace: lethal pit spike must kill without pitReturn');
        }
        // Advance dying timer through most of respawnDelay (2.3 s), then record respawn trigger & fade
        for (let i = 0; i < 126; i++) g.update(DT);
        for (let i = 0; i < 32; i++) stepTrapFrame(spikePits);
        if (cb.dying || cb.hp !== g.maxHp) {
          throw new Error('trapTrace: lethal pit respawn did not finish (dying=' + Boolean(cb.dying) + ', hp=' + cb.hp + ')');
        }
        // 4d. Real dash across pit spike with dashShield > 0 and inv = 0: nothing happens
        resetTrapSeg(0x7a09, { area: 'crypt', spawn: 'entry' });
        placePlayer(48 * T - 8, 13 * T + 10 - g.player.h);
        g.player.grounded = false;
        pc.facing = 1;
        g.input.pressed.add('dash');
        for (let i = 0; i < 10; i++) stepTrapFrame(spikePits);
        if (cb.hp !== g.maxHp || tp.returning) {
          throw new Error('trapTrace: dash shield with inv=0 should ignore pit spike (hp=' + cb.hp + ', returning=' + tp.returning + ')');
        }

        // ── Segment 5: pendulumAndReload ────────────────────────────────────
        // - hit swinging right (t = 0) -> knockback right (vx > 0)
        // - hit swinging left (t = 1.1) -> knockback left (vx < 0)
        // - pass while invulnerable -> no damage
        // - near miss just outside pendulumHitRadius (13 px), then hit when head swings in
        // - leave crypt to kingdom and return -> slabs & spikes rebuilt in tile order, fallen slab whole again
        const pendulumAndReload = [];
        // 5a. Swinging right (t = 0, head at (960, 130), moving = +1)
        resetTrapSeg(0x7a0a, { area: 'crypt', spawn: 'entry', time: 0 });
        placePlayer(955, 118);
        g.player.grounded = false;
        for (let i = 0; i < 8; i++) stepTrapFrame(pendulumAndReload);
        if (cb.hp !== g.maxHp - 1 || g.player.vx <= 0) {
          throw new Error('trapTrace: rightward pendulum hit expected vx > 0 (hp=' + cb.hp + ', vx=' + g.player.vx + ')');
        }
        // 5b. Swinging left (t = 1.1 = period/2, head at (960, 130), moving = -1)
        resetTrapSeg(0x7a0b, { area: 'crypt', spawn: 'entry', time: 1.1 });
        placePlayer(955, 118);
        g.player.grounded = false;
        for (let i = 0; i < 6; i++) stepTrapFrame(pendulumAndReload);
        if (cb.hp !== g.maxHp - 1 || g.player.vx >= 0) {
          throw new Error('trapTrace: leftward pendulum hit expected vx < 0 (hp=' + cb.hp + ', vx=' + g.player.vx + ')');
        }
        // 5c. Pass through head while still invulnerable -> 0 damage
        const hpBeforeInvPend = cb.hp;
        placePlayer(955, 118);
        g.player.grounded = false;
        for (let i = 0; i < 4; i++) stepTrapFrame(pendulumAndReload);
        if (cb.hp !== hpBeforeInvPend) {
          throw new Error('trapTrace: pendulum hit player while invulnerable');
        }
        // 5d. Near miss just outside pendulumHitRadius (9 px), then hit as head swings right into range
        resetTrapSeg(0x7a0c, { area: 'crypt', spawn: 'entry', time: 0 });
        placePlayer(973, 118); // hurtBox.x = 974; at t = DT hx = 964.04 -> dist = 9.96 >= 9 (miss); frame 2 hx = 968.07 -> dist = 5.93 < 9 (hit)
        g.player.grounded = false;
        stepTrapFrame(pendulumAndReload);
        if (cb.hp !== g.maxHp) {
          throw new Error('trapTrace: pendulum near-miss (dist ~9.96 >= 9) should not hit');
        }
        stepTrapFrame(pendulumAndReload);
        if (cb.hp !== g.maxHp - 1) {
          throw new Error('trapTrace: pendulum should hit once head swings inside radius');
        }
        // 5e. Leave crypt with a fallen slab and return: slabs & spikes rebuilt in tile order, slab whole again
        resetTrapSeg(0x7a0d, { area: 'crypt', spawn: 'entry' });
        placePlayer(53 * T + 3, 10 * T - g.player.h);
        g.player.grounded = true;
        for (let i = 0; i < 34; i++) g.update(DT);
        if (tp.crumbles.find((s) => s.c === 53 && s.r === 10)?.state !== 2) {
          throw new Error('trapTrace: setup slab did not fall before area leave');
        }
        stepTrapFrame(pendulumAndReload);
        g.enter('kingdom', 'crypt', false);
        g.fade = { a: 0, dir: 0, then: null };
        stepTrapFrame(pendulumAndReload);
        if (tp.crumbles.length !== 0 || tp.spikes.length !== 0) {
          throw new Error('trapTrace: kingdom should have 0 slabs and 0 spikes');
        }
        g.enter('crypt', 'entry', false);
        g.fade = { a: 0, dir: 0, then: null };
        g.foes = [];
        stepTrapFrame(pendulumAndReload);
        const rebuilt53 = tp.crumbles.find((s) => s.c === 53 && s.r === 10);
        if (!rebuilt53 || rebuilt53.state !== 0 || gr.cells[10 * gr.map.cols + 53] !== 2 || tp.spikes.length === 0) {
          throw new Error('trapTrace: crypt reload did not restore slabs/spikes');
        }

        return { slabs, safeFooting, timedSpikes, spikePits, pendulumAndReload };
      } finally {
        Math.random = origRandom;
        g.fx.emit = origFxEmit;
        g.r.drawFeet = origDrawFeet;
        g.r.draw = origDraw;
        g.lighting.edge = origEdge;
        g.r.ctx.translate = origTranslate;
        g.r.ctx.rotate = origRotate;
        g.reduced = false;
      }
    })()`);

    assertNoErrors('trap trace');

    // Fresh page for the seeded arena trace (T-026) with clean storage so the
    // guardian achievement starts locked when achievements.ts initialises.
    await cdp.evaluate<void>(`try { localStorage.removeItem('yf:adventure'); localStorage.removeItem('yf:ach'); } catch {}`);
    await cdp.send('Page.navigate', { url: baseUrl });
    await waitFor(
      `document.readyState === 'complete' && Boolean(document.querySelector('[data-start]'))`,
      'title screen ready for arena trace',
    );
    await beginFromTitle(cdp, waitFor);
    await waitFor(
      `Boolean(window.__game) && Boolean(document.querySelector('[data-adv-loading]')?.hidden)`,
      'fresh game mounted for arena trace',
    );

    const arenaTrace = await cdp.evaluate<Record<string, string[]>>(`(async () => {
      const DT = 1 / 60;
      const T = 16;
      const g = window.__game;
      g.rng = { next: () => Math.random() }; // gameplay draws follow this page's Math.random stub (T-011)
      const pc = g.pc;
      const cb = g.combat;
      const lt = g.loot;
      const tp = g.traps;
      const ar = g.bossArena;
      const gr = g.grid;
      g.loop.stop();

      // Preload Aurelheim BEFORE any segment runs so no async import resolves mid-trace.
      await g.preloadAurelheim();

      const makeSeeded = (seed) => {
        let s = seed >>> 0;
        return () => {
          s = (s + 0x6d2b79f5) >>> 0;
          let t = Math.imul(s ^ (s >>> 15), 1 | s);
          t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
          return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
        };
      };

      const hashList = (items) => {
        let h1 = 0x811c9dc5 >>> 0;
        let h2 = 0x9e3779b9 >>> 0;
        for (let i = 0; i < items.length; i++) {
          const str = items[i];
          for (let j = 0; j < str.length; j++) {
            const c = str.charCodeAt(j);
            h1 = Math.imul(h1 ^ c, 0x01000193) >>> 0;
            h2 = Math.imul((h2 + c + ((h2 << 6) >>> 0) + (h2 >>> 2)) >>> 0, 0x85ebca6b) >>> 0;
          }
          h1 = Math.imul(h1 ^ 0xff, 0x01000193) >>> 0;
          h2 = Math.imul(h2 ^ 0xa5, 0xc2b2ae35) >>> 0;
        }
        return items.length + '#' + h1.toString(16).padStart(8, '0') + h2.toString(16).padStart(8, '0');
      };

      const origRandom = Math.random;
      let rngCalls = 0;
      let seededFn = makeSeeded(0xaa000001);
      Math.random = () => {
        rngCalls++;
        return seededFn();
      };

      const origMarkDirty = g.saves.markDirty.bind(g.saves);
      let saveWrites = 0;
      g.saves.markDirty = () => {
        saveWrites++;
        return origMarkDirty();
      };

      const origFxEmit = g.fx.emit.bind(g.fx);
      let fxEmits = 0;
      g.fx.emit = (...args) => {
        fxEmits++;
        return origFxEmit(...args);
      };

      const origDrawFeet = g.r.drawFeet.bind(g.r);
      const origDraw = g.r.draw.bind(g.r);
      const origRect = g.r.ctx.rect.bind(g.r.ctx);
      const origLight = g.lighting.light.bind(g.lighting);

      let drawLog = [];
      let clipLog = [];
      let lightLog = [];
      let inDrawFeet = false;

      const isArenaSprite = (key) => key.startsWith('tile.gate') || key.startsWith('fx.shock.');
      const fmtDraw = (tag, key, x, y, flip, alpha, tint) =>
        tag + ':' + key + '@' + x + ',' + y + ',' + (flip ? 1 : 0) + ',' + (alpha === undefined ? 1 : alpha) + ',' + (tint ?? '');

      g.r.drawFeet = (key, x, y, flip = false, alpha = 1, tint) => {
        if (isArenaSprite(key)) drawLog.push(fmtDraw('F', key, x, y, flip, alpha, tint));
        inDrawFeet = true;
        try {
          return origDrawFeet(key, x, y, flip, alpha, tint);
        } finally {
          inDrawFeet = false;
        }
      };
      g.r.draw = (key, x, y, flip = false, alpha = 1, tint) => {
        if (!inDrawFeet && isArenaSprite(key)) drawLog.push(fmtDraw('D', key, x, y, flip, alpha, tint));
        return origDraw(key, x, y, flip, alpha, tint);
      };
      g.r.ctx.rect = (x, y, w, h) => {
        clipLog.push(x + ',' + y + ',' + w + ',' + h);
        return origRect(x, y, w, h);
      };
      g.lighting.light = (x, y, radius, strength = 1) => {
        lightLog.push(x + ',' + y + ',' + radius + ',' + strength);
        return origLight(x, y, radius, strength);
      };

      const hasGuardianAch = () => {
        try {
          const raw = localStorage.getItem('yf:ach');
          if (!raw) return 0;
          const list = JSON.parse(raw);
          return Array.isArray(list) && list.includes('guardian') ? 1 : 0;
        } catch {
          return 0;
        }
      };

      const placePlayer = (x, yOpt) => {
        const groundY = gr.groundBelow(x);
        g.player.x = x;
        g.player.y = yOpt !== undefined ? yOpt : groundY - g.player.h;
        g.player.vx = 0;
        g.player.vy = 0;
        g.player.grounded = yOpt === undefined;
        g.look = pc.facing * 24;
        g.cam.x = g.clampCam(g.player.x - g.r.w / 2);
        g.prev = { x: g.player.x, y: g.player.y, cam: g.cam.x };
      };

      const resetArenaSeg = (seed, opts = {}) => {
        seededFn = makeSeeded(seed);
        if (g.ui.panelOpen) {
          g.ui.closePanel();
          g.loop.stop();
        }
        if (g.ui.busy) g.ui.endDialogue();
        g.reduced = Boolean(opts.reduced);
        g.save.character.relics = [...(opts.relics ?? [])];
        g.save.progress.flags.guardian = Boolean(opts.guardianDefeated);
        g.save.progress.flags.ossuary = false;
        g.fade = { a: 0, dir: 0, then: null };
        g.transitioning = false;
        g.defeatSeq = null;
        if (opts.area && opts.area !== 'aurelheim') {
          g.enter(opts.area, opts.spawn ?? 'shrine2', false);
        }
        g.blessing = null;
        cb.ward = 0;
        cb.hp = opts.hp ?? g.maxHp;
        cb.inv = 0;
        cb.hurtT = 0;
        cb.shoveT = 0;
        cb.hurtFlash = 0;
        cb.dying = null;
        tp.returning = false;
        g.sitting = false;
        g.resting = 0;
        g.awakeningT = 0;
        g.transitioning = false;
        g.fade = { a: 0, dir: 0, then: null };
        g.time = opts.time ?? 0;
        g.feel.reset();
        g.input.uiCapture = false;
        g.input.clear();
        lt.pickups = [];
        ar.shocks = [];
        g.auProjectiles = [];
        g.auBeams = [];
        g.auRunes = [];
        g.tip = null;
        g.ui.title.textContent = '';
        pc.atk = null;
        pc.atkBuffer = 0;
        pc.dash = null;
        pc.dashBuffer = 0;
        pc.dashCd = 0;
        pc.dashShield = 0;
        pc.airDash = true;
        pc.facing = opts.facing ?? 1;
        pc.anim = { name: 'idle', frame: 0, t: 0 };
        pc.ghosts = [];
        pc.ghostT = 0;
        pc.coyote = 0.1;
        pc.buffer = 0;
        if (opts.x !== undefined) {
          placePlayer(opts.x, opts.y);
          if (opts.grounded !== undefined) g.player.grounded = opts.grounded;
        }
      };

      const stepArenaFrame = (out) => {
        rngCalls = 0;
        saveWrites = 0;
        fxEmits = 0;
        drawLog = [];
        clipLog = [];
        lightLog = [];
        g.update(DT);
        g.render(1);
        const p = g.player;
        const aDef = g.area.arena;
        const cols = gr.map.cols;
        const gateParts = [];
        for (const [col, st] of ar.gates) {
          let cellStr = '';
          if (aDef) {
            const arr = [];
            for (let r = aDef.rows[0]; r <= aDef.rows[1]; r++) arr.push(gr.cells[r * cols + col]);
            cellStr = arr.join('');
          }
          gateParts.push(col + ':' + (st.closed ? 1 : 0) + ':' + st.k + ':' + cellStr);
        }
        let bossPart = '';
        if (g.area.id === 'aurelheim' && g.aldric) {
          const k = g.aldric;
          bossPart = 'A,' + k.x + ',' + k.hp + ',' + k.bossPhase + ',' + k.state;
        } else if (ar.boss) {
          const b = ar.boss;
          bossPart = 'G,' + b.x + ',' + b.y + ',' + b.hp + ',' + b.state + ',' + (b.dead ? 1 : 0) + ',' + (b.gone ? 1 : 0) + ',' + (b.phase2 ? 1 : 0);
        }
        const shockStrings = ar.shocks.map((s) => s.x + ',' + s.y + ',' + s.dir + ',' + s.t);
        const bossEl = g.hud.boss;
        const hudBoss =
          (bossEl.hidden ? 1 : 0) + ',' +
          (g.hud.bossName.textContent ?? '').replace(/[|,]/g, '/') + ',' +
          (g.hud.bossFill.style.width ?? '') + ',' +
          (bossEl.classList.contains('is-aldric') ? 1 : 0) + ',' +
          (bossEl.classList.contains('is-crimson') ? 1 : 0);
        const titleText = (g.ui.title.textContent ?? '').replace(/\\|/g, '/');
        const hasPortal = g.ents.some((e) => e.kind === 'portal') ? 1 : 0;
        out.push(
          p.x + ',' + p.y + ',' + p.vx + ',' + p.vy + ',' + (p.grounded ? 1 : 0) +
          '|' + cb.hp + ',' + cb.inv + ',' + g.cam.x +
          '|' + ar.arena +
          '|' + gateParts.join(';') +
          '|' + bossPart +
          '|' + hashList(shockStrings) +
          '|' + hudBoss +
          '|' + titleText +
          '|' + g.feel.timeScale + ',' + saveWrites + ',' + (g.save.progress.flags.guardian ? 1 : 0) + ',' + hasGuardianAch() + ',' + hasPortal + ',' + g.portalAppearT +
          '|' + rngCalls + ',' + fxEmits +
          '|' + hashList(drawLog) +
          '|' + hashList(clipLog) +
          '|' + hashList(lightLog),
        );
      };

      try {
        // ── Segment 1: guardianLockIn ───────────────────────────────────────
        // - Guardian unbeaten: exit gate (col 145) already down (k=1, Solid), entrance (118) open (k=0, Air)
        // - crossing trigger (1944) while playerActive() is false (g.resting > 0) does nothing
        // - standing with p.x <= 1944 while player centre (p.x + 5) > 1944 does nothing
        // - walking across p.x > 1944 starts fight on exact first frame: entrance turns Solid immediately,
        //   k falls at 3/s, landing burst fires once when k hits 1, Guardian rises, title & bar update, cam frames chamber
        const guardianLockIn = [];
        resetArenaSeg(0xaa01, { area: 'crypt', spawn: 'shrine2', guardianDefeated: false });
        const [gEnt, gExit] = g.area.arena.gates;
        const trig = g.area.arena.trigger;
        const midX = Math.round(((gEnt + gExit) / 2) * T);
        if (hasGuardianAch() !== 0) {
          throw new Error('arenaTrace: guardian achievement should start locked');
        }
        // 1a. Past trigger while playerActive() is false (shrine rest timer g.resting = 0.06)
        placePlayer(trig + 6);
        g.resting = 0.06;
        for (let i = 0; i < 3; i++) stepArenaFrame(guardianLockIn);
        if (ar.arena !== 'idle') {
          throw new Error('arenaTrace: lock-in fired while playerActive() was false (arena=' + ar.arena + ')');
        }
        // 1b. Active, standing at p.x = trig - 3 (left edge <= trigger, centre > trigger) -> must stay idle
        g.resting = 0;
        placePlayer(trig - 3);
        for (let i = 0; i < 3; i++) stepArenaFrame(guardianLockIn);
        if (ar.arena !== 'idle') {
          throw new Error('arenaTrace: lock-in triggered on player centre instead of p.x (arena=' + ar.arena + ')');
        }
        // 1c. Walk right across trigger: lock-in, gate drop at 3/s, single landing burst at k=1, Guardian rise, cam framing
        g.input.down.add('right');
        for (let i = 0; i < 8; i++) stepArenaFrame(guardianLockIn);
        g.input.down.clear();
        for (let i = 0; i < 24; i++) stepArenaFrame(guardianLockIn);
        if (ar.arena !== 'fight' || !ar.boss || ar.boss.state !== 'rise') {
          throw new Error('arenaTrace: lock-in did not enter fight with rising Guardian (arena=' + ar.arena + ', state=' + ar.boss?.state + ')');
        }
        const entGate = ar.gates.get(gEnt);
        if (!entGate || !entGate.closed || entGate.k !== 1) {
          throw new Error('arenaTrace: entrance gate did not finish closing (k=' + entGate?.k + ')');
        }

        // ── Segment 2: guardianFight ────────────────────────────────────────
        // - Phase-2 slam shockwaves emitted live via World.shock()
        // - harnessed shocks: knockback both directions (dir -1 and +1), wall stop at closed gate, expiry at 1.6 s, particle roll
        // - blockByBoss(): pushed out left & right, vx zeroed only when moving in, dash passing through, no block during charge
        // - death in fight: boss bar stops refreshing while dying, respawn rebuilds crypt with gates reset & Guardian dormant
        const guardianFight = [];

        // 2a. Live Phase-2 Guardian slam producing real shockwaves through World.shock()
        resetArenaSeg(0xaa02, { area: 'crypt', spawn: 'shrine2', guardianDefeated: false });
        const boss2a = ar.boss;
        if (!boss2a) throw new Error('arenaTrace: no Guardian for guardianFight 2a');
        placePlayer(boss2a.x - 52);
        for (let i = 0; i < 120 && boss2a.state !== 'idle'; i++) g.update(DT);
        boss2a.phase2 = true;
        boss2a.hp = 10;
        let p2SlamReady = false;
        for (let i = 0; i < 1800; i++) {
          cb.inv = 1;
          if (boss2a.state === 'idle') placePlayer(boss2a.x - 52);
          g.update(DT);
          if (boss2a.state === 'slamWind' && boss2a.t >= 0.48) {
            p2SlamReady = true;
            break;
          }
        }
        if (!p2SlamReady) throw new Error('arenaTrace: phase-2 Guardian did not reach slamWind (state=' + boss2a.state + ')');
        placePlayer(boss2a.x - 80); // safe from sword box, lets both shockwaves travel cleanly
        cb.hp = g.maxHp; cb.inv = 0; g.feel.reset();
        let sawLiveShock = false;
        for (let i = 0; i < 16; i++) {
          stepArenaFrame(guardianFight);
          if (ar.shocks.length > 0) sawLiveShock = true;
        }
        if (!sawLiveShock) throw new Error('arenaTrace: phase-2 Guardian slam did not spawn shockwaves');

        // 2b. Harnessed shockwaves: knockback from right (dir=-1), knockback from left (dir=+1), wall stop, expiry in open chamber
        resetArenaSeg(0xaa03, { area: 'crypt', spawn: 'shrine2', guardianDefeated: false });
        g.foes = []; // isolate shockwave behaviour without Guardian interference
        placePlayer(midX);
        // Right-side shock moving left (x = pCenter + 4, dir = -1): correct fromX = pCenter + 14 -> knocks LEFT (vx < 0)
        ar.shocks.push({ x: g.player.x + g.player.w / 2 + 4, y: g.player.y + g.player.h, dir: -1, t: 0 });
        for (let i = 0; i < 4; i++) stepArenaFrame(guardianFight);
        if (cb.hp !== g.maxHp - 1 || g.player.vx >= 0) {
          throw new Error('arenaTrace: dir=-1 shockwave expected vx < 0 (hp=' + cb.hp + ', vx=' + g.player.vx + ')');
        }
        // Left-side shock moving right (x = pCenter - 4, dir = +1): correct fromX = pCenter - 14 -> knocks RIGHT (vx > 0)
        cb.inv = 0; cb.hurtT = 0; g.feel.reset(); ar.shocks = [];
        placePlayer(midX);
        ar.shocks.push({ x: g.player.x + g.player.w / 2 - 4, y: g.player.y + g.player.h, dir: 1, t: 0 });
        for (let i = 0; i < 4; i++) stepArenaFrame(guardianFight);
        if (g.player.vx <= 0) {
          throw new Error('arenaTrace: dir=+1 shockwave expected vx > 0 (vx=' + g.player.vx + ')');
        }
        // Wall stop against closed exit gate + expiry in open chamber
        cb.inv = 0; cb.hurtT = 0; g.feel.reset(); ar.shocks = [];
        placePlayer(midX);
        ar.shocks.push({ x: gExit * T - 14, y: 12 * T, dir: 1, t: 0 });
        ar.shocks.push({ x: (gEnt + 6) * T, y: 12 * T, dir: 1, t: 1.77 });
        for (let i = 0; i < 8; i++) stepArenaFrame(guardianFight);
        if (ar.shocks.length !== 0) {
          throw new Error('arenaTrace: wall-stopped and expired shockwaves did not clear (len=' + ar.shocks.length + ')');
        }

        // 2c. blockByBoss(): left & right push, vx zeroed only when moving in, dash passing through, no block during charge
        resetArenaSeg(0xaa04, { area: 'crypt', spawn: 'shrine2', guardianDefeated: false });
        const boss2c = ar.boss;
        if (!boss2c) throw new Error('arenaTrace: no Guardian for blockByBoss');
        placePlayer(boss2c.x - 40);
        for (let i = 0; i < 120 && boss2c.state !== 'idle'; i++) g.update(DT);
        // Push out on left side: walk in (vx zeroed), then walk away (vx preserved)
        boss2c.t = 0;
        placePlayer(boss2c.x - 10);
        g.input.down.add('right');
        for (let i = 0; i < 3; i++) stepArenaFrame(guardianFight);
        g.input.down.delete('right');
        g.input.down.add('left');
        for (let i = 0; i < 3; i++) stepArenaFrame(guardianFight);
        g.input.down.clear();
        // Push out on right side: walk in (vx zeroed), then walk away (vx preserved)
        boss2c.t = 0;
        placePlayer(boss2c.x + 2);
        g.input.down.add('left');
        for (let i = 0; i < 3; i++) stepArenaFrame(guardianFight);
        g.input.down.delete('left');
        g.input.down.add('right');
        for (let i = 0; i < 3; i++) stepArenaFrame(guardianFight);
        g.input.down.clear();
        // Dash right through Guardian (pc.dash bypasses blockByBoss)
        boss2c.t = 0;
        placePlayer(boss2c.x - 22);
        pc.facing = 1;
        pc.dashCd = 0;
        g.input.pressed.add('dash');
        for (let i = 0; i < 12; i++) stepArenaFrame(guardianFight);
        if (g.player.x <= boss2c.x) {
          throw new Error('arenaTrace: dash did not pass through Guardian (px=' + g.player.x + ', bossX=' + boss2c.x + ')');
        }
        // No block during Guardian charge: trigger a real charge from range (> 140 px)
        let sawCharge = false;
        for (let i = 0; i < 1800; i++) {
          cb.inv = 1;
          if (boss2c.state === 'idle') placePlayer(boss2c.x > midX ? (gEnt + 2) * T : (gExit - 2) * T);
          g.update(DT);
          if (boss2c.state === 'charge') {
            sawCharge = true;
            break;
          }
        }
        if (!sawCharge) throw new Error('arenaTrace: Guardian did not enter charge state');
        cb.inv = 1.0;
        placePlayer(boss2c.x - 6);
        for (let i = 0; i < 5; i++) stepArenaFrame(guardianFight);

        // 2d. Death in the fight: boss bar stops refreshing while dying, then respawn resets crypt/gates/Guardian
        resetArenaSeg(0xaa05, { area: 'crypt', spawn: 'shrine2', guardianDefeated: false, hp: 1 });
        g.checkpoint = { area: 'crypt', spawn: 'shrine2' };
        placePlayer(trig + 16);
        for (let i = 0; i < 4; i++) stepArenaFrame(guardianFight);
        if (ar.arena !== 'fight' || g.hud.boss.hidden) {
          throw new Error('arenaTrace: death sub-case did not enter fight with visible boss bar');
        }
        ar.shocks.push({ x: g.player.x + g.player.w / 2 + 6, y: g.player.y + g.player.h, dir: -1, t: 0 });
        for (let i = 0; i < 10; i++) stepArenaFrame(guardianFight);
        if (!cb.dying || !g.hud.boss.hidden) {
          throw new Error('arenaTrace: boss bar must stay hidden while dying (dying=' + Boolean(cb.dying) + ', hidden=' + g.hud.boss.hidden + ')');
        }
        while (cb.dying && cb.dying.t < 2.25) g.update(DT);
        for (let i = 0; i < 24; i++) stepArenaFrame(guardianFight);
        if (cb.dying !== null || ar.arena !== 'idle' || !ar.boss || ar.boss.state !== 'dormant') {
          throw new Error('arenaTrace: respawn did not reset arena/Guardian (arena=' + ar.arena + ', state=' + ar.boss?.state + ')');
        }

        // ── Segment 3: guardianVictoryAndReload ─────────────────────────────
        // - Guardian at 1 hp struck -> dying animation -> winBoss() inside foe loop
        // - won, flag, 1 save write, guardian achievement, slowmo, title, both gates lifting at 1.6/s -> Air at k < 0.5, relic
        // - deterministic 1550 ms pause -> both later() timers (1200 ms portal, 1400 ms hideBoss) fire before stepping on
        // - leave crypt to kingdom and return -> won, both gates open (k=0, Air), Guardian defeated, trigger stays won, portal at 1
        const guardianVictoryAndReload = [];
        resetArenaSeg(0xaa06, { area: 'crypt', spawn: 'shrine2', guardianDefeated: false });
        const bossV = ar.boss;
        if (!bossV) throw new Error('arenaTrace: no Guardian for victory');
        placePlayer(bossV.x - 28);
        for (let i = 0; i < 120 && bossV.state !== 'idle'; i++) g.update(DT);
        bossV.hp = 1;
        cb.hp = g.maxHp; cb.inv = 0; cb.hurtT = 0; cb.shoveT = 0; g.feel.reset();
        placePlayer(bossV.x - 28);
        pc.facing = 1;
        g.input.pressed.add('attack');
        for (let i = 0; i < 10; i++) stepArenaFrame(guardianVictoryAndReload);
        if (!bossV.dead || bossV.state !== 'dying') {
          throw new Error('arenaTrace: Guardian did not enter dying state');
        }
        // Advance to just before GUARDIAN.dyingDuration (1.7 s)
        while (bossV.state === 'dying' && bossV.t < 1.62) g.update(DT);
        // Step 80 frames: captures winBoss() inside foe loop, slowmo, both gates dropping past k < 0.5 to Air and reaching 0, relic rising
        for (let i = 0; i < 80; i++) stepArenaFrame(guardianVictoryAndReload);
        if (
          ar.arena !== 'won' ||
          !g.save.progress.flags.guardian ||
          hasGuardianAch() !== 1 ||
          ar.gates.get(gEnt)?.k !== 0 ||
          ar.gates.get(gExit)?.k !== 0 ||
          !lt.pickups.some((k) => k.kind === 'relic')
        ) {
          throw new Error('arenaTrace: victory state mismatch (arena=' + ar.arena + ', flag=' + g.save.progress.flags.guardian + ', ach=' + hasGuardianAch() + ')');
        }
        // Wait past both later() timers (1200 ms portal, 1400 ms hideBoss) in one fixed pause, then step 10 frames.
        await new Promise((resolve) => setTimeout(resolve, 1550));
        for (let i = 0; i < 10; i++) stepArenaFrame(guardianVictoryAndReload);
        if (!g.hud.boss.hidden || !g.ents.some((e) => e.kind === 'portal') || g.portalAppearT <= 0) {
          throw new Error('arenaTrace: delayed victory timers did not fire (hidden=' + g.hud.boss.hidden + ', portalT=' + g.portalAppearT + ')');
        }
        // Leave crypt to kingdom, then return to crypt with Guardian beaten
        g.enter('kingdom', 'crypt', false);
        g.fade = { a: 0, dir: 0, then: null };
        stepArenaFrame(guardianVictoryAndReload);
        g.enter('crypt', 'shrine2', false);
        g.fade = { a: 0, dir: 0, then: null };
        if (ar.arena !== 'won' || ar.gates.get(gEnt)?.k !== 0 || ar.gates.get(gExit)?.k !== 0 || g.portalAppearT !== 1) {
          throw new Error('arenaTrace: crypt reload state mismatch (arena=' + ar.arena + ', portalT=' + g.portalAppearT + ')');
        }
        placePlayer(trig - 4);
        g.input.down.add('right');
        for (let i = 0; i < 10; i++) stepArenaFrame(guardianVictoryAndReload);
        g.input.down.clear();
        if (ar.arena !== 'won') {
          throw new Error('arenaTrace: crossing trigger after reload changed arena (arena=' + ar.arena + ')');
        }

        // ── Segment 4: aldricCourt ──────────────────────────────────────────
        // - Aurelheim court: gates 254 & 279 start open; crossing trigger 4120 enters intro, closes both gates,
        //   zeroes vx, sets facing=1, frames court in clampCam(), ignores player inputs (!playerActive())
        // - g.ui.endDialogue() enters fight, shows title, Aldric boss bar style, gates land with burst
        const aldricCourt = [];
        g.save.progress.flags.guardian = true;
        g.fade = { a: 0, dir: 0, then: null };
        g.transitioning = false;
        g.save.progress.flags.maera = true;
        g.save.progress.flags.sorenna = true;
        g.enterAurelheim();
        for (let i = 0; i < 60 && g.area.id !== 'aurelheim'; i++) g.update(DT);
        if (g.area.id !== 'aurelheim') throw new Error('arenaTrace: failed to enter aurelheim');
        resetArenaSeg(0xaa07, { x: 4117, facing: 1, guardianDefeated: true });
        // Walk right across trigger 4120 -> intro
        g.input.down.add('right');
        for (let i = 0; i < 6; i++) stepArenaFrame(aldricCourt);
        g.input.down.clear();
        if (ar.arena !== 'intro' || !g.ui.busy) {
          throw new Error('arenaTrace: Aldric court did not enter intro (arena=' + ar.arena + ', busy=' + g.ui.busy + ')');
        }
        // Try moving/jumping/attacking during intro: playerActive() is false so inputs are ignored while cam frames court
        g.input.down.add('left');
        g.input.pressed.add('jump');
        g.input.pressed.add('attack');
        for (let i = 0; i < 6; i++) stepArenaFrame(aldricCourt);
        g.input.down.clear();
        // End intro dialogue -> fight, title, Aldric boss bar, gates finish closing with landing burst
        g.ui.endDialogue();
        for (let i = 0; i < 20; i++) stepArenaFrame(aldricCourt);
        if (
          ar.arena !== 'fight' ||
          g.hud.boss.hidden ||
          !g.hud.boss.classList.contains('is-aldric') ||
          ar.gates.get(254)?.k !== 1 ||
          ar.gates.get(279)?.k !== 1
        ) {
          throw new Error('arenaTrace: Aldric fight start mismatch (arena=' + ar.arena + ', k254=' + ar.gates.get(254)?.k + ')');
        }

        return { guardianLockIn, guardianFight, guardianVictoryAndReload, aldricCourt };
      } finally {
        Math.random = origRandom;
        g.saves.markDirty = origMarkDirty;
        g.fx.emit = origFxEmit;
        g.r.drawFeet = origDrawFeet;
        g.r.draw = origDraw;
        g.r.ctx.rect = origRect;
        g.lighting.light = origLight;
        g.reduced = false;
      }
    })()`);

    assertNoErrors('arena trace');

    // Fresh page for the seeded area trace (T-027) with clean storage so both
    // ossuary and illusory achievements start locked and illusoryFound starts false.
    await cdp.evaluate<void>(`try { localStorage.removeItem('yf:adventure'); localStorage.removeItem('yf:ach'); } catch {}`);
    await cdp.send('Page.navigate', { url: baseUrl });
    await waitFor(
      `document.readyState === 'complete' && Boolean(document.querySelector('[data-start]'))`,
      'title screen ready for area trace',
    );
    await beginFromTitle(cdp, waitFor);
    await waitFor(
      `Boolean(window.__game) && Boolean(document.querySelector('[data-adv-loading]')?.hidden)`,
      'fresh game mounted for area trace',
    );

    const areaTrace = await cdp.evaluate<Record<string, unknown>>(`(async () => {
      const DT = 1 / 60;
      const T = 16;
      const g = window.__game;
      g.rng = { next: () => Math.random() }; // gameplay draws follow this page's Math.random stub (T-011)
      const pc = g.pc;
      const cb = g.combat;
      const lt = g.loot;
      const tp = g.traps;
      const ar = g.bossArena;
      const gr = g.grid;
      g.loop.stop();

      // Preload Aurelheim BEFORE any segment runs so no async import resolves mid-trace.
      await g.preloadAurelheim();

      const makeSeeded = (seed) => {
        let s = seed >>> 0;
        return () => {
          s = (s + 0x6d2b79f5) >>> 0;
          let t = Math.imul(s ^ (s >>> 15), 1 | s);
          t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
          return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
        };
      };

      const hashList = (items) => {
        let h1 = 0x811c9dc5 >>> 0;
        let h2 = 0x9e3779b9 >>> 0;
        for (let i = 0; i < items.length; i++) {
          const str = items[i];
          for (let j = 0; j < str.length; j++) {
            const c = str.charCodeAt(j);
            h1 = Math.imul(h1 ^ c, 0x01000193) >>> 0;
            h2 = Math.imul((h2 + c + ((h2 << 6) >>> 0) + (h2 >>> 2)) >>> 0, 0x85ebca6b) >>> 0;
          }
          h1 = Math.imul(h1 ^ 0xff, 0x01000193) >>> 0;
          h2 = Math.imul(h2 ^ 0xa5, 0xc2b2ae35) >>> 0;
        }
        return items.length + '#' + h1.toString(16).padStart(8, '0') + h2.toString(16).padStart(8, '0');
      };

      const origRandom = Math.random;
      let rngCalls = 0;
      let seededFn = makeSeeded(0xab000001);
      Math.random = () => {
        rngCalls++;
        return seededFn();
      };

      const origMarkDirty = g.saves.markDirty.bind(g.saves);
      let saveWrites = 0;
      g.saves.markDirty = () => {
        saveWrites++;
        return origMarkDirty();
      };

      const origFxEmit = g.fx.emit.bind(g.fx);
      let emitLog = [];
      g.fx.emit = (x, y, vx, vy, life, color, size, kind) => {
        emitLog.push(x + ',' + y + ',' + vx + ',' + vy + ',' + life + ',' + color + ',' + size + ',' + kind);
        return origFxEmit(x, y, vx, vy, life, color, size, kind);
      };

      const origDrawFeet = g.r.drawFeet.bind(g.r);
      const origDraw = g.r.draw.bind(g.r);
      const origLight = g.lighting.light.bind(g.lighting);
      const origEdge = g.lighting.edge.bind(g.lighting);

      let drawLog = [];
      let lightLog = [];
      let edgeLog = [];
      let inDrawFeet = false;

      const isAreaSprite = (key) => key.startsWith('tile.crypt-') || key.startsWith('tile.spikes-');
      const fmtDraw = (tag, key, x, y, flip, alpha, tint) =>
        tag + ':' + key + '@' + x + ',' + y + ',' + (flip ? 1 : 0) + ',' + (alpha === undefined ? 1 : alpha) + ',' + (tint ?? '');

      g.r.drawFeet = (key, x, y, flip = false, alpha = 1, tint) => {
        inDrawFeet = true;
        try {
          return origDrawFeet(key, x, y, flip, alpha, tint);
        } finally {
          inDrawFeet = false;
        }
      };
      g.r.draw = (key, x, y, flip = false, alpha = 1, tint) => {
        if (!inDrawFeet && isAreaSprite(key)) drawLog.push(fmtDraw('D', key, x, y, flip, alpha, tint));
        return origDraw(key, x, y, flip, alpha, tint);
      };
      g.lighting.light = (x, y, radius, strength = 1) => {
        lightLog.push(x + ',' + y + ',' + radius + ',' + strength);
        return origLight(x, y, radius, strength);
      };
      g.lighting.edge = (x, y, len, strength) => {
        edgeLog.push(x + ',' + y + ',' + len + ',' + strength);
        return origEdge(x, y, len, strength);
      };

      const hasAch = (id) => {
        try {
          const raw = localStorage.getItem('yf:ach');
          if (!raw) return 0;
          const list = JSON.parse(raw);
          return Array.isArray(list) && list.includes(id) ? 1 : 0;
        } catch {
          return 0;
        }
      };

      const placePlayer = (x, yOpt) => {
        const groundY = gr.groundBelow(x);
        g.player.x = x;
        g.player.y = yOpt !== undefined ? yOpt : groundY - g.player.h;
        g.player.vx = 0;
        g.player.vy = 0;
        g.player.grounded = yOpt === undefined;
        g.look = pc.facing * 24;
        g.cam.x = g.clampCam(g.player.x - g.r.w / 2);
        g.prev = { x: g.player.x, y: g.player.y, cam: g.cam.x };
      };

      const snapshotBuild = (extraProbes) => {
        const cols = gr.map.cols;
        const rows = gr.map.rows;
        const cellChunks = [];
        for (let r = 0; r < rows; r++) {
          let rowStr = '';
          for (let c = 0; c < cols; c++) rowStr += String(gr.cells[r * cols + c]);
          cellChunks.push(rowStr);
        }
        const dynList = gr.dyn.map((d) => d.c + ',' + d.r + ',' + d.ch);
        const rimList = gr.rims.map((rm) => rm[0] + ',' + rm[1] + ',' + rm[2]);
        const crumbleList = tp.crumbles.map((s) => s.c + ',' + s.r);
        const spikeList = tp.spikes.map((s) => s.c + ',' + s.r + ',' + (s.timed ? 1 : 0));
        const gateParts = [];
        for (const [col, st] of ar.gates) gateParts.push(col + ':' + (st.closed ? 1 : 0) + ':' + st.k);
        const entList = g.ents.map(
          (e) =>
            e.kind + ',' + (e.id ?? '') + ',' + e.x + ',' + e.y + ',' + e.w + ',' + e.h + ',' +
            e.phase + ',' + (e.opened ? 1 : 0) + ',' + (e.read ? 1 : 0) + ',' + (e.seen ? 1 : 0) + ',' + (e.lit ? 1 : 0),
        );
        const foeList = g.foes.map((f) => f.kind + ',' + f.x + ',' + f.y);
        const gbList = [];
        for (let c = 0; c < cols; c++) gbList.push(String(gr.groundBelow(c * T + T / 2)));

        const W = cols * T;
        const H = rows * T;
        const probes = [
          [-1, 5 * T],
          [W, 5 * T],
          [5 * T, -1],
          [5 * T, H],
          [-1, -1],
          [W, -1],
          [0, 0],
          [W - 1, 0],
          [0, H - 1],
          [W - 1, H - 1],
          ...extraProbes,
        ];
        const solidBits = probes.map(([px, py]) => (gr.solidAt(px, py) ? '1' : '0')).join('');
        const groundBits = probes.map(([px, py]) => (gr.groundAt(px, py) ? '1' : '0')).join('');
        const hasPortal = g.ents.some((e) => e.kind === 'portal') ? 1 : 0;

        return (
          g.area.id + ',' + cols + ',' + rows +
          '|' + hashList(cellChunks) +
          '|' + hashList(dynList) +
          '|' + hashList(rimList) +
          '|' + hashList(crumbleList) +
          '|' + hashList(spikeList) +
          '|' + gateParts.join(';') +
          '|' + gr.cracked.hits + ',' + (gr.cracked.broken ? 1 : 0) + ',' + gr.cracked.shake + ',' + (gr.illusoryFound ? 1 : 0) +
          '|' + hashList(entList) +
          '|' + hashList(foeList) +
          '|' + rngCalls + ',' + emitLog.length +
          '|' + hashList(gbList) +
          '|' + solidBits +
          '|' + groundBits +
          '|' + hasPortal + ',' + g.portalAppearT
        );
      };

      const resetAreaSeg = (seed, opts = {}) => {
        seededFn = makeSeeded(seed);
        if (g.ui.panelOpen) {
          g.ui.closePanel();
          g.loop.stop();
        }
        if (g.ui.busy) g.ui.endDialogue();
        g.reduced = Boolean(opts.reduced);
        g.save.character.relics = [];
        g.save.progress.flags.guardian = Boolean(opts.guardianDefeated);
        g.save.progress.flags.ossuary = Boolean(opts.ossuary);
        g.fade = { a: 0, dir: 0, then: null };
        g.transitioning = false;
        g.defeatSeq = null;
        if (opts.area) {
          g.enter(opts.area, opts.spawn ?? 'entry', false);
        }
        g.blessing = null;
        cb.ward = 0;
        cb.hp = g.maxHp;
        cb.inv = 0;
        cb.hurtT = 0;
        cb.shoveT = 0;
        cb.hurtFlash = 0;
        cb.dying = null;
        tp.returning = false;
        g.sitting = false;
        g.resting = 0;
        g.awakeningT = 0;
        g.transitioning = false;
        g.fade = { a: 0, dir: 0, then: null };
        g.time = opts.time ?? 0;
        g.feel.reset();
        g.input.uiCapture = false;
        g.input.clear();
        lt.pickups = [];
        g.foes = [];
        ar.shocks = [];
        g.tip = null;
        pc.atk = null;
        pc.atkBuffer = 0;
        pc.dash = null;
        pc.dashBuffer = 0;
        pc.dashCd = 0;
        pc.dashShield = 0;
        pc.airDash = true;
        pc.facing = opts.facing ?? 1;
        pc.anim = { name: 'idle', frame: 0, t: 0 };
        pc.ghosts = [];
        pc.ghostT = 0;
        pc.coyote = 0.1;
        pc.buffer = 0;
        if (opts.x !== undefined) {
          placePlayer(opts.x, opts.y);
          if (opts.grounded !== undefined) g.player.grounded = opts.grounded;
        }
      };

      const stepAreaFrame = (out) => {
        rngCalls = 0;
        saveWrites = 0;
        emitLog = [];
        drawLog = [];
        lightLog = [];
        edgeLog = [];
        g.update(DT);
        g.render(1);
        const p = g.player;
        const cols = gr.map.cols;
        const wallCells =
          g.area.id === 'crypt'
            ? String(gr.cells[3 * cols + 103]) + String(gr.cells[4 * cols + 103]) + String(gr.cells[5 * cols + 103])
            : '';
        const dynList = gr.dyn.map((d) => d.c + ',' + d.r + ',' + d.ch);
        out.push(
          p.x + ',' + p.y + ',' + p.vx + ',' + p.vy + ',' + (p.grounded ? 1 : 0) +
          '|' + g.cam.x +
          '|' + gr.cracked.hits + ',' + (gr.cracked.broken ? 1 : 0) + ',' + gr.cracked.shake + ',' + wallCells +
          '|' + hashList(dynList) +
          '|' + (gr.illusoryFound ? 1 : 0) +
          '|' + saveWrites + ',' + (g.save.progress.flags.ossuary ? 1 : 0) + ',' + hasAch('ossuary') + ',' + hasAch('illusory') +
          '|' + rngCalls + ',' + hashList(emitLog) +
          '|' + hashList(drawLog) +
          '|' + hashList(lightLog) +
          '|' + hashList(edgeLog),
        );
      };

      try {
        if (gr.illusoryFound || hasAch('ossuary') !== 0 || hasAch('illusory') !== 0) {
          throw new Error('areaTrace: fresh page should start with illusoryFound=false and both achievements locked');
        }

        // ── Segment 1: builds ───────────────────────────────────────────────
        // One record per build across every area + crypt unbeaten/beaten + Aurelheim,
        // each with its own seed, checking cells, dyn, rims, Traps, BossArena gates,
        // cracked, illusoryFound, ents/foes (groups & RNG order), groundBelow, solidAt, groundAt, portal.
        const builds = {};
        const runBuild = (key, seed, setupFn, extraProbes) => {
          seededFn = makeSeeded(seed);
          rngCalls = 0;
          emitLog = [];
          g.time = 0;
          g.feel.reset();
          g.input.clear();
          g.fade = { a: 0, dir: 0, then: null };
          g.transitioning = false;
          g.defeatSeq = null;
          // Pin grounded before setupFn(): enter() never writes player.grounded, so if g.loop.stop()
          // beat the first rAF tick, frame 1 of enterAurelheim()'s fade would trigger landingDust.
          g.player.grounded = true;
          setupFn();
          builds[key] = snapshotBuild(extraProbes);
        };

        runBuild(
          'kingdom',
          0xab01,
          () => {
            g.save.progress.flags.guardian = false;
            g.save.progress.flags.ossuary = false;
            g.enter('kingdom', 'start', false);
          },
          [
            [11 * T + 8, 5 * T + 8], // Air
            [11 * T + 8, 12 * T + 8], // Solid floor '#'
            [37 * T + 8, 8 * T + 8], // OneWay '='
            [4 * T + 8, 5 * T + 8], // Illusory 'I' (Air)
          ],
        );
        runBuild(
          'hall',
          0xab02,
          () => g.enter('hall', 'entry', false),
          [
            [5 * T + 8, 5 * T + 8], // Air
            [5 * T + 8, 12 * T + 8], // Solid floor
          ],
        );
        runBuild(
          'library',
          0xab03,
          () => g.enter('library', 'entry', false),
          [
            [5 * T + 8, 5 * T + 8],
            [5 * T + 8, 12 * T + 8],
          ],
        );
        runBuild(
          'guild',
          0xab04,
          () => g.enter('guild', 'entry', false),
          [
            [5 * T + 8, 5 * T + 8],
            [5 * T + 8, 12 * T + 8],
          ],
        );
        runBuild(
          'cryptUnbeaten',
          0xab05,
          () => {
            g.save.progress.flags.guardian = false;
            g.save.progress.flags.ossuary = false;
            g.enter('crypt', 'entry', false);
          },
          [
            [4 * T + 8, 5 * T + 8], // Air
            [4 * T + 8, 12 * T + 8], // Solid '#'
            [49 * T + 8, 11 * T + 8], // OneWay '='
            [53 * T + 8, 10 * T + 8], // Crumble 'C' (OneWay)
            [103 * T + 8, 4 * T + 8], // Hollow wall 'X' (Solid when unbeaten)
            [239 * T + 8, 10 * T + 8], // Open gate 'G' (Air)
            [271 * T + 8, 10 * T + 8], // Closed exit gate 'G' (Solid)
            [73 * T + 8, 11 * T + 8], // Timed spike 't' (Air)
          ],
        );
        runBuild(
          'cryptBeaten',
          0xab06,
          () => {
            g.save.progress.flags.guardian = true;
            g.save.progress.flags.ossuary = true;
            g.enter('crypt', 'entry', false);
          },
          [
            [4 * T + 8, 5 * T + 8],
            [4 * T + 8, 12 * T + 8],
            [49 * T + 8, 11 * T + 8],
            [53 * T + 8, 10 * T + 8],
            [103 * T + 8, 4 * T + 8], // Hollow wall 'X' (Air when ossuary flag set)
            [239 * T + 8, 10 * T + 8],
            [271 * T + 8, 10 * T + 8], // Exit gate 'G' (Air when guardian beaten)
            [73 * T + 8, 11 * T + 8],
          ],
        );
        runBuild(
          'aurelheim',
          0xab07,
          () => {
            g.save.progress.flags.guardian = true;
            g.save.progress.flags.ossuary = false;
            g.save.progress.flags.maera = true;
            g.save.progress.flags.sorenna = true;
            g.enterAurelheim();
            for (let i = 0; i < 60 && g.area.id !== 'aurelheim'; i++) g.update(DT);
            if (g.area.id !== 'aurelheim') throw new Error('areaTrace: failed to enter aurelheim');
          },
          [
            [4 * T + 8, 5 * T + 8], // Air
            [4 * T + 8, 12 * T + 8], // Solid ground
            [18 * T + 8, 12 * T + 8], // Bridge 'R' (Solid)
            [77 * T + 8, 11 * T + 8], // Bridge 'R' (Solid)
            [254 * T + 8, 10 * T + 8], // Court gate 'G' (Air)
          ],
        );

        // ── Segment 2: hollowWall ───────────────────────────────────────────
        // - normal motion: stand within 200 px until hollow-wall dust passes; swing short;
        //   3 swings (cracked art after 1st, jitter while shaking, break on 3rd: Air, 'X' leaves dyn,
        //   flag, 1 save write, ossuary achievement, bursts); post-break (no dust, no light, no wall)
        // - reduced motion (g.reduced = true): dust rate 0.3, same 3 swings (no jitter, bursts halved)
        // - leave crypt and return with flag set: open (Air, not in dyn, hits 0), no dust roll
        const hollowWall = [];

        // 2a. Normal motion: dust pass + short swing + 3 hitting swings + post-break
        resetAreaSeg(0xab10, { area: 'crypt', spawn: 'cloister', ossuary: false, guardianDefeated: false });
        // Stand on ledge cols 99-100, row 8 (within 200 px of col 103, out of blade reach) until dust emits
        placePlayer(99 * T + 4, 8 * T - g.player.h);
        g.player.grounded = true;
        pc.facing = 1;
        let dustFrame = -1;
        for (let i = 0; i < 120; i++) {
          stepAreaFrame(hollowWall);
          if (emitLog.some((e) => e.includes(',#6a6976,1,1'))) {
            dustFrame = hollowWall.length - 1;
            break;
          }
        }
        if (dustFrame < 0) throw new Error('areaTrace: hollow-wall dust roll never passed within 120 frames');
        // Swing that falls short
        g.input.pressed.add('attack');
        for (let i = 0; i < 16; i++) stepAreaFrame(hollowWall);
        if (gr.cracked.hits !== 0) throw new Error('areaTrace: short swing should not hit hollow wall');
        // Move onto ledge cols 101-102, row 6 (in reach of col 103) and strike 3 times
        placePlayer(102 * T - 4, 6 * T - g.player.h);
        g.player.grounded = true;
        pc.facing = 1;
        for (let s = 0; s < 3; s++) {
          g.input.pressed.add('attack');
          for (let i = 0; i < 18; i++) stepAreaFrame(hollowWall);
        }
        if (
          !gr.cracked.broken ||
          gr.cracked.hits !== 3 ||
          !g.save.progress.flags.ossuary ||
          hasAch('ossuary') !== 1 ||
          gr.dyn.some((d) => d.ch === 'X') ||
          gr.cells[3 * gr.map.cols + 103] !== 0
        ) {
          throw new Error('areaTrace: hollow wall did not break cleanly on 3rd swing');
        }
        // Post-break frames: no dust roll, no wall light, no wall drawn
        for (let i = 0; i < 6; i++) stepAreaFrame(hollowWall);

        // 2b. Reduced motion (g.reduced = true) from fresh crypt build with ossuary flag reset
        resetAreaSeg(0xab11, { area: 'crypt', spawn: 'cloister', ossuary: false, guardianDefeated: false, reduced: true });
        placePlayer(102 * T - 4, 6 * T - g.player.h);
        g.player.grounded = true;
        pc.facing = 1;
        for (let i = 0; i < 10; i++) stepAreaFrame(hollowWall);
        for (let s = 0; s < 3; s++) {
          g.input.pressed.add('attack');
          for (let i = 0; i < 18; i++) stepAreaFrame(hollowWall);
        }
        if (!gr.cracked.broken) throw new Error('areaTrace: reduced-motion hollow wall did not break');
        g.reduced = false;

        // 2c. Leave crypt and return with ossuary flag set: stays open (Air, not in dyn, hits 0), no dust roll
        g.enter('kingdom', 'crypt', false);
        g.fade = { a: 0, dir: 0, then: null };
        g.foes = [];
        stepAreaFrame(hollowWall);
        g.enter('crypt', 'cloister', false);
        g.fade = { a: 0, dir: 0, then: null };
        g.foes = [];
        placePlayer(102 * T - 4, 6 * T - g.player.h);
        g.player.grounded = true;
        pc.facing = 1;
        for (let i = 0; i < 6; i++) stepAreaFrame(hollowWall);
        if (!gr.cracked.broken || gr.cracked.hits !== 0 || gr.dyn.some((d) => d.ch === 'X') || gr.cells[4 * gr.map.cols + 103] !== 0) {
          throw new Error('areaTrace: hollow wall did not stay open on crypt reload');
        }

        // ── Segment 3: illusoryWall ─────────────────────────────────────────
        // - kingdom from start spawn, ossuary flag false (dust roll runs every frame despite no 'X')
        // - walk west into illusory wall (cols 4-5, rows 2-11): found on first frame player centre is in 'I',
        //   illusory achievement unlocks, alpha flips 1 -> 0.45 in same frame's render, top row floor art & wall art below
        // - leave for hall and come back: illusoryFound stays true, unlocked only once
        const illusoryWall = [];
        if (gr.illusoryFound) throw new Error('areaTrace: illusoryFound must still be false entering illusoryWall');
        resetAreaSeg(0xab20, { area: 'kingdom', spawn: 'start', ossuary: false, guardianDefeated: false });
        // Place just east of col 5 (col 5 ends at x = 96; centre = p.x + 5) and walk west
        placePlayer(104);
        pc.facing = -1;
        g.input.down.add('left');
        let illusoryFrame = -1;
        for (let i = 0; i < 24; i++) {
          const wasFound = gr.illusoryFound;
          stepAreaFrame(illusoryWall);
          if (!wasFound && gr.illusoryFound) illusoryFrame = illusoryWall.length - 1;
        }
        g.input.down.clear();
        if (illusoryFrame < 0 || !gr.illusoryFound || hasAch('illusory') !== 1) {
          throw new Error('areaTrace: illusory wall was not found walking west (frame=' + illusoryFrame + ')');
        }
        const toastsAfterFirst = document.querySelectorAll('[data-toasts] > *').length;
        // Leave for hall and return to kingdom: illusoryFound persists and does not re-unlock
        g.enter('hall', 'entry', false);
        g.fade = { a: 0, dir: 0, then: null };
        stepAreaFrame(illusoryWall);
        stepAreaFrame(illusoryWall);
        g.enter('kingdom', 'start', false);
        g.fade = { a: 0, dir: 0, then: null };
        g.foes = [];
        placePlayer(80); // directly inside illusory wall col 5
        for (let i = 0; i < 4; i++) stepAreaFrame(illusoryWall);
        if (!gr.illusoryFound || document.querySelectorAll('[data-toasts] > *').length !== toastsAfterFirst) {
          throw new Error('areaTrace: illusoryFound reset or re-unlocked on kingdom reload');
        }

        return { builds, hollowWall, illusoryWall };
      } finally {
        Math.random = origRandom;
        g.saves.markDirty = origMarkDirty;
        g.fx.emit = origFxEmit;
        g.r.drawFeet = origDrawFeet;
        g.r.draw = origDraw;
        g.lighting.light = origLight;
        g.lighting.edge = origEdge;
        g.reduced = false;
      }
    })()`);

    assertNoErrors('area trace');

    // 14. Seeded render trace on a fresh page (runs after areaTrace so no earlier value can shift).
    await cdp.evaluate<void>(`try { localStorage.removeItem('yf:adventure'); localStorage.removeItem('yf:ach'); } catch {}`);
    await cdp.send('Page.navigate', { url: baseUrl });
    await waitFor(
      `document.readyState === 'complete' && Boolean(document.querySelector('[data-start]'))`,
      'fresh title ready for render trace',
    );
    // The reference frames show the original horned Blade, even though creation now starts bareheaded.
    await beginFromTitle(cdp, waitFor, { helmeted: true });
    await waitFor(
      `Boolean(window.__game) && Boolean(document.querySelector('[data-adv-loading]')?.hidden)`,
      'fresh game mounted for render trace',
    );

    const renderTrace = await cdp.evaluate<{
      builds: Record<string, string>;
      backdrops: string[];
      alphaAndShake: string[];
      entitiesAndCulling: string[];
      darknessAndGlows: string[];
      promptAndVignettes: string[];
      overlaysAndBlink: string[];
      pixels: Record<string, string>;
    }>(`(async () => {
      const DT = 1 / 60;
      const T = 16;
      const g = window.__game;
      g.rng = { next: () => Math.random() }; // gameplay draws follow this page's Math.random stub (T-011)
      const pc = g.pc;
      const cb = g.combat;
      const lt = g.loot;
      const tp = g.traps;
      const ar = g.bossArena;
      const gr = g.grid;
      const vw = g.view;
      g.loop.stop();
      // Disconnect ResizeObserver so async viewport resize notifications never race with our
      // deterministic frames or drop vignettes unexpectedly. Recording is also gated by a flag
      // enabled only around our own synchronous g.render() calls.
      g.resizeObs.disconnect();

      await g.preloadAurelheim();

      const makeSeeded = (seed) => {
        let s = seed >>> 0;
        return () => {
          s = (s + 0x6d2b79f5) >>> 0;
          let t = Math.imul(s ^ (s >>> 15), 1 | s);
          t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
          return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
        };
      };

      const hashList = (items) => {
        let h1 = 0x811c9dc5 >>> 0;
        let h2 = 0x9e3779b9 >>> 0;
        for (let i = 0; i < items.length; i++) {
          const str = items[i];
          for (let j = 0; j < str.length; j++) {
            const c = str.charCodeAt(j);
            h1 = Math.imul(h1 ^ c, 0x01000193) >>> 0;
            h2 = Math.imul((h2 + c + ((h2 << 6) >>> 0) + (h2 >>> 2)) >>> 0, 0x85ebca6b) >>> 0;
          }
          h1 = Math.imul(h1 ^ 0xff, 0x01000193) >>> 0;
          h2 = Math.imul(h2 ^ 0xa5, 0xc2b2ae35) >>> 0;
        }
        return items.length + '#' + h1.toString(16).padStart(8, '0') + h2.toString(16).padStart(8, '0');
      };

      const hashCanvasPixels = (canvas) => {
        const c2d = canvas.getContext('2d');
        const data = c2d.getImageData(0, 0, canvas.width, canvas.height).data;
        let h1 = 0x811c9dc5 >>> 0;
        let h2 = 0x9e3779b9 >>> 0;
        for (let i = 0; i < data.length; i++) {
          const b = data[i];
          h1 = Math.imul(h1 ^ b, 0x01000193) >>> 0;
          h2 = Math.imul((h2 + b + ((h2 << 5) >>> 0) + (h2 >>> 3)) >>> 0, 0x85ebca6b) >>> 0;
        }
        return canvas.width + ',' + canvas.height + '#' + h1.toString(16).padStart(8, '0') + h2.toString(16).padStart(8, '0');
      };

      const origRandom = Math.random;
      let rngCalls = 0;
      let seededFn = makeSeeded(0x52450001);
      Math.random = () => {
        rngCalls++;
        return seededFn();
      };

      // Display-list + lighting instrumentation, active only while recording === true.
      let recording = false;
      let ops = [];
      let lightOps = [];
      let seenCanvases = new Map();
      let nextCanvasId = 1;
      let gradIds = new WeakMap();
      let nextGradId = 1;

      const resetRecordTrackers = () => {
        seenCanvases = new Map();
        nextCanvasId = 1;
        gradIds = new WeakMap();
        nextGradId = 1;
      };

      // T-054: the tile layers are drawn from chunk canvases; each is named by its layer and place.
      const chunkName = (src) => {
        let found = null;
        for (const [layer, store] of [['fore', vw.tileChunks], ['back', vw.backChunks]]) {
          store.forEach((cx, cy, item) => {
            if (item === src) found = layer + ':' + cx + ',' + cy;
          });
        }
        return found;
      };

      const nameSource = (src) => {
        if (!src) return 'null';
        if (src instanceof HTMLImageElement) {
          const clean = (src.getAttribute('src') || src.src || '').split('?')[0].split('#')[0];
          return 'img:' + (clean.split('/').pop() || 'unknown');
        }
        if (src instanceof HTMLCanvasElement) {
          if (src === g.lighting.canvas) return 'canvas:lighting';
          const chunk = chunkName(src);
          if (chunk) {
            // The first time a segment draws a chunk, its pixels are hashed too.
            if (!seenCanvases.has(src)) {
              seenCanvases.set(src, { id: chunk });
              ops.push('chunkPx:' + chunk + ':' + hashCanvasPixels(src));
            }
            return 'canvas:chunk:' + chunk + ':' + src.width + 'x' + src.height;
          }
          let info = seenCanvases.get(src);
          if (!info) {
            const id = 'c#' + (nextCanvasId++) + ':' + src.width + 'x' + src.height;
            info = { id };
            seenCanvases.set(src, info);
            ops.push('canvasPx:' + id + ':' + hashCanvasPixels(src));
          }
          return 'canvas:' + info.id;
        }
        return 'src:other';
      };

      const ctx = g.r.ctx;
      const origCtx = {};
      const wrappedMethods = [
        'drawImage', 'fillRect', 'fillText', 'measureText',
        'beginPath', 'moveTo', 'lineTo', 'closePath', 'fill',
        'rect', 'clip', 'save', 'restore', 'translate', 'rotate', 'scale',
      ];
      for (const m of wrappedMethods) {
        origCtx[m] = ctx[m].bind(ctx);
        ctx[m] = (...args) => {
          if (recording) {
            if (m === 'drawImage') {
              ops.push('drawImage:' + nameSource(args[0]) + ':' + args.slice(1).join(','));
            } else {
              ops.push(m + (args.length ? ':' + args.join(',') : ''));
            }
          }
          return origCtx[m](...args);
        };
      }
      const origCreateLinGrad = ctx.createLinearGradient.bind(ctx);
      ctx.createLinearGradient = (x0, y0, x1, y1) => {
        const grad = origCreateLinGrad(x0, y0, x1, y1);
        const id = 'grad#' + (nextGradId++);
        gradIds.set(grad, id);
        if (recording) ops.push('createLinearGradient:' + id + ':' + x0 + ',' + y0 + ',' + x1 + ',' + y1);
        const origStop = grad.addColorStop.bind(grad);
        grad.addColorStop = (off, col) => {
          if (recording) ops.push('addColorStop:' + id + ':' + off + ',' + col);
          return origStop(off, col);
        };
        return grad;
      };

      const wrappedProps = ['globalAlpha', 'fillStyle', 'globalCompositeOperation', 'font', 'textAlign'];
      const proto = CanvasRenderingContext2D.prototype;
      for (const prop of wrappedProps) {
        const desc = Object.getOwnPropertyDescriptor(proto, prop);
        if (!desc) continue;
        Object.defineProperty(ctx, prop, {
          configurable: true,
          get() {
            return desc.get.call(this);
          },
          set(v) {
            if (recording) {
              const sv = prop === 'fillStyle' && typeof v === 'object' && v !== null
                ? (gradIds.get(v) || 'grad#external')
                : String(v);
              ops.push('set:' + prop + '=' + sv);
            }
            desc.set.call(this, v);
          },
        });
      }

      const origLightBegin = g.lighting.begin.bind(g.lighting);
      const origLightLight = g.lighting.light.bind(g.lighting);
      const origLightEdge = g.lighting.edge.bind(g.lighting);
      const origLightShaft = g.lighting.shaft.bind(g.lighting);
      const origLightEnd = g.lighting.end.bind(g.lighting);
      g.lighting.begin = (w, h, a) => {
        if (recording) lightOps.push('begin:' + w + ',' + h + ',' + a);
        return origLightBegin(w, h, a);
      };
      g.lighting.light = (x, y, r, s = 1) => {
        if (recording) lightOps.push('light:' + x + ',' + y + ',' + r + ',' + s);
        return origLightLight(x, y, r, s);
      };
      g.lighting.edge = (x, y, w, s) => {
        if (recording) lightOps.push('edge:' + x + ',' + y + ',' + w + ',' + s);
        return origLightEdge(x, y, w, s);
      };
      g.lighting.shaft = (x0, x1, s) => {
        if (recording) lightOps.push('shaft:' + x0 + ',' + x1 + ',' + s);
        return origLightShaft(x0, x1, s);
      };
      g.lighting.end = (c) => {
        if (recording) lightOps.push('end');
        return origLightEnd(c);
      };

      const recordRender = (out, alpha = 1) => {
        ops = [];
        lightOps = [];
        rngCalls = 0;
        recording = true;
        try {
          g.render(alpha);
        } finally {
          recording = false;
        }
        out.push(hashList(ops) + '|' + hashList(lightOps) + '|' + rngCalls + '|' + g.r.w + 'x' + g.r.h);
      };

      const placeCamAndPlayer = (px, pyOpt, camXOpt, camFollowsOpt = false) => {
        const groundY = gr.groundBelow(px);
        g.player.x = px;
        g.player.y = pyOpt !== undefined ? pyOpt : groundY - g.player.h;
        g.player.vx = 0;
        g.player.vy = 0;
        g.player.grounded = pyOpt === undefined;
        g.look = pc.facing * 24;
        g.cam.x = camXOpt !== undefined ? camXOpt : g.clampCam(g.player.x - g.r.w / 2);
        g.cam.y = g.camY();
        g.camFollows = camFollowsOpt;
        g.prev = { x: g.player.x, y: g.player.y, cam: g.cam.x };
      };

      const resetRenderSeg = (seed, opts = {}) => {
        seededFn = makeSeeded(seed);
        resetRecordTrackers();
        if (g.ui.panelOpen) {
          g.ui.closePanel();
          g.loop.stop();
        }
        if (g.ui.busy) g.ui.endDialogue();
        g.reduced = Boolean(opts.reduced);
        g.save.character.relics = [];
        g.save.progress.chests = [];
        g.save.progress.read = [];
        g.save.progress.flags.guardian = Boolean(opts.guardianDefeated);
        g.save.progress.flags.ossuary = Boolean(opts.ossuary);
        g.fade = { a: 0, dir: 0, then: null };
        g.fadeColor = '#050609';
        g.transitioning = false;
        g.defeatSeq = null;
        g.overwhelmFlash = 0;
        g.echoText = '';
        g.echoAlpha = 0;
        // The level-up moment is a passing overlay like the echo: never let it freeze into a traced frame (T-075).
        g.levelUpT = null;
        g.player.grounded = true;
        if (opts.area && opts.area !== 'aurelheim') {
          g.enter(opts.area, opts.spawn ?? 'entry', false);
        }
        g.fade = { a: 0, dir: 0, then: null };
        g.transitioning = false;
        g.blessing = null;
        cb.ward = 0;
        cb.hp = opts.hp ?? g.maxHp;
        cb.inv = 0;
        cb.hurtT = 0;
        cb.shoveT = 0;
        cb.hurtFlash = 0;
        cb.dying = null;
        tp.returning = false;
        g.sitting = false;
        g.resting = 0;
        g.awakeningT = 0;
        g.time = opts.time ?? 1.25;
        g.feel.reset();
        g.input.uiCapture = false;
        g.input.clear();
        lt.pickups = [];
        ar.shocks = [];
        g.tip = null;
        g.near = null;
        pc.atk = null;
        pc.atkBuffer = 0;
        pc.dash = null;
        pc.dashBuffer = 0;
        pc.dashCd = 0;
        pc.dashShield = 0;
        pc.airDash = true;
        pc.facing = opts.facing ?? 1;
        pc.anim = { name: 'idle', frame: 0, t: 0 };
        pc.ghosts = [];
        pc.ghostT = 0;
        g.fx.alive = 0;
      };

      const enterAurelheimNow = () => {
        g.save.progress.flags.guardian = true;
        g.enter('crypt', 'portal', false);
        g.portalAppearT = 1;
        g.fade = { a: 0, dir: 0, then: null };
        g.transitioning = false;
        g.player.grounded = true;
        g.save.progress.flags.maera = true;
        g.save.progress.flags.sorenna = true;
        g.enterAurelheim();
        for (let i = 0; i < 60 && g.area.id !== 'aurelheim'; i++) g.update(DT);
        if (g.area.id !== 'aurelheim') throw new Error('renderTrace: failed to enter aurelheim');
        g.fade = { a: 0, dir: 0, then: null };
        g.transitioning = false;
        // The first entry pays discovery XP and can level up (T-075); drop that passing ring and light from the trace.
        g.levelUpT = null;
      };

      const pixels = {};

      try {
        // ── Segment 1: builds (pixel hashes of the tiles and the back wall, each layer painted whole, across all 7 builds) ──
        const builds = {};
        const runBuildCache = (key, seed, setupFn) => {
          seededFn = makeSeeded(seed);
          g.time = 0;
          g.feel.reset();
          g.input.clear();
          g.fade = { a: 0, dir: 0, then: null };
          g.transitioning = false;
          g.defeatSeq = null;
          // Pin grounded before setupFn() just as areaTrace does.
          g.player.grounded = true;
          setupFn();
          // T-054: a layer painted whole must give the same pixels as its chunks, each painted on its own.
          const layerStr = (layer) => {
            const whole = vw.paintWhole(layer);
            if (!whole) return 'null';
            const hash = hashCanvasPixels(whole);
            const joined = hashCanvasPixels(vw.paintWhole(layer, true));
            if (joined !== hash) throw new Error('renderTrace: ' + key + ' ' + layer + ': chunks ' + joined + ', whole ' + hash);
            // T-071: and as chunks painted a band of rows at a time, as those ahead of the view are.
            const banded = hashCanvasPixels(vw.paintWhole(layer, 'bands'));
            if (banded !== hash) throw new Error('renderTrace: ' + key + ' ' + layer + ': bands ' + banded + ', whole ' + hash);
            return hash;
          };
          const tileStr = layerStr('fore');
          const backStr = layerStr('back');
          builds[key] = g.area.id + ',' + gr.map.cols + ',' + gr.map.rows + '|' + tileStr + '|' + backStr;
        };

        runBuildCache('kingdom', 0x5201, () => {
          g.save.progress.flags.guardian = false;
          g.save.progress.flags.ossuary = false;
          g.enter('kingdom', 'start', false);
        });
        runBuildCache('hall', 0x5202, () => g.enter('hall', 'entry', false));
        runBuildCache('library', 0x5203, () => g.enter('library', 'entry', false));
        runBuildCache('guild', 0x5204, () => g.enter('guild', 'entry', false));
        runBuildCache('cryptUnbeaten', 0x5205, () => {
          g.save.progress.flags.guardian = false;
          g.save.progress.flags.ossuary = false;
          g.enter('crypt', 'entry', false);
        });
        runBuildCache('cryptBeaten', 0x5206, () => {
          g.save.progress.flags.guardian = true;
          g.save.progress.flags.ossuary = true;
          g.enter('crypt', 'entry', false);
        });
        runBuildCache('aurelheim', 0x5207, () => {
          g.save.progress.flags.guardian = true;
          g.save.progress.flags.ossuary = false;
          g.save.progress.flags.maera = true;
          g.save.progress.flags.sorenna = true;
          g.enterAurelheim();
          for (let i = 0; i < 60 && g.area.id !== 'aurelheim'; i++) g.update(DT);
          if (g.area.id !== 'aurelheim') throw new Error('renderTrace: failed to build aurelheim');
        });

        // ── Segment 2: backdrops ─────────────────────────────────────────────
        const backdrops = [];
        // Kingdom against left bound (camFollows=false) and following in town (camFollows=true)
        resetRenderSeg(0x5210, { area: 'kingdom', spawn: 'start', time: 1.4 });
        placeCamAndPlayer(6 * T, undefined, 0, false);
        recordRender(backdrops, 1);
        placeCamAndPlayer(62 * T, undefined, 50 * T + 3.4, true);
        g.time = 2.6;
        recordRender(backdrops, 1);
        pixels.kingdomTown = hashCanvasPixels(g.r.canvas);
        // Move camera further along the town to confirm parallax & fog offsets advance
        g.prev = { x: g.player.x, y: g.player.y, cam: g.cam.x };
        g.player.x += 27.6;
        g.cam.x += 27.6;
        g.time = 3.2;
        recordRender(backdrops, 1);

        // Interior (hall) with window beams in view, shake changing camY (ceilGrad remade),
        // then enter library at same camY (enter() drops ceilGrad -> remade again).
        resetRenderSeg(0x5211, { area: 'hall', spawn: 'entry', time: 1.0 });
        placeCamAndPlayer(12 * T, undefined, 2 * T, false);
        recordRender(backdrops, 1); // creates ceilGrad #1
        pixels.hall = hashCanvasPixels(g.r.canvas);
        // Find a time where feel.offset(t) has non-zero sy so camY changes
        g.feel.shake(1.0);
        let shakeT = 1.0;
        while (g.feel.offset(shakeT)[1] === 0) shakeT += 0.01;
        g.time = shakeT;
        recordRender(backdrops, 1); // camY changed -> remakes ceilGrad #2
        g.feel.reset();
        g.time = 1.0;
        recordRender(backdrops, 1); // camY returned -> remakes ceilGrad #3
        // Now enter library at the exact same camY: enter() must have dropped ceilGrad -> remakes #4
        g.enter('library', 'entry', false);
        g.fade = { a: 0, dir: 0, then: null };
        placeCamAndPlayer(10 * T, undefined, 2 * T, false);
        g.time = 1.0;
        recordRender(backdrops, 1);

        // Crypt: Broken Cloister (moon + clip) and Bone Corridor (pillars + niches)
        resetRenderSeg(0x5212, { area: 'crypt', spawn: 'cloister', time: 2.1 });
        placeCamAndPlayer(85 * T, undefined, 75 * T, false);
        recordRender(backdrops, 1);
        pixels.cryptCloister = hashCanvasPixels(g.r.canvas);
        placeCamAndPlayer(26 * T, undefined, 18 * T, false);
        g.time = 2.7;
        recordRender(backdrops, 1);

        // Aurelheim: Crossing & Crown's Approach (where Royal Palace rises at camX > 2300)
        resetRenderSeg(0x5213, { guardianDefeated: true, time: 1.8 });
        enterAurelheimNow();
        g.time = 1.8;
        placeCamAndPlayer(20 * T, undefined, 12 * T, false);
        recordRender(backdrops, 1);
        placeCamAndPlayer(205 * T, undefined, 195 * T, false); // camX = 3120 > 2300 -> palace visible
        g.time = 2.4;
        recordRender(backdrops, 1);
        pixels.aurelheimApproach = hashCanvasPixels(g.r.canvas);

        // ── Segment 3: alphaAndShake ─────────────────────────────────────────
        const alphaAndShake = [];
        resetRenderSeg(0x5220, { area: 'kingdom', spawn: 'start', time: 1.5 });
        placeCamAndPlayer(60 * T + 5.7, undefined, 48 * T + 2.3, true);
        g.prev = { x: g.player.x - 9.4, y: g.player.y - 6.2, cam: g.cam.x - 7.8 };
        for (const alpha of [0, 0.37, 1, -0.5, 1.7]) {
          recordRender(alphaAndShake, alpha);
        }
        // Same fractional alpha with camFollows = false (simple rounding mode)
        g.camFollows = false;
        recordRender(alphaAndShake, 0.37);
        // With non-zero feel shake offset
        g.camFollows = true;
        g.feel.shake(0.9);
        let st2 = 1.5;
        while (g.feel.offset(st2)[0] === 0 || g.feel.offset(st2)[1] === 0) st2 += 0.01;
        g.time = st2;
        recordRender(alphaAndShake, 0.5);

        // ── Segment 4: entitiesAndCulling ────────────────────────────────────
        const entitiesAndCulling = [];
        // Kingdom: Awakening Grounds (secret chest closed -> opening -> opened, crow, npc facing centre vs left edge, sign, lamp, decor)
        resetRenderSeg(0x5230, { area: 'kingdom', spawn: 'start', time: 1.3 });
        const secretChest = g.ents.find((e) => e.id === 'secret');
        const elder = g.ents.find((e) => e.sprite === 'npc.elder');
        if (!secretChest || !elder) throw new Error('renderTrace: missing secret chest or elder');
        // Frame 0: chest closed, npc facing right because elder.x lies between player.x and player.x + player.w/2
        // (player.x = elder.x - 2 => player.x < elder.x, but player.x + 5 > elder.x => faceLeft = false!)
        placeCamAndPlayer(elder.x - 2, undefined, 0, false);
        recordRender(entitiesAndCulling, 1);
        // Frame 1: chest opening (opened=true, openT=0.25), player centre strictly left of elder.x (faceLeft=true)
        secretChest.opened = true;
        secretChest.openT = 0.25;
        placeCamAndPlayer(elder.x - 8, undefined, 0, false);
        g.time = 1.9;
        recordRender(entitiesAndCulling, 1);
        // Frame 2: chest fully opened (openT=1)
        secretChest.openT = 1;
        g.time = 2.4;
        recordRender(entitiesAndCulling, 1);

        // Kingdom: town, forge, road milestones (unread & read), runestone, bonfire, triggers
        placeCamAndPlayer(84 * T, undefined, 72 * T, false); // guild, forge, smith, anvil, rack, barrel, lamp
        recordRender(entitiesAndCulling, 1);
        const firstMilestone = g.ents.find((e) => e.kind === 'milestone');
        const secondMilestone = g.ents.filter((e) => e.kind === 'milestone')[1];
        if (secondMilestone) secondMilestone.read = true;
        placeCamAndPlayer(112 * T, undefined, 100 * T, false); // trigger, unread + read milestones, deadtree, statue, lamp
        recordRender(entitiesAndCulling, 1);
        placeCamAndPlayer(182 * T, undefined, 170 * T, false); // trigger, bush, bonfire, signpost, cross
        recordRender(entitiesAndCulling, 1);
        // Also frame with runestone, mushroom, fern, grave, cross
        placeCamAndPlayer(135 * T, undefined, 124 * T, false);
        recordRender(entitiesAndCulling, 1);

        // Hall (door with sprite, torch, window, banner, wisp, portrait, pedestals)
        resetRenderSeg(0x5231, { area: 'hall', spawn: 'entry', time: 1.7 });
        placeCamAndPlayer(14 * T, undefined, 0, false);
        recordRender(entitiesAndCulling, 1);
        // Library (archivist, bookshelf, lectern, candles)
        g.enter('library', 'entry', false);
        g.fade = { a: 0, dir: 0, then: null };
        placeCamAndPlayer(14 * T, undefined, 2 * T, false);
        g.time = 2.2;
        recordRender(entitiesAndCulling, 1);
        // Guild (guildmaster, questboard, pedestals, racks, barrel)
        g.enter('guild', 'entry', false);
        g.fade = { a: 0, dir: 0, then: null };
        placeCamAndPlayer(13 * T, undefined, 0, false);
        g.time = 2.5;
        recordRender(entitiesAndCulling, 1);

        // Crypt: pendulum mid-swing, urn whole & broken, rising portal, chain, tablet, shrine
        resetRenderSeg(0x5232, { area: 'crypt', spawn: 'entry', guardianDefeated: true, time: 0.55 });
        // Pendulum at x=960 (col 60): time=0.55 gives non-zero sin(ang)
        placeCamAndPlayer(58 * T, undefined, 50 * T, false);
        recordRender(entitiesAndCulling, 1);
        // Urn whole then broken
        const urn = g.ents.find((e) => e.kind === 'urn');
        if (!urn) throw new Error('renderTrace: missing crypt urn');
        placeCamAndPlayer(urn.x - 24, undefined, g.clampCam(urn.x - g.r.w / 2), false);
        recordRender(entitiesAndCulling, 1);
        urn.done = true;
        recordRender(entitiesAndCulling, 1);
        // Rising portal (portalAppearT < 1)
        g.portalAppearT = 0.55;
        placeCamAndPlayer(139 * T, undefined, 130 * T, false);
        recordRender(entitiesAndCulling, 1);

        // Aurelheim decor with reduced motion OFF then ON (fountain, banner, cherry, oak, wheat, houses, plate, shrine, portrait)
        resetRenderSeg(0x5233, { guardianDefeated: true, reduced: false, time: 1.35 });
        enterAurelheimNow();
        g.time = 1.35;
        placeCamAndPlayer(14 * T, undefined, 2 * T, false); // Crossing: ruin-arch, wheat, shrine, oak, cherry, balustrade
        recordRender(entitiesAndCulling, 1);
        placeCamAndPlayer(70 * T, undefined, 58 * T, false); // Gardens: cherry, banner, fountain, chest, barricade
        recordRender(entitiesAndCulling, 1);
        placeCamAndPlayer(154 * T, undefined, 144 * T, false); // Silent Kingdom: houses, stall, portrait, fountain, note
        recordRender(entitiesAndCulling, 1);
        g.reduced = true;
        placeCamAndPlayer(14 * T, undefined, 2 * T, false);
        recordRender(entitiesAndCulling, 1);
        placeCamAndPlayer(70 * T, undefined, 58 * T, false);
        recordRender(entitiesAndCulling, 1);

        // Explicit culling edge probes in crypt:
        // Foe at camX+w+50 (inside 60, outside 40!), camX+w+59 (inside 60), camX+w+61 (outside 60)
        // Entity (torch with light/glow) just inside & outside 80 px glow, 90 px light, 120 px drawEnt
        resetRenderSeg(0x5234, { area: 'crypt', spawn: 'entry', time: 1.6 });
        placeCamAndPlayer(25 * T, undefined, 20 * T, false);
        const cx = g.cam.x;
        const w = g.r.w;
        const origEnts = g.ents;
        const origFoes = g.foes;
        const probeFoe = origFoes.find((f) => f.kind === 'skeleton') || origFoes[0];
        if (!probeFoe) throw new Error('renderTrace: missing crypt foe for cull probe');
        const makeTorchEnt = (x) => ({
          kind: 'torch', x, y: 8 * T, w: 8, h: 16, phase: 0,
          opened: false, read: false, seen: false, openT: 0, done: false, lit: false,
        });
        try {
          g.foes = [probeFoe];
          probeFoe.x = cx + w + 50; // inside 60, would be missed at 40
          g.ents = [makeTorchEnt(cx + w + 79), makeTorchEnt(cx + w + 81)]; // glow 80 px boundary
          recordRender(entitiesAndCulling, 1);

          probeFoe.x = cx + w + 59; // just inside 60
          g.ents = [makeTorchEnt(cx + w + 89), makeTorchEnt(cx + w + 91)]; // darkness light 90 px boundary
          recordRender(entitiesAndCulling, 1);

          probeFoe.x = cx + w + 61; // just outside 60
          g.ents = [makeTorchEnt(cx + w + 119), makeTorchEnt(cx + w + 121)]; // drawEnt 120 px boundary
          recordRender(entitiesAndCulling, 1);
        } finally {
          g.ents = origEnts;
          g.foes = origFoes;
        }

        // ── Segment 5: darknessAndGlows ──────────────────────────────────────
        const darknessAndGlows = [];
        resetRenderSeg(0x5240, { area: 'crypt', spawn: 'entry', guardianDefeated: true, time: 1.9 });
        // Sanctuary: unlit shrine, tablet, mushroom glow, torch, swing active vs inactive
        placeCamAndPlayer(12 * T, undefined, 0, false);
        pc.atk = { t: 0.08, dir: 1, hit: new Set(), struck: false }; // inside BLADE active window
        recordRender(darknessAndGlows, 1);
        // Light the shrine and move swing outside active window
        const shrine1 = g.ents.find((e) => e.kind === 'shrine' && e.id === 'shrine1');
        if (shrine1) shrine1.lit = true;
        pc.atk = { t: 0.2, dir: 1, hit: new Set(), struck: false }; // outside BLADE active window
        recordRender(darknessAndGlows, 1);
        pc.atk = null;

        // Reliquary + portal: unopened chest vs opened chest, portal light
        const relChest = g.ents.find((e) => e.id === 'reliquary');
        if (!relChest) throw new Error('renderTrace: missing reliquary chest');
        g.portalAppearT = 0.7;
        placeCamAndPlayer(148 * T, undefined, 134 * T, false);
        relChest.opened = false;
        recordRender(darknessAndGlows, 1);
        relChest.opened = true;
        g.portalAppearT = 1.0;
        recordRender(darknessAndGlows, 1);

        // Broken Cloister with foes (foe lights) and sky shafts
        placeCamAndPlayer(86 * T, undefined, 76 * T, false);
        recordRender(darknessAndGlows, 1);

        // Aurelheim lit shrine (glow.sun) & tablet (no glow.soul)
        resetRenderSeg(0x5241, { guardianDefeated: true, time: 1.5 });
        enterAurelheimNow();
        g.time = 1.5;
        const auShrine = g.ents.find((e) => e.kind === 'shrine' && e.id === 'au-crossing');
        if (auShrine) auShrine.lit = true;
        placeCamAndPlayer(10 * T, undefined, 0, false);
        recordRender(darknessAndGlows, 1);

        // ── Segment 6: promptAndVignettes ────────────────────────────────────
        const promptAndVignettes = [];
        resetRenderSeg(0x5250, { area: 'kingdom', spawn: 'start', time: 0.18 });
        // Prompt near a door vs near a signpost over times where sin(t*5)*1.5 vs *2 diverge (t=0.18 -> 1 vs 2)
        const doorEnt = g.ents.find((e) => e.kind === 'door');
        const signEnt = g.ents.find((e) => e.kind === 'sign');
        if (!doorEnt || !signEnt) throw new Error('renderTrace: missing door or sign');
        placeCamAndPlayer(doorEnt.x, undefined, 0, false);
        g.near = doorEnt;
        recordRender(promptAndVignettes, 1); // desktop prompt.1 over door at t=0.18
        g.time = 0.45;
        g.near = signEnt;
        recordRender(promptAndVignettes, 1); // desktop prompt.1 over non-door at t=0.45
        // Touch prompt.0 via instance override (GameUI.isTouch is a getter with no setter)
        try {
          Object.defineProperty(g.ui, 'isTouch', { configurable: true, get: () => true });
          if (g.ui.isTouch !== true) throw new Error('renderTrace: failed to override g.ui.isTouch');
          g.time = 0.18;
          recordRender(promptAndVignettes, 1);
        } finally {
          delete g.ui.isTouch;
        }
        // Prompt hidden while ui.busy === true
        g.ui.say('Old Wanderer', ['Hold still.'], () => undefined);
        recordRender(promptAndVignettes, 1);
        g.ui.endDialogue();

        // Low health in kingdom (NO pulse) vs hurtFlash vs dying
        g.near = null;
        cb.hp = 1;
        g.time = 0.4;
        recordRender(promptAndVignettes, 1); // kingdom hp=1 -> no hurt vignette!
        cb.hurtFlash = 0.7;
        recordRender(promptAndVignettes, 1); // hurtFlash -> creates hurtVignette
        cb.hurtFlash = 0;
        cb.dying = { t: 0.5 };
        recordRender(promptAndVignettes, 1); // dying below 0.85 cap
        cb.dying = { t: 2.0 };
        recordRender(promptAndVignettes, 1); // dying above 0.85 cap
        cb.dying = null;

        // Low health in crypt (pulses!)
        resetRenderSeg(0x5251, { area: 'crypt', spawn: 'entry', hp: 1, time: 0.4 });
        placeCamAndPlayer(12 * T, undefined, 0, false);
        recordRender(promptAndVignettes, 1);

        // Low health in Aurelheim (pulses, no normal dark vignette!)
        resetRenderSeg(0x5252, { guardianDefeated: true, hp: 1, time: 0.4 });
        enterAurelheimNow();
        cb.hp = 1;
        g.time = 0.4;
        placeCamAndPlayer(12 * T, undefined, 0, false);
        recordRender(promptAndVignettes, 1);

        // Viewport resize -> g.resize() must drop & remake both vignette and hurtVignette at new size
        resetRenderSeg(0x5253, { area: 'kingdom', spawn: 'start', time: 1.0 });
        placeCamAndPlayer(12 * T, undefined, 0, false);
        cb.hurtFlash = 0.6;
        recordRender(promptAndVignettes, 1); // old size vignettes
        const vp = g.ui.viewport;
        const origWStyle = vp.style.width;
        const origHStyle = vp.style.height;
        try {
          vp.style.width = '760px';
          vp.style.height = '430px';
          g.resize();
          cb.hurtFlash = 0.6;
          recordRender(promptAndVignettes, 1); // new size vignettes
        } finally {
          vp.style.width = origWStyle;
          vp.style.height = origHStyle;
          g.resize();
        }

        // ── Segment 7: overlaysAndBlink ──────────────────────────────────────
        const overlaysAndBlink = [];
        resetRenderSeg(0x5260, { guardianDefeated: true, time: 2.0 });
        enterAurelheimNow();
        g.time = 2.0;
        placeCamAndPlayer(262 * T, undefined, 254 * T, false);

        // Blink on (floor(inv*14) even), blink off (odd), hurt tint (> 0.12), no blink while dying
        cb.inv = 0.3; // floor(4.2) = 4 (even -> blink hides hero)
        cb.hurtT = 0.2; // > 0.12
        recordRender(overlaysAndBlink, 1);
        cb.inv = 0.37; // floor(5.18) = 5 (odd -> hero visible with hurt tint)
        recordRender(overlaysAndBlink, 1);
        cb.hurtT = 0.08; // <= 0.12 (no hurt tint)
        recordRender(overlaysAndBlink, 1);
        cb.inv = 0.3;
        cb.dying = { t: 0.2 }; // dying suppresses blink
        recordRender(overlaysAndBlink, 1);
        cb.inv = 0;
        cb.hurtT = 0;
        cb.dying = null;

        // Defeat haze: fall below cap (t=0.5 -> 0.19), fall above cap (t=2.0 -> 0.45),
        // later stage 'kneel' (0.48) with aldric facing -1, facing +1, and aldric = null,
        // and 'overwhelm' stage (no haze)
        const savedAldric = g.aldric;
        if (!savedAldric) throw new Error('renderTrace: missing aldric in aurelheim');
        g.defeatSeq = { stage: 'fall', t: 0.5, totalT: 0.5, skippable: false, earned: true };
        recordRender(overlaysAndBlink, 1);
        g.defeatSeq = { stage: 'fall', t: 2.0, totalT: 2.0, skippable: false, earned: true };
        recordRender(overlaysAndBlink, 1);
        g.defeatSeq = { stage: 'kneel', t: 0.8, totalT: 2.8, skippable: true, earned: true };
        savedAldric.facing = -1;
        recordRender(overlaysAndBlink, 1);
        pixels.defeatHaze = hashCanvasPixels(g.r.canvas);
        savedAldric.facing = 1;
        recordRender(overlaysAndBlink, 1);
        g.aldric = null;
        recordRender(overlaysAndBlink, 1);
        g.aldric = savedAldric;
        g.defeatSeq = { stage: 'overwhelm', t: 0.3, totalT: 0.3, skippable: false, earned: true };
        recordRender(overlaysAndBlink, 1);
        g.defeatSeq = null;

        // Overwhelm flash below and above 0.92, fade in both colours, flash + fade on same frame
        g.overwhelmFlash = 0.5;
        recordRender(overlaysAndBlink, 1);
        g.overwhelmFlash = 1.4;
        recordRender(overlaysAndBlink, 1);
        g.overwhelmFlash = 0.5;
        g.fadeColor = '#F5DDA0';
        g.fade = { a: 0.6, dir: 0, then: null };
        recordRender(overlaysAndBlink, 1); // flash BEFORE fade
        g.overwhelmFlash = 0;
        g.fadeColor = '#050609';
        g.fade = { a: 0.8, dir: 0, then: null };
        recordRender(overlaysAndBlink, 1);

        // Echo text: below 0.02 (hidden), between 0.02 and 1 (0.65), and above 1 (1.4 -> clamped 1)
        g.echoText = 'Wake up.';
        g.echoAlpha = 0.015;
        recordRender(overlaysAndBlink, 1);
        g.echoAlpha = 0.65;
        recordRender(overlaysAndBlink, 1);
        g.echoAlpha = 1.4;
        recordRender(overlaysAndBlink, 1);

        // Restore hand-set state cleanly
        g.echoText = '';
        g.echoAlpha = 0;
        g.fade = { a: 0, dir: 0, then: null };
        g.fadeColor = '#050609';
        g.overwhelmFlash = 0;
        g.defeatSeq = null;

        return {
          builds,
          backdrops,
          alphaAndShake,
          entitiesAndCulling,
          darknessAndGlows,
          promptAndVignettes,
          overlaysAndBlink,
          pixels,
        };
      } finally {
        recording = false;
        Math.random = origRandom;
        for (const m of wrappedMethods) ctx[m] = origCtx[m];
        ctx.createLinearGradient = origCreateLinGrad;
        for (const prop of wrappedProps) delete ctx[prop];
        g.lighting.begin = origLightBegin;
        g.lighting.light = origLightLight;
        g.lighting.edge = origLightEdge;
        g.lighting.shaft = origLightShaft;
        g.lighting.end = origLightEnd;
        g.reduced = false;
      }
    })()`);

    assertNoErrors('render trace');

    // 15. Seeded obstacle trace on a fresh page (T-032, TD-013): Aurelheim's timed gilded gate opening, freeing and
    //     re-solidifying its cells, its latch once the player is past it, and projectiles that stop at the closed gate,
    //     the floor and an unbroken barricade but fly through the open gate, a one-way platform and a broken barricade.
    await cdp.evaluate<void>(`try { localStorage.removeItem('yf:adventure'); localStorage.removeItem('yf:ach'); } catch {}`);
    await cdp.send('Page.navigate', { url: baseUrl });
    await waitFor(
      `document.readyState === 'complete' && Boolean(document.querySelector('[data-start]'))`,
      'fresh title ready for obstacle trace',
    );
    await beginFromTitle(cdp, waitFor);
    await waitFor(
      `Boolean(window.__game) && Boolean(document.querySelector('[data-adv-loading]')?.hidden)`,
      'fresh game mounted for obstacle trace',
    );

    const obstacleTrace = await cdp.evaluate<Record<string, string[]>>(`(async () => {
      const DT = 1 / 60;
      const T = 16;
      const g = window.__game;
      g.rng = { next: () => Math.random() }; // gameplay draws follow this page's Math.random stub (T-011)
      const pc = g.pc;
      const cb = g.combat;
      const gr = g.grid;
      g.loop.stop();
      await g.preloadAurelheim();

      const makeSeeded = (seed) => {
        let s = seed >>> 0;
        return () => {
          s = (s + 0x6d2b79f5) >>> 0;
          let t = Math.imul(s ^ (s >>> 15), 1 | s);
          t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
          return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
        };
      };
      const origRandom = Math.random;
      let seededFn = makeSeeded(0x0b000001);
      Math.random = () => seededFn();

      try {
        g.save.progress.flags.guardian = true;
        g.fade = { a: 0, dir: 0, then: null };
        g.transitioning = false;
        g.save.progress.flags.maera = true;
        g.save.progress.flags.sorenna = true;
        g.enterAurelheim();
        for (let i = 0; i < 60 && g.area.id !== 'aurelheim'; i++) g.update(DT);
        if (g.area.id !== 'aurelheim') throw new Error('obstacleTrace: failed to enter aurelheim');

        const tg = g.auTimedGate;
        const bar = g.auBarricades.find((b) => b.col === 83);
        if (!tg || !bar) throw new Error('obstacleTrace: timed gate or garden barricade missing');
        const cols = gr.map.cols;
        // Cells as digits (0 air, 1 solid, 2 one-way), top row first.
        const column = (col, r0, r1) => {
          let s = '';
          for (let r = r0; r <= r1; r++) s += gr.cells[r * cols + col];
          return s;
        };
        const gateCells = () => column(tg.gateCol, tg.rows[0], tg.rows[1]);
        const barCells = () => column(bar.col, bar.rows[0], bar.rows[1]);
        if (gateCells() !== '1111' || barCells() !== '11') {
          throw new Error('obstacleTrace: gate or barricade does not start solid (' + gateCells() + ', ' + barCells() + ')');
        }

        const placePlayer = (x) => {
          g.player.x = x;
          g.player.y = gr.groundBelow(x) - g.player.h;
          g.player.vx = 0;
          g.player.vy = 0;
          g.player.grounded = true;
          g.look = pc.facing * 24;
          g.cam.x = g.clampCam(g.player.x - g.r.w / 2);
          g.prev = { x: g.player.x, y: g.player.y, cam: g.cam.x };
        };
        // The player's centre on the plate's centre (the plate counts within 14 px of it).
        const plateX = tg.plateCol * T + 8 - g.player.w / 2;
        const resetSeg = (seed, x, opts = {}) => {
          seededFn = makeSeeded(seed);
          if (g.ui.busy) g.ui.endDialogue();
          g.foes = [];
          g.auProjectiles = [];
          g.auBeams = [];
          g.auRunes = [];
          g.loot.pickups = [];
          g.input.clear();
          cb.hp = g.maxHp;
          cb.inv = 0;
          cb.hurtT = 0;
          cb.shoveT = 0;
          cb.ward = 0;
          cb.dying = null;
          pc.atk = null;
          pc.atkBuffer = 0;
          pc.dash = null;
          pc.dashBuffer = 0;
          pc.facing = opts.facing ?? 1;
          if (opts.closeGate) {
            tg.openTimer = 0;
            tg.k = 1;
            tg.pressed = false;
            for (let r = tg.rows[0]; r <= tg.rows[1]; r++) gr.cells[r * cols + tg.gateCol] = 1;
          }
          placePlayer(x);
        };
        const frame = (out) => {
          g.update(DT);
          g.render(1);
          const p = g.player;
          out.push(
            p.x + ',' + p.y + ',' + (p.grounded ? 1 : 0) + ',' + cb.hp +
            '|' + (tg.pressed ? 1 : 0) + ',' + tg.openTimer + ',' + tg.k + ',' + gateCells() +
            '|' + bar.hits + ',' + (bar.broken ? 1 : 0) + ',' + barCells() +
            '|' + g.auProjectiles.map((q) => q.kind + ',' + q.x + ',' + q.y + ',' + q.t).join(';'),
          );
        };
        // Steps without recording, checking a condition on every frame.
        const quietly = (frames, check, what) => {
          for (let i = 0; i < frames; i++) {
            g.update(DT);
            g.render(1);
            if (!check()) throw new Error('obstacleTrace: ' + what + ' (frame ' + i + ')');
          }
        };

        // 1. Standing on the plate raises the gate; its four cells turn to air as it passes half-open.
        const gateOpens = [];
        resetSeg(0x0b000101, plateX);
        for (let i = 0; i < 30; i++) frame(gateOpens);
        if (!tg.pressed || tg.k !== 0 || gateCells() !== '0000') {
          throw new Error('obstacleTrace: the plate did not open the gate (k=' + tg.k + ', cells=' + gateCells() + ')');
        }

        // 2. Off the plate, the gate stays open until its timer runs out, then falls and its cells turn solid again.
        const gateCloses = [];
        placePlayer(198 * T);
        frame(gateCloses);
        if (tg.pressed) throw new Error('obstacleTrace: the plate stayed pressed after the player left it');
        let waited = 0;
        while (tg.openTimer > 0.1) {
          g.update(DT);
          g.render(1);
          waited++;
          if (tg.k !== 0 || gateCells() !== '0000' || waited > 600) {
            throw new Error('obstacleTrace: the gate shut before its timer ran out (k=' + tg.k + ', timer=' + tg.openTimer + ')');
          }
        }
        gateCloses.push('waited ' + waited + ' frames with the gate open');
        for (let i = 0; i < 50; i++) frame(gateCloses);
        if (tg.openTimer !== 0 || tg.k !== 1 || gateCells() !== '1111') {
          throw new Error('obstacleTrace: the gate did not close (k=' + tg.k + ', cells=' + gateCells() + ')');
        }

        // 3. Once the player is past the gate it stays open for good, long after its timer would have run out.
        const latchedOpen = [];
        resetSeg(0x0b000301, plateX, { closeGate: true });
        quietly(30, () => true, 'unreachable');
        if (tg.k !== 0) throw new Error('obstacleTrace: the gate did not open for the latch (k=' + tg.k + ')');
        placePlayer(215 * T);
        for (let i = 0; i < 5; i++) frame(latchedOpen);
        quietly(480, () => tg.k === 0 && gateCells() === '0000', 'the latched gate closed');
        for (let i = 0; i < 5; i++) frame(latchedOpen);
        if (tg.openTimer !== 9999) throw new Error('obstacleTrace: the gate did not latch (timer=' + tg.openTimer + ')');

        // 4. An arrow stops at the closed gate; with the gate open it flies through and on until its lifetime ends.
        const arrowAndGate = [];
        resetSeg(0x0b000401, 198 * T, { closeGate: true });
        const shoot = (x, y, vx, vy, kind = 'arrow') => g.api.spawnProjectile({ kind, x, y, vx, vy, damage: 1 });
        shoot(210 * T + 8, 7 * T + 8, 180, 0);
        for (let i = 0; i < 16; i++) frame(arrowAndGate);
        if (g.auProjectiles.length !== 0) throw new Error('obstacleTrace: the closed gate did not stop the arrow');
        placePlayer(plateX);
        quietly(30, () => true, 'unreachable');
        if (gateCells() !== '0000') throw new Error('obstacleTrace: the gate did not open for the arrow');
        placePlayer(198 * T);
        shoot(210 * T + 8, 7 * T + 8, 180, 0);
        let flew = 0;
        while (g.auProjectiles.length > 0 && flew < 200) {
          frame(arrowAndGate);
          flew++;
        }
        if (flew < 140) throw new Error('obstacleTrace: the arrow did not fly through the open gate (' + flew + ' frames)');

        // 5. An orb falling through the one-way balcony (cols 200..202, row 8) stops on the marble floor (row 10).
        const orbAndFloor = [];
        resetSeg(0x0b000501, 196 * T, { closeGate: true });
        shoot(201 * T + 8, 7 * T, 0, 120, 'orb');
        for (let i = 0; i < 30; i++) frame(orbAndFloor);
        if (g.auProjectiles.length !== 0) throw new Error('obstacleTrace: the floor did not stop the orb');

        // 6. An arrow stops at the unbroken garden barricade without harming it; once two blade hits break it,
        //    the next arrow flies through its column and strikes the player standing just behind it (col 82).
        const barricade = [];
        resetSeg(0x0b000601, 82 * T, { closeGate: true });
        shoot(86 * T + 8, 11 * T + 4, -180, 0);
        for (let i = 0; i < 18; i++) frame(barricade);
        if (g.auProjectiles.length !== 0 || bar.hits !== 0 || cb.hp !== g.maxHp) {
          throw new Error('obstacleTrace: the barricade did not stop the arrow (hits=' + bar.hits + ', hp=' + cb.hp + ')');
        }
        resetSeg(0x0b000602, 83 * T - 20);
        for (let s = 0; s < 2; s++) {
          g.input.pressed.add('attack');
          for (let i = 0; i < 18; i++) frame(barricade);
        }
        if (!bar.broken || barCells() !== '00') throw new Error('obstacleTrace: the barricade did not break (hits=' + bar.hits + ')');
        resetSeg(0x0b000603, 82 * T);
        shoot(86 * T + 8, 11 * T + 4, -180, 0);
        for (let i = 0; i < 36; i++) frame(barricade);
        if (cb.hp !== g.maxHp - 1 || g.auProjectiles.length !== 0) {
          throw new Error('obstacleTrace: the arrow did not pass the broken barricade (hp=' + cb.hp + ')');
        }

        return { gateOpens, gateCloses, latchedOpen, arrowAndGate, orbAndFloor, barricade };
      } finally {
        Math.random = origRandom;
      }
    })()`);

    assertNoErrors('obstacle trace');

    // 16. Seeded interaction trace on a fresh page (T-033, TD-013): which thing is in reach and the hint it shows,
    //     then talking, reading and opening across the kingdom, the library and the guild hall, with the saves,
    //     achievements, healing and panels each one brings. It records no panel or dialogue text, only counts and
    //     states, so a change to the portfolio's words does not move it.
    await cdp.evaluate<void>(`try { localStorage.removeItem('yf:adventure'); localStorage.removeItem('yf:ach'); } catch {}`);
    await cdp.send('Page.navigate', { url: baseUrl });
    await waitFor(
      `document.readyState === 'complete' && Boolean(document.querySelector('[data-start]'))`,
      'fresh title ready for interaction trace',
    );
    await beginFromTitle(cdp, waitFor);
    await waitFor(
      `Boolean(window.__game) && Boolean(document.querySelector('[data-adv-loading]')?.hidden)`,
      'fresh game mounted for interaction trace',
    );

    const interactionTrace = await cdp.evaluate<Record<string, string[]>>(`(async () => {
      const DT = 1 / 60;
      const T = 16;
      const g = window.__game;
      g.rng = { next: () => Math.random() }; // gameplay draws follow this page's Math.random stub (T-011)
      const pc = g.pc;
      const cb = g.combat;
      g.loop.stop();

      const makeSeeded = (seed) => {
        let s = seed >>> 0;
        return () => {
          s = (s + 0x6d2b79f5) >>> 0;
          let t = Math.imul(s ^ (s >>> 15), 1 | s);
          t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
          return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
        };
      };
      const origRandom = Math.random;
      let seededFn = makeSeeded(0x1a000001);
      Math.random = () => seededFn();
      const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

      try {
        if (g.area.id !== 'kingdom') throw new Error('interactionTrace: the game did not start in the kingdom (' + g.area.id + ')');
        const achievements = () => {
          try {
            const list = JSON.parse(localStorage.getItem('yf:ach') ?? '[]');
            return Array.isArray(list) ? [...list].sort().join('/') : '';
          } catch {
            return '';
          }
        };
        // One line per frame: the kind in reach and its hint's key and verb (names come from the portfolio, so they
        // are left out); the dialogue's line, line count and letters shown ('all' once the line is out); the panel;
        // sitting, health, facing and x; achievements; saved chests and read milestones; lecterns read.
        const snap = (out) => {
          const n = g.near;
          const d = g.ui.dialogueState;
          const p = g.player;
          out.push(
            (n ? n.kind : '-') +
            '|' + (g.ui.hintText ?? '').split(' · ')[0] +
            '|' + (d ? d.index + '/' + d.lines.length + ',' + (d.shown >= d.lines[d.index].length ? 'all' : d.shown) : '-') +
            '|' + (g.ui.panelOpen ? 1 : 0) + ',' + (g.panelKind ?? '-') +
            '|' + (g.sitting ? 1 : 0) + ',' + cb.hp + ',' + pc.facing + ',' + p.x +
            '|' + achievements() +
            '|' + g.save.progress.chests.length + ',' + g.save.progress.read.length + ',' + g.readBranches.size,
          );
        };
        const frame = (out) => {
          g.update(DT);
          g.render(1);
          snap(out);
        };
        const placePlayer = (x, y) => {
          g.player.x = x;
          g.player.y = y ?? g.grid.groundBelow(x + g.player.w / 2) - g.player.h;
          g.player.vx = 0;
          g.player.vy = 0;
          g.player.grounded = true;
          g.cam.x = g.clampCam(g.player.x - g.r.w / 2);
          g.prev = { x: g.player.x, y: g.player.y, cam: g.cam.x };
        };
        const resetSeg = (seed, area) => {
          seededFn = makeSeeded(seed);
          if (g.ui.panelOpen) g.ui.closePanel();
          if (g.ui.busy) g.ui.endDialogue();
          g.loop.stop();
          if (area && g.area.id !== area) g.enter(area, 'entry', false);
          if (g.area.id !== (area ?? 'kingdom')) throw new Error('interactionTrace: not in ' + (area ?? 'kingdom') + ' (' + g.area.id + ')');
          g.foes = [];
          g.fade = { a: 0, dir: 0, then: null };
          g.transitioning = false;
          g.sitting = false;
          g.resting = 0;
          g.awakeningT = 0;
          g.tip = null;
          g.input.uiCapture = false;
          g.input.clear();
          cb.hp = g.maxHp;
          cb.inv = 0;
          cb.hurtT = 0;
          cb.shoveT = 0;
          cb.dying = null;
          pc.atk = null;
          pc.dash = null;
          pc.facing = -1;
        };
        const find = (kind, test = () => true) => {
          const e = g.ents.find((x) => x.kind === kind && test(x));
          if (!e) throw new Error('interactionTrace: no ' + kind + ' in ' + g.area.id);
          return e;
        };
        // The player's centre this many px left of the entity's x.
        const beside = (e, dx = 12) => placePlayer(e.x - dx - g.player.w / 2);
        const press = (action) => g.input.pressed.add(action);
        // Esc closes the panel the way a player does, then the trace stops the loop the panel restarted.
        const closePanel = () => {
          g.onAction('back');
          g.loop.stop();
        };

        // 1. The reach window: sweep past the first signpost, then stand below and on the hill chest's ledge.
        const reachWindow = [];
        resetSeg(0x1a000101);
        const sign = find('sign');
        for (let dx = -30; dx <= 30; dx += 2) {
          placePlayer(sign.x + dx - g.player.w / 2);
          frame(reachWindow);
        }
        const hill = find('chest', (e) => e.id === 'hill');
        beside(hill, 0);
        frame(reachWindow);
        placePlayer(hill.x - g.player.w / 2, hill.y - g.player.h);
        frame(reachWindow);
        if (g.near !== hill) throw new Error('interactionTrace: the hill chest is not in reach from its ledge');

        // 2. The Old Wanderer: interact turns the player to him and starts his lines; each press reveals, then turns.
        const wanderer = [];
        resetSeg(0x1a000201);
        const elder = find('npc', (e) => e.name === 'Old Wanderer');
        beside(elder);
        press('interact');
        for (let i = 0; i < 6; i++) frame(wanderer);
        if (!g.ui.busy || pc.facing !== 1) throw new Error('interactionTrace: talking did not start, or did not face him');
        for (let i = 0; i < 20 && g.ui.busy; i++) {
          g.onAction('interact');
          frame(wanderer);
        }
        if (g.ui.busy || g.ui.panelOpen) throw new Error('interactionTrace: the Wanderer did not finish talking');

        // 3. The Blacksmith, by up: one line, then his arsenal panel and the quartermaster achievement.
        const blacksmith = [];
        resetSeg(0x1a000301);
        beside(find('npc', (e) => e.name === 'Blacksmith'));
        press('up');
        for (let i = 0; i < 3; i++) frame(blacksmith);
        g.onAction('interact');
        snap(blacksmith);
        g.onAction('interact');
        snap(blacksmith);
        if (!g.ui.panelOpen || !achievements().includes('quartermaster')) throw new Error('interactionTrace: the arsenal did not open');
        closePanel();
        frame(blacksmith);

        // 4. The secret chest: opening saves it and earns treasure, and its panel follows 420 ms later; once open it
        //    stays in reach and opens its panel at once.
        const secretChest = [];
        resetSeg(0x1a000401);
        const secret = find('chest', (e) => e.id === 'secret');
        placePlayer(secret.x + 4 - g.player.w / 2);
        press('interact');
        for (let i = 0; i < 3; i++) frame(secretChest);
        if (!secret.opened || g.ui.panelOpen) throw new Error('interactionTrace: the chest did not open, or its panel came at once');
        await wait(600);
        snap(secretChest);
        if (!g.ui.panelOpen) throw new Error('interactionTrace: the chest panel did not follow');
        closePanel();
        frame(secretChest);
        press('interact');
        frame(secretChest);
        if (!g.ui.panelOpen) throw new Error('interactionTrace: the open chest did not open its panel again');
        closePanel();
        frame(secretChest);

        // 5. The Bonfire: resting heals, sits the player down and opens the contact panel; closing it stands them up.
        const bonfire = [];
        resetSeg(0x1a000501);
        cb.hp = 1;
        beside(find('bonfire'));
        frame(bonfire);
        press('interact');
        frame(bonfire);
        if (!g.sitting || cb.hp !== g.maxHp || !g.ui.panelOpen) throw new Error('interactionTrace: the bonfire did not heal and seat the player');
        closePanel();
        for (let i = 0; i < 3; i++) frame(bonfire);
        if (g.sitting) throw new Error('interactionTrace: closing the bonfire panel left the player sitting');

        // 6. The first milestone is saved as read once, however often it is read.
        const milestone = [];
        resetSeg(0x1a000601);
        beside(find('milestone'), 0);
        for (let n = 0; n < 2; n++) {
          press('interact');
          frame(milestone);
          closePanel();
          frame(milestone);
        }
        if (g.save.progress.read.length !== 1) throw new Error('interactionTrace: a milestone was saved ' + g.save.progress.read.length + ' times');

        // 7. The library: the third different tome read earns the scholar; a tome read twice counts once.
        const lecterns = [];
        resetSeg(0x1a000701, 'library');
        const tomes = g.ents.filter((e) => e.kind === 'lectern');
        if (tomes.length < 3) throw new Error('interactionTrace: fewer than three lecterns');
        for (const e of [tomes[0], tomes[0], tomes[1], tomes[2]]) {
          beside(e, 0);
          press('interact');
          frame(lecterns);
          closePanel();
          frame(lecterns);
        }
        if (g.readBranches.size !== 3 || !achievements().includes('scholar')) throw new Error('interactionTrace: three tomes did not earn the scholar');

        // 8. The guild hall's quest board earns the questgiver.
        const questBoard = [];
        resetSeg(0x1a000801, 'guild');
        beside(find('board'), 0);
        press('interact');
        frame(questBoard);
        if (!g.ui.panelOpen || !achievements().includes('questgiver')) throw new Error('interactionTrace: the quest board did not open');
        closePanel();
        frame(questBoard);

        return { reachWindow, wanderer, blacksmith, secretChest, bonfire, milestone, lecterns, questBoard };
      } finally {
        Math.random = origRandom;
        if (g.ui.panelOpen) g.ui.closePanel();
        g.loop.stop();
      }
    })()`);

    assertNoErrors('interaction trace');

    // 17. Seed replay (T-011, D-014): fresh pages opened with ?seed= play a crypt descent the same way
    //     whatever Math.random() does (it only drives cosmetics now), and another seed plays it differently.
    type SeedReplay = {
      seed: number;
      kept: string[];
      blessing: string | null;
      relic: string | null;
      choices: string[];
      souls: number;
      draws: Record<string, number>;
      frames: number;
      trace: string;
      strays: number;
      noiseDraws: number;
    };
    const replaySeed = async (seed: number, noise: number): Promise<SeedReplay> => {
      await cdp.send('Page.navigate', { url: `${baseUrl}?seed=${seed}` });
      await waitFor(
        `document.readyState === 'complete' && Boolean(document.querySelector('[data-start]'))`,
        'fresh title ready for seed replay',
      );
      // Cleared only now: the page just left saved the game on pagehide, after anything cleared before navigating.
      await cdp.evaluate<void>(`try { localStorage.removeItem('yf:adventure'); localStorage.removeItem('yf:ach'); } catch {}`);
      await beginFromTitle(cdp, waitFor);
      await waitFor(
        `Boolean(window.__game) && Boolean(document.querySelector('[data-adv-loading]')?.hidden)`,
        'fresh game mounted for seed replay',
      );
      const run = await cdp.evaluate<SeedReplay>(`(async () => {
        const DT = 1 / 60;
        const g = window.__game;
        g.loop.stop();
        g.resizeObs.disconnect();
        const { createRng } = await import('/src/game/engine/rng.ts');
        if (g.save.character.souls !== 0 || g.save.character.relics.length > 0 || g.save.progress.chests.length > 0)
          throw new Error('seed replay: the game did not start from a fresh save');

        const makeSeeded = (seed) => {
          let s = seed >>> 0;
          return () => {
            s = (s + 0x6d2b79f5) >>> 0;
            let t = Math.imul(s ^ (s >>> 15), 1 | s);
            t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
            return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
          };
        };
        const hashList = (items) => {
          let h1 = 0x811c9dc5 >>> 0;
          let h2 = 0x9e3779b9 >>> 0;
          for (let i = 0; i < items.length; i++) {
            const str = items[i];
            for (let j = 0; j < str.length; j++) {
              const c = str.charCodeAt(j);
              h1 = Math.imul(h1 ^ c, 0x01000193) >>> 0;
              h2 = Math.imul((h2 + c + ((h2 << 6) >>> 0) + (h2 >>> 2)) >>> 0, 0x85ebca6b) >>> 0;
            }
            h1 = Math.imul(h1 ^ 0xff, 0x01000193) >>> 0;
            h2 = Math.imul(h2 ^ 0xa5, 0xc2b2ae35) >>> 0;
          }
          return items.length + '#' + h1.toString(16).padStart(8, '0') + h2.toString(16).padStart(8, '0');
        };

        // Every gameplay draw must come from createRng(g.seed), after the training dummy's spawn roll in the kingdom.
        const ref = createRng(g.seed);
        ref.next();
        const inner = g.rng;
        let draws = 0;
        let strays = 0;
        g.rng = {
          next: () => {
            const v = inner.next();
            if (v !== ref.next()) strays++;
            draws++;
            return v;
          },
        };
        // Cosmetic noise: particles, sound and idle animations draw from it, and gameplay must not notice.
        const origRandom = Math.random;
        const noise = makeSeeded(${noise});
        let noiseDraws = 0;
        Math.random = () => {
          noiseDraws++;
          return noise();
        };

        const pc = g.pc;
        const cb = g.combat;
        const gr = g.grid;
        const drawsBy = {};
        const segment = (name, body) => {
          const before = draws;
          body();
          drawsBy[name] = draws - before;
        };
        const log = [];
        const frame = () => {
          cb.hp = g.maxHp; // the replay's player never falls
          g.update(DT);
          log.push(
            g.player.x.toFixed(2) + ',' + g.player.y.toFixed(2) + '|' +
              g.foes.map((f) => f.kind + ':' + f.state + ':' + f.x.toFixed(1) + ',' + f.y.toFixed(1) + ':' + f.hp).join(';') + '|' +
              g.loot.pickups.map((k) => k.kind + ':' + k.x.toFixed(1) + ',' + k.y.toFixed(1)).join(';') + '|' +
              g.save.character.souls,
          );
        };
        const placePlayer = (x) => {
          g.player.x = x - g.player.w / 2;
          g.player.y = gr.groundBelow(x) - g.player.h;
          g.player.vx = 0;
          g.player.vy = 0;
          g.player.grounded = true;
          pc.facing = 1;
          g.look = pc.facing * 24;
          g.cam.x = g.clampCam(g.player.x - g.r.w / 2);
          g.prev = { x: g.player.x, y: g.player.y, cam: g.cam.x };
        };
        // Strikes from just left of x, facing right, then plays on.
        const strikeAt = (x, frames) => {
          placePlayer(x - 18);
          g.input.pressed.add('attack');
          for (let i = 0; i < frames; i++) frame();
        };

        try {
          g.time = 0;
          g.feel.reset();
          g.fade = { a: 0, dir: 0, then: null };
          g.transitioning = false;

          // Down into the crypt: its random groups pick their members and the foes roll as they spawn.
          segment('descend', () => g.enter('crypt', 'entry', false));
          const kept = [
            ...g.foes.map((f) => f.kind + '@' + Math.round(f.x) + (f.facing > 0 ? '>' : '<')),
            ...g.ents.filter((e) => e.kind === 'urn').map((e) => 'urn@' + Math.round(e.x)),
          ];
          // The first shrine blesses the descent.
          const shrine = g.ents.find((e) => e.kind === 'shrine' && e.id === 'shrine1');
          segment('rest', () => {
            placePlayer(shrine.x - 12);
            g.rest(shrine);
            for (let i = 0; i < 150; i++) frame();
          });
          const blessing = g.blessing;
          // Every foe before the arena, left to right: skeletons fall and crows dive, dropping souls.
          segment('skirmish', () => {
            for (const f of g.foes.filter((f) => f.kind !== 'guardian').sort((a, b) => a.x - b.x))
              for (let i = 0; i < 30 && !f.dead; i++) strikeAt(f.x, 16);
          });
          // The urns still standing break into souls.
          segment('urns', () => {
            for (const u of g.ents.filter((e) => e.kind === 'urn' && !e.done)) strikeAt(u.x, 60);
          });
          // The trial chest holds a relic.
          const chest = g.ents.find((e) => e.kind === 'chest' && e.id === 'trial');
          segment('relic', () => g.interact(chest));
          const relic = g.loot.pickups.find((k) => k.kind === 'relic')?.id ?? null;
          // The Guardian chooses its attacks through both phases.
          const boss = g.foes.find((f) => f.kind === 'guardian');
          const choices = [];
          segment('guardian', () => {
            placePlayer(g.area.arena.trigger + 24);
            let last = boss.state;
            for (let i = 0; i < 60 * 60 && !boss.dead; i++) {
              if (i % 20 === 0) {
                placePlayer(boss.x - 30);
                g.input.pressed.add('attack');
              }
              frame();
              if (boss.state !== last) {
                last = boss.state;
                if (last === 'walk' || last.endsWith('Wind')) choices.push(last);
              }
            }
          });
          return {
            seed: g.seed,
            kept,
            blessing,
            relic,
            choices,
            souls: g.save.character.souls,
            draws: drawsBy,
            frames: log.length,
            trace: hashList(log),
            strays,
            noiseDraws,
          };
        } finally {
          Math.random = origRandom;
          g.rng = inner;
        }
      })()`);
      assertNoErrors('seed replay');
      return run;
    };
    const SEED = 20261210;
    const OTHER_SEED = 20261211;
    const replayA = await replaySeed(SEED, 0x5eed0001);
    const replayB = await replaySeed(SEED, 0x5eed0002);
    const replayC = await replaySeed(OTHER_SEED, 0x5eed0001);
    for (const [name, run, seed] of [['A', replayA, SEED], ['B', replayB, SEED], ['C', replayC, OTHER_SEED]] as const) {
      if (run.seed !== seed) throw new Error(`seed replay ${name}: ?seed=${seed} gave the game seed ${run.seed}`);
      if (run.strays > 0) throw new Error(`seed replay ${name}: ${run.strays} gameplay draw(s) strayed from createRng(${seed})`);
      if (run.noiseDraws === 0) throw new Error(`seed replay ${name}: nothing drew from Math.random(), so the noise proved nothing`);
    }
    const replayOf = (r: SeedReplay) => ({
      seed: r.seed,
      kept: r.kept,
      blessing: r.blessing,
      relic: r.relic,
      choices: r.choices,
      souls: r.souls,
      draws: r.draws,
      frames: r.frames,
      trace: r.trace,
    });
    if (JSON.stringify(replayOf(replayB)) !== JSON.stringify(replayOf(replayA)))
      throw new Error(
        `seed replay: seed ${SEED} played out differently under other Math.random() noise:\n${JSON.stringify(replayOf(replayA))}\n${JSON.stringify(replayOf(replayB))}`,
      );
    if (replayC.trace === replayA.trace) throw new Error(`seed replay: seeds ${SEED} and ${OTHER_SEED} played out the same`);
    const seedTrace = { replay: replayOf(replayA), otherSeed: replayOf(replayC) };

    // The vertical camera (T-053, D-046). A 50 × 48 crypt cavern built here (nothing ships) is entered at its top; the
    // wanderer walks into its shaft, falls to the floor, jumps there, stands on a high ledge, and is spawned again from
    // row 20. A skeleton waits on the floor, far below the view at first. One record per phase, so a change to the
    // framing, the look-ahead, the spawn rows or the foes' wake band shows here; areas one view tall are not involved.
    await cdp.send('Page.navigate', { url: baseUrl });
    await waitFor(`document.readyState === 'complete' && Boolean(document.querySelector('[data-start]'))`, 'fresh title ready for the camera trace');
    await cdp.evaluate<void>(`try { localStorage.removeItem('yf:adventure'); localStorage.removeItem('yf:ach'); } catch {}`);
    await beginFromTitle(cdp, waitFor);
    await waitFor(`Boolean(window.__game) && Boolean(document.querySelector('[data-adv-loading]')?.hidden)`, 'fresh game mounted for the camera trace');
    const cameraTrace = await cdp.evaluate<Record<string, unknown>>(`(async () => {
      const DT = 1 / 60;
      const T = 16;
      const g = window.__game;
      g.loop.stop();
      g.resizeObs.disconnect();
      const { createRng } = await import('/src/game/engine/rng.ts');
      g.rng = createRng(53);
      const COLS = 50;
      const ROWS = 48;
      const tiles = [];
      for (let r = 0; r < ROWS; r++) {
        let s = '';
        for (let c = 0; c < COLS; c++) {
          let ch = '.';
          if (c === 0 || c === COLS - 1) ch = 'B';
          else if (r >= 44) ch = '#';
          else if ((r === 8 || r === 9) && (c < 19 || c > 23)) ch = '#';
          else if (r === 20 && c >= 36 && c <= 41) ch = '=';
          s += ch;
        }
        tiles.push(s);
      }
      const px = (c) => c * T + T / 2;
      g.areas.shaft = {
        id: 'shaft', name: 'Camera trace', subtitle: 'T-053', cols: COLS, rows: ROWS, tiles, outdoor: false, theme: 'crypt', dark: 0.55,
        entities: [{ kind: 'torch', x: px(8), y: 7 * T }, { kind: 'torch', x: px(12), y: 43 * T - 8 }, { kind: 'foe', foe: 'skeleton', x: px(44), y: 44 * T }],
        spawns: { top: px(6), low: px(10) },
        spawnRows: { top: 0, low: 20 },
      };
      const settle = () => { g.fade = { a: 0, dir: 0, then: null }; g.transitioning = false; };
      g.enter('shaft', 'top', false);
      settle();
      const foe = g.foes[0];
      // The state timer as well: an idle skeleton that is updated stands still, but its timer runs.
      const foeSig = () => foe.x + ',' + foe.y + ',' + foe.state + ',' + foe.t;
      // game.ts wakes foes by the camera of the step before: it updates them before the camera moves.
      const farBelow = (camY) => camY + g.r.h + 200 < foe.y;
      let foeWokeFar = false;
      let farSteps = 0;
      let headMin = 1e9;
      let feetMax = -1e9;
      const samples = [];
      let prevTracksCam = true;
      const step = (held) => {
        g.input.down.clear();
        for (const a of held) g.input.down.add(a);
        const before = g.cam.y;
        const sig0 = foeSig();
        g.update(DT);
        if (g.prev.camY !== before) prevTracksCam = false;
        if (farBelow(before)) {
          farSteps++;
          if (foeSig() !== sig0) foeWokeFar = true;
        }
        const sy = g.player.y - g.cam.y;
        headMin = Math.min(headMin, sy);
        feetMax = Math.max(feetMax, sy + g.player.h);
      };
      const top = { viewH: g.r.h, camY: g.cam.y, feet: g.player.y + g.player.h };
      let frames = 0;
      while (frames < 400 && !(g.player.grounded && g.player.y > 40 * T)) {
        step(g.player.x < 21 * T ? ['right'] : []);
        if (frames % 15 === 0) samples.push(Math.round(g.cam.y * 10) / 10);
        frames++;
      }
      const landed = { frame: frames, camY: Math.round(g.cam.y * 10) / 10 };
      for (let i = 0; i < 120; i++) step([]);
      const settled = g.cam.y;
      const y0 = g.cam.y;
      let jumpMove = 0;
      for (let i = 0; i < 60; i++) {
        g.input.down.clear();
        if (i === 0) g.input.pressed.add('jump');
        if (i < 14) g.input.down.add('jump');
        g.update(DT);
        jumpMove = Math.max(jumpMove, Math.abs(g.cam.y - y0));
      }
      g.player.x = 38 * T;
      g.player.y = 20 * T - g.player.h;
      g.player.vy = 0;
      const ledge = [];
      for (let i = 0; i < 150; i++) {
        step([]);
        if (i % 10 === 0) ledge.push(Math.round(g.cam.y * 10) / 10);
      }
      const ledgeEnd = g.cam.y;
      g.resize();
      const afterResize = g.cam.y;
      g.enter('shaft', 'low', false);
      settle();
      const low = { feet: g.player.y + g.player.h, camY: g.cam.y };
      delete g.areas.shaft;
      return { top, samples, landed, settled, jumpMove, ledge, ledgeEnd, afterResize, prevTracksCam, low, headMin: Math.round(headMin * 10) / 10, feetMax: Math.round(feetMax * 10) / 10, foeWokeFar, farSteps };
    })()`);
    assertNoErrors('camera trace');

    // The chunked tile world (T-054, D-047). On a fresh page: synthetic 40 × 40 areas in every theme, painted whole and
    // chunk by chunk, must give the same pixels across both seams; then an 80 × 96 crypt cavern (nothing ships) is run
    // through: along a corridor, down a shaft, back along the floor. Every chunk painted (in view, or ahead) and every
    // one let go is recorded, and an invalidated chunk in view must be painted again before it is drawn, unchanged.
    await cdp.send('Page.navigate', { url: baseUrl });
    await waitFor(`document.readyState === 'complete' && Boolean(document.querySelector('[data-start]'))`, 'fresh title ready for the chunk trace');
    await cdp.evaluate<void>(`try { localStorage.removeItem('yf:adventure'); localStorage.removeItem('yf:ach'); } catch {}`);
    await beginFromTitle(cdp, waitFor);
    await waitFor(`Boolean(window.__game) && Boolean(document.querySelector('[data-adv-loading]')?.hidden)`, 'fresh game mounted for the chunk trace');
    const chunkTrace = await cdp.evaluate<Record<string, unknown>>(`(async () => {
      const DT = 1 / 60;
      const T = 16;
      const g = window.__game;
      const vw = g.view;
      g.loop.stop();
      g.resizeObs.disconnect();
      const { createRng } = await import('/src/game/engine/rng.ts');
      g.rng = createRng(54);
      await g.preloadAurelheim();
      const hash = (canvas) => {
        const data = canvas.getContext('2d').getImageData(0, 0, canvas.width, canvas.height).data;
        let h1 = 0x811c9dc5 >>> 0;
        let h2 = 0x9e3779b9 >>> 0;
        for (let i = 0; i < data.length; i++) {
          const b = data[i];
          h1 = Math.imul(h1 ^ b, 0x01000193) >>> 0;
          h2 = Math.imul((h2 + b + ((h2 << 5) >>> 0) + (h2 >>> 3)) >>> 0, 0x85ebca6b) >>> 0;
        }
        return canvas.width + ',' + canvas.height + '#' + h1.toString(16).padStart(8, '0') + h2.toString(16).padStart(8, '0');
      };
      const opaque = (canvas) => {
        const data = canvas.getContext('2d').getImageData(0, 0, canvas.width, canvas.height).data;
        let n = 0;
        for (let i = 3; i < data.length; i += 4) if (data[i] > 0) n++;
        return n;
      };
      const grid = (fill) => Array.from({ length: 40 }, (_, r) => Array.from({ length: 40 }, (_, c) => fill(c, r)).join(''));
      const area = (id, theme, tiles, extra) => ({ id, name: 'Chunk trace', subtitle: 'T-054', cols: 40, rows: 40, tiles, outdoor: theme === 'kingdom' || theme === 'aurelheim', theme, entities: [], spawns: { start: 32 }, ...extra });
      const synthetic = {
        kingdom: area('kingdom', 'kingdom', grid((c, r) => (r >= 32 && c >= 20 && c !== 30) || (r >= 28 && c >= 10 && c <= 14) ? '#' : r === 31 && c >= 31 && c <= 33 ? '=' : c === 32 && r === 35 ? 'B' : '.')),
        interior: area('hall', 'interior', grid((c, r) => r >= 31 && c <= 33 ? 'F' : r === 20 && c >= 28 && c <= 35 ? '=' : r >= 32 && c >= 36 ? '#' : c === 31 && r === 25 ? 'B' : '.')),
        crypt: area('crypt', 'crypt', grid((c, r) => r < 2 || r >= 38 ? '#' : r === 31 && c >= 26 && c <= 36 && c !== 31 ? '#' : r === 37 && c === 33 ? '^' : r === 32 && (c === 31 || c === 32) ? '=' : '.'), { sky: [16, 20] }),
        aurelheim: area('aurelheim', 'aurelheim', grid((c, r) => {
          if (r === 20 && ((c >= 28 && c <= 36) || (c >= 5 && c <= 7))) return '=';
          if (r === 26 && c >= 26 && c <= 33) return '=';
          if (r === 12 && (c === 31 || c === 32)) return '=';
          if (r === 29 && c === 2) return '=';
          if (r === 10 && c === 38) return '=';
          if (r >= 24 && c >= 20 && c <= 39) return r === 24 && c === 30 ? 'R' : c >= 34 ? (r < 27 ? 'P' : r < 30 ? 'M' : 'B') : '#';
          if (r === 15 && (c === 31 || c === 32)) return '#';
          if (r >= 34 && c <= 19) return c === 3 ? 'F' : '#';
          return '.';
        })),
      };
      const seams = {};
      const home = g.area;
      try {
        for (const [key, def] of Object.entries(synthetic)) {
          g.area = def;
          for (const layer of def.theme === 'crypt' ? ['fore', 'back'] : ['fore']) {
            const canvas = vw.paintWhole(layer);
            const whole = hash(canvas);
            const joined = hash(vw.paintWhole(layer, true));
            if (joined !== whole) throw new Error('chunk trace: ' + key + ' ' + layer + ' chunks ' + joined + ' differ from the whole ' + whole);
            const drawn = opaque(canvas);
            if (!drawn) throw new Error('chunk trace: ' + key + ' ' + layer + ' painted nothing');
            seams[key + (layer === 'back' ? 'Back' : '')] = whole + ' ' + drawn + ' px';
          }
        }
      } finally {
        g.area = home;
      }

      // The cavern: a corridor floor at rows 8–9 up to column 63, a shaft at 64–68 down to the floor at row 88, a ledge
      // and a shelf on the way: three chunks across, three down.
      const COLS = 80;
      const ROWS = 96;
      const tiles = [];
      for (let r = 0; r < ROWS; r++) {
        let s = '';
        for (let c = 0; c < COLS; c++) {
          let ch = '.';
          if (c === 0 || c === COLS - 1 || r < 2 || r >= 88) ch = r >= 88 && c > 0 && c < COLS - 1 ? '#' : 'B';
          else if ((r === 8 || r === 9) && c < 64) ch = '#';
          else if (r === 40 && c >= 44 && c <= 54) ch = '=';
          else if (r === 64 && c >= 20 && c <= 34) ch = '#';
          s += ch;
        }
        tiles.push(s);
      }
      g.areas.cavern = {
        id: 'cavern', name: 'Chunk trace', subtitle: 'T-054', cols: COLS, rows: ROWS, tiles, outdoor: false, theme: 'crypt', dark: 0.55, sky: [40, 44],
        entities: [], spawns: { top: 4 * T + 8 }, spawnRows: { top: 2 },
      };
      const settle = () => { g.fade = { a: 0, dir: 0, then: null }; g.transitioning = false; };
      const paints = [];
      let kind = 'd';
      let frame = 0;
      const origPaint = vw.paintChunk.bind(vw);
      vw.paintChunk = (layer, cx, cy) => {
        paints.push(frame + ':' + kind + ':' + layer + ' ' + cx + ',' + cy);
        return origPaint(layer, cx, cy);
      };
      // T-071: a chunk ahead is painted a band at a time; it counts as painted on the frame its first band is.
      const origBand = vw.paintBand.bind(vw);
      vw.paintBand = (layer, cx, cy, canvas, row) => {
        if (kind === 'a' && row === cy * 32) paints.push(frame + ':' + kind + ':' + layer + ' ' + cx + ',' + cy);
        return origBand(layer, cx, cy, canvas, row);
      };
      const origTend = vw.tendChunks.bind(vw);
      vw.tendChunks = (x, y) => {
        kind = 'a';
        try { origTend(x, y); } finally { kind = 'd'; }
      };
      const held = () => {
        const out = [];
        vw.tileChunks.forEach((cx, cy) => out.push('f' + cx + ',' + cy));
        vw.backChunks.forEach((cx, cy) => out.push('b' + cx + ',' + cy));
        return out.sort().join(' ');
      };
      const drops = [];
      let last = '';
      let maxHeld = 0;
      let maxPerFrame = 0;
      const step = (held2) => {
        g.input.down.clear();
        for (const a of held2) g.input.down.add(a);
        g.update(DT);
        const before = paints.length;
        g.render(1);
        maxPerFrame = Math.max(maxPerFrame, paints.length - before);
        const now = held();
        const gone = last.split(' ').filter((k) => k && !now.split(' ').includes(k));
        if (gone.length) drops.push(frame + ':' + gone.join(' '));
        last = now;
        maxHeld = Math.max(maxHeld, now.split(' ').length);
        frame++;
      };
      g.enter('cavern', 'top', false);
      settle();
      const entry = { camX: g.cam.x, camY: g.cam.y, feet: g.player.y + g.player.h };
      // Along the corridor and into the shaft, down to the floor, then back west along it.
      while (frame < 1200 && !(g.player.grounded && g.player.y > 80 * T)) step(g.player.x < 66 * T ? ['right'] : []);
      const landed = { frame, x: Math.round(g.player.x), camY: Math.round(g.cam.y * 10) / 10 };
      while (frame < 2400 && g.player.x > 10 * T) step(['left']);
      const end = { frame, x: Math.round(g.player.x), camX: Math.round(g.cam.x), camY: Math.round(g.cam.y * 10) / 10 };
      // An edit in view: the chunk is painted again before it is drawn, and the frame does not change.
      const c = Math.floor((g.player.x + g.player.w / 2) / T);
      const r = Math.floor((g.player.y + g.player.h) / T);
      g.render(1);
      const before = hash(g.r.canvas);
      const n = paints.length;
      vw.invalidateTiles(c, r, c + 1, r + 1);
      frame = -1;
      g.render(1);
      const repaint = { tile: c + ',' + r, paints: paints.slice(n), same: hash(g.r.canvas) === before };
      delete vw.paintChunk;
      delete vw.tendChunks;
      delete g.areas.cavern;
      return { seams, entry, landed, end, paints, drops, maxHeld, maxPerFrame, held: last, repaint };
    })()`);
    assertNoErrors('chunk trace');

    return { ...result, spawns, trace, combatTrace, lootTrace, trapTrace, arenaTrace, areaTrace, renderTrace, obstacleTrace, interactionTrace, seedTrace, cameraTrace, chunkTrace };
  });
}

function diffTraceFrame(path: string, expected: string, actual: string, out: string[]): void {
  const parse = (s: string) => {
    const [bodyPart = '', statePart = '', rngPart = '', drawsPart = ''] = s.split('|');
    const [x = '', y = '', vx = '', vy = '', grounded = ''] = bodyPart.split(',');
    const [hp = '', camX = ''] = statePart.split(',');
    return {
      'player.x': x,
      'player.y': y,
      'player.vx': vx,
      'player.vy': vy,
      'player.grounded': grounded,
      hp,
      'cam.x': camX,
      rngCalls: rngPart,
      draws: drawsPart,
    };
  };
  const exp = parse(expected);
  const act = parse(actual);
  let reported = false;
  for (const field of Object.keys(exp) as Array<keyof typeof exp>) {
    if (exp[field] !== act[field]) {
      out.push(`${path}.${field}: expected ${JSON.stringify(exp[field])}, got ${JSON.stringify(act[field])}`);
      reported = true;
    }
  }
  if (!reported) {
    out.push(`${path}: expected ${JSON.stringify(expected)}, got ${JSON.stringify(actual)}`);
  }
}

function diffCombatTraceFrame(path: string, expected: string, actual: string, out: string[]): void {
  const parse = (s: string) => {
    const [
      bodyPart = '',
      statePart = '',
      foePart = '',
      brkPart = '',
      pickupsPart = '',
      rngPart = '',
      drawsPart = '',
    ] = s.split('|');
    const [x = '', y = '', vx = '', vy = '', grounded = ''] = bodyPart.split(',');
    const [hp = '', ward = '', inv = '', hurtT = '', shoveT = '', hurtFlash = '', dyingT = '', camX = ''] = statePart.split(',');
    return {
      'player.x': x,
      'player.y': y,
      'player.vx': vx,
      'player.vy': vy,
      'player.grounded': grounded,
      hp,
      ward,
      inv,
      hurtT,
      shoveT,
      hurtFlash,
      dyingT,
      'cam.x': camX,
      foeHps: foePart,
      breakables: brkPart,
      pickups: pickupsPart,
      rngCalls: rngPart,
      draws: drawsPart,
    };
  };
  const exp = parse(expected);
  const act = parse(actual);
  let reported = false;
  for (const field of Object.keys(exp) as Array<keyof typeof exp>) {
    if (exp[field] !== act[field]) {
      out.push(`${path}.${field}: expected ${JSON.stringify(exp[field])}, got ${JSON.stringify(act[field])}`);
      reported = true;
    }
  }
  if (!reported) {
    out.push(`${path}: expected ${JSON.stringify(expected)}, got ${JSON.stringify(actual)}`);
  }
}

function diffLootTraceFrame(path: string, expected: string, actual: string, out: string[]): void {
  const parse = (s: string) => {
    const [
      bodyPart = '',
      healthCamPart = '',
      savePart = '',
      pickupsPart = '',
      countsPart = '',
      titlePart = '',
      drawsPart = '',
      glowsPart = '',
      lightsPart = '',
    ] = s.split('|');
    const [x = '', y = '', vx = '', vy = '', grounded = ''] = bodyPart.split(',');
    const [hp = '', maxHp = '', camX = ''] = healthCamPart.split(',');
    const [souls = '', relics = '', chests = ''] = savePart.split(';');
    const [saveWrites = '', fxEmits = '', rngCalls = ''] = countsPart.split(',');
    return {
      'player.x': x,
      'player.y': y,
      'player.vx': vx,
      'player.vy': vy,
      'player.grounded': grounded,
      hp,
      maxHp,
      'cam.x': camX,
      souls,
      relics,
      chests,
      pickups: pickupsPart,
      saveWrites,
      fxEmits,
      rngCalls,
      title: titlePart,
      draws: drawsPart,
      glows: glowsPart,
      lights: lightsPart,
    };
  };
  const exp = parse(expected);
  const act = parse(actual);
  let reported = false;
  for (const field of Object.keys(exp) as Array<keyof typeof exp>) {
    if (exp[field] !== act[field]) {
      out.push(`${path}.${field}: expected ${JSON.stringify(exp[field])}, got ${JSON.stringify(act[field])}`);
      reported = true;
    }
  }
  if (!reported) {
    out.push(`${path}: expected ${JSON.stringify(expected)}, got ${JSON.stringify(actual)}`);
  }
}

function diffTrapTraceFrame(path: string, expected: string, actual: string, out: string[]): void {
  const parse = (s: string) => {
    const [
      bodyPart = '',
      combatCamPart = '',
      safePart = '',
      fadePart = '',
      prevPart = '',
      slabsPart = '',
      countsPart = '',
      drawsPart = '',
      edgesPart = '',
      pendulumPart = '',
    ] = s.split('|');
    const [x = '', y = '', vx = '', vy = '', grounded = ''] = bodyPart.split(',');
    const [hp = '', inv = '', camX = ''] = combatCamPart.split(',');
    const [safeX = '', safeY = '', returning = ''] = safePart.split(',');
    const [fadeA = '', fadeDir = ''] = fadePart.split(',');
    const [prevX = '', prevY = ''] = prevPart.split(',');
    const [rngCalls = '', fxEmits = ''] = countsPart.split(',');
    return {
      'player.x': x,
      'player.y': y,
      'player.vx': vx,
      'player.vy': vy,
      'player.grounded': grounded,
      hp,
      inv,
      'cam.x': camX,
      'safe.x': safeX,
      'safe.y': safeY,
      returning,
      'fade.a': fadeA,
      'fade.dir': fadeDir,
      'prev.x': prevX,
      'prev.y': prevY,
      slabs: slabsPart,
      rngCalls,
      fxEmits,
      draws: drawsPart,
      edges: edgesPart,
      pendulum: pendulumPart,
    };
  };
  const exp = parse(expected);
  const act = parse(actual);
  let reported = false;
  for (const field of Object.keys(exp) as Array<keyof typeof exp>) {
    if (exp[field] !== act[field]) {
      out.push(`${path}.${field}: expected ${JSON.stringify(exp[field])}, got ${JSON.stringify(act[field])}`);
      reported = true;
    }
  }
  if (!reported) {
    out.push(`${path}: expected ${JSON.stringify(expected)}, got ${JSON.stringify(actual)}`);
  }
}

function diffArenaTraceFrame(path: string, expected: string, actual: string, out: string[]): void {
  const parse = (s: string) => {
    const [
      bodyPart = '',
      combatCamPart = '',
      arenaPart = '',
      gatesPart = '',
      bossPart = '',
      shocksPart = '',
      hudBossPart = '',
      titlePart = '',
      metaPart = '',
      countsPart = '',
      drawsPart = '',
      clipsPart = '',
      lightsPart = '',
    ] = s.split('|');
    const [x = '', y = '', vx = '', vy = '', grounded = ''] = bodyPart.split(',');
    const [hp = '', inv = '', camX = ''] = combatCamPart.split(',');
    const [bossHidden = '', bossName = '', bossFill = '', bossAldric = '', bossCrimson = ''] = hudBossPart.split(',');
    const [timeScale = '', saveWrites = '', guardianFlag = '', guardianAch = '', hasPortal = '', portalAppearT = ''] =
      metaPart.split(',');
    const [rngCalls = '', fxEmits = ''] = countsPart.split(',');
    return {
      'player.x': x,
      'player.y': y,
      'player.vx': vx,
      'player.vy': vy,
      'player.grounded': grounded,
      hp,
      inv,
      'cam.x': camX,
      arena: arenaPart,
      gates: gatesPart,
      boss: bossPart,
      shocks: shocksPart,
      'hud.boss.hidden': bossHidden,
      'hud.bossName': bossName,
      'hud.bossFill': bossFill,
      'hud.isAldric': bossAldric,
      'hud.isCrimson': bossCrimson,
      title: titlePart,
      timeScale,
      saveWrites,
      'flags.guardian': guardianFlag,
      'ach.guardian': guardianAch,
      hasPortal,
      portalAppearT,
      rngCalls,
      fxEmits,
      draws: drawsPart,
      clips: clipsPart,
      lights: lightsPart,
    };
  };
  const exp = parse(expected);
  const act = parse(actual);
  let reported = false;
  for (const field of Object.keys(exp) as Array<keyof typeof exp>) {
    if (exp[field] !== act[field]) {
      out.push(`${path}.${field}: expected ${JSON.stringify(exp[field])}, got ${JSON.stringify(act[field])}`);
      reported = true;
    }
  }
  if (!reported) {
    out.push(`${path}: expected ${JSON.stringify(expected)}, got ${JSON.stringify(actual)}`);
  }
}

function diffAreaBuild(path: string, expected: string, actual: string, out: string[]): void {
  const parse = (s: string) => {
    const [
      areaPart = '',
      cellsPart = '',
      dynPart = '',
      rimsPart = '',
      crumblesPart = '',
      spikesPart = '',
      gatesPart = '',
      wallStatePart = '',
      entsPart = '',
      foesPart = '',
      countsPart = '',
      groundBelowPart = '',
      solidAtPart = '',
      groundAtPart = '',
      portalPart = '',
    ] = s.split('|');
    const [areaId = '', cols = '', rows = ''] = areaPart.split(',');
    const [hits = '', broken = '', shake = '', illusoryFound = ''] = wallStatePart.split(',');
    const [rngCalls = '', fxEmits = ''] = countsPart.split(',');
    const [hasPortal = '', portalAppearT = ''] = portalPart.split(',');
    return {
      areaId,
      cols,
      rows,
      cells: cellsPart,
      dyn: dynPart,
      rims: rimsPart,
      crumbles: crumblesPart,
      spikes: spikesPart,
      gates: gatesPart,
      'cracked.hits': hits,
      'cracked.broken': broken,
      'cracked.shake': shake,
      illusoryFound,
      ents: entsPart,
      foes: foesPart,
      rngCalls,
      fxEmits,
      groundBelow: groundBelowPart,
      solidAt: solidAtPart,
      groundAt: groundAtPart,
      hasPortal,
      portalAppearT,
    };
  };
  const exp = parse(expected);
  const act = parse(actual);
  let reported = false;
  for (const field of Object.keys(exp) as Array<keyof typeof exp>) {
    if (exp[field] !== act[field]) {
      out.push(`${path}.${field}: expected ${JSON.stringify(exp[field])}, got ${JSON.stringify(act[field])}`);
      reported = true;
    }
  }
  if (!reported) {
    out.push(`${path}: expected ${JSON.stringify(expected)}, got ${JSON.stringify(actual)}`);
  }
}

function diffAreaTraceFrame(path: string, expected: string, actual: string, out: string[]): void {
  const parse = (s: string) => {
    const [
      bodyPart = '',
      camPart = '',
      crackedPart = '',
      dynPart = '',
      illusoryPart = '',
      metaPart = '',
      rngEmitPart = '',
      drawsPart = '',
      lightsPart = '',
      edgesPart = '',
    ] = s.split('|');
    const [x = '', y = '', vx = '', vy = '', grounded = ''] = bodyPart.split(',');
    const [hits = '', broken = '', shake = '', wallCells = ''] = crackedPart.split(',');
    const [saveWrites = '', ossuaryFlag = '', ossuaryAch = '', illusoryAch = ''] = metaPart.split(',');
    const [rngCalls = '', emits = ''] = rngEmitPart.split(',');
    return {
      'player.x': x,
      'player.y': y,
      'player.vx': vx,
      'player.vy': vy,
      'player.grounded': grounded,
      'cam.x': camPart,
      'cracked.hits': hits,
      'cracked.broken': broken,
      'cracked.shake': shake,
      wallCells,
      dyn: dynPart,
      illusoryFound: illusoryPart,
      saveWrites,
      'flags.ossuary': ossuaryFlag,
      'ach.ossuary': ossuaryAch,
      'ach.illusory': illusoryAch,
      rngCalls,
      emits,
      draws: drawsPart,
      lights: lightsPart,
      edges: edgesPart,
    };
  };
  const exp = parse(expected);
  const act = parse(actual);
  let reported = false;
  for (const field of Object.keys(exp) as Array<keyof typeof exp>) {
    if (exp[field] !== act[field]) {
      out.push(`${path}.${field}: expected ${JSON.stringify(exp[field])}, got ${JSON.stringify(act[field])}`);
      reported = true;
    }
  }
  if (!reported) {
    out.push(`${path}: expected ${JSON.stringify(expected)}, got ${JSON.stringify(actual)}`);
  }
}

function diffRenderBuild(path: string, expected: string, actual: string, out: string[]): void {
  const parse = (s: string) => {
    const [areaPart = '', tiles = '', backWall = ''] = s.split('|');
    const [areaId = '', cols = '', rows = ''] = areaPart.split(',');
    return { areaId, cols, rows, tiles, backWall };
  };
  const exp = parse(expected);
  const act = parse(actual);
  let reported = false;
  for (const field of Object.keys(exp) as Array<keyof typeof exp>) {
    if (exp[field] !== act[field]) {
      out.push(`${path}.${field}: expected ${JSON.stringify(exp[field])}, got ${JSON.stringify(act[field])}`);
      reported = true;
    }
  }
  if (!reported) {
    out.push(`${path}: expected ${JSON.stringify(expected)}, got ${JSON.stringify(actual)}`);
  }
}

function diffRenderTraceFrame(path: string, expected: string, actual: string, out: string[]): void {
  const parse = (s: string) => {
    const [ops = '', lighting = '', rngCalls = '', canvasSize = ''] = s.split('|');
    return { ops, lighting, rngCalls, canvasSize };
  };
  const exp = parse(expected);
  const act = parse(actual);
  let reported = false;
  for (const field of Object.keys(exp) as Array<keyof typeof exp>) {
    if (exp[field] !== act[field]) {
      out.push(`${path}.${field}: expected ${JSON.stringify(exp[field])}, got ${JSON.stringify(act[field])}`);
      reported = true;
    }
  }
  if (!reported) {
    out.push(`${path}: expected ${JSON.stringify(expected)}, got ${JSON.stringify(actual)}`);
  }
}

function diffValues(expected: unknown, actual: unknown, path = '', out: string[] = []): string[] {
  if (Object.is(expected, actual)) return out;
  if (typeof expected === 'string' && typeof actual === 'string') {
    if (path.startsWith('browser.trace.')) {
      diffTraceFrame(path, expected, actual, out);
      return out;
    }
    if (path.startsWith('browser.combatTrace.')) {
      diffCombatTraceFrame(path, expected, actual, out);
      return out;
    }
    if (path.startsWith('browser.lootTrace.')) {
      diffLootTraceFrame(path, expected, actual, out);
      return out;
    }
    if (path.startsWith('browser.trapTrace.')) {
      diffTrapTraceFrame(path, expected, actual, out);
      return out;
    }
    if (path.startsWith('browser.arenaTrace.')) {
      diffArenaTraceFrame(path, expected, actual, out);
      return out;
    }
    if (path.startsWith('browser.areaTrace.builds.')) {
      diffAreaBuild(path, expected, actual, out);
      return out;
    }
    if (path.startsWith('browser.areaTrace.')) {
      diffAreaTraceFrame(path, expected, actual, out);
      return out;
    }
    if (path.startsWith('browser.renderTrace.builds.')) {
      diffRenderBuild(path, expected, actual, out);
      return out;
    }
    if (path.startsWith('browser.renderTrace.') && !path.startsWith('browser.renderTrace.pixels.')) {
      diffRenderTraceFrame(path, expected, actual, out);
      return out;
    }
  }
  if (Array.isArray(expected) && Array.isArray(actual)) {
    if (expected.length !== actual.length) {
      out.push(`${path}: expected array length ${expected.length}, got ${actual.length}`);
    }
    const len = Math.min(expected.length, actual.length);
    for (let i = 0; i < len; i++) {
      diffValues(expected[i], actual[i], `${path}[${i}]`, out);
    }
    return out;
  }
  if (
    typeof expected === 'object' &&
    expected !== null &&
    typeof actual === 'object' &&
    actual !== null &&
    !Array.isArray(expected) &&
    !Array.isArray(actual)
  ) {
    const expObj = expected as Record<string, unknown>;
    const actObj = actual as Record<string, unknown>;
    const keys = new Set([...Object.keys(expObj), ...Object.keys(actObj)]);
    for (const key of keys) {
      const next = path ? `${path}.${key}` : key;
      if (!(key in expObj)) out.push(`${next}: unexpected key (actual=${JSON.stringify(actObj[key])})`);
      else if (!(key in actObj)) out.push(`${next}: missing key (expected=${JSON.stringify(expObj[key])})`);
      else diffValues(expObj[key], actObj[key], next, out);
    }
    return out;
  }
  out.push(`${path || '<root>'}: expected ${JSON.stringify(expected)}, got ${JSON.stringify(actual)}`);
  return out;
}

async function main(): Promise<void> {
  const update = process.argv.includes('--update');
  const startedAt = Date.now();
  const nodeData = measureNode();
  const browserData = await measureBrowser();
  const measured = { node: nodeData, browser: browserData };

  if (update) {
    writeFileSync(BASELINE_PATH, `${JSON.stringify(measured, null, 2)}\n`, 'utf8');
    console.log(`measure: baseline written to tests/balance-baseline.json in ${((Date.now() - startedAt) / 1000).toFixed(2)} s`);
    return;
  }

  const baseline = JSON.parse(readFileSync(BASELINE_PATH, 'utf8')) as unknown;
  const diffs = diffValues(baseline, measured);
  if (diffs.length > 0) {
    console.error(`measure: FAILED — ${diffs.length} difference(s) from tests/balance-baseline.json:`);
    for (const d of diffs) console.error(`  - ${d}`);
    process.exitCode = 1;
    return;
  }

  console.log(`measure: exact match against tests/balance-baseline.json in ${((Date.now() - startedAt) / 1000).toFixed(2)} s`);
}

main().catch((err) => {
  console.error(`measure: FAILED — ${err instanceof Error ? err.message : String(err)}`);
  process.exitCode = 1;
});
