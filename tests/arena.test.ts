/**
 * Node unit tests for BossArena (T-026, D-030).
 * Drives BossArena directly with a stub ArenaHost, real Guardian, real
 * PlayerController, real PlayerCombat, real Feel, real Save and shared Body
 * on a test-owned TileMap + cell grid, asserting exact equality with GUARDIAN
 * and tests/balance-baseline.json.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { Cell, type Body, type TileMap } from '../src/game/engine/physics.ts';
import { Feel } from '../src/game/engine/feel.ts';
import { PLAYER_BODY } from '../src/game/data/player.ts';
import { GUARDIAN } from '../src/game/data/feilheim.ts';
import { Guardian } from '../src/game/combat/foes.ts';
import { createRng } from '../src/game/engine/rng.ts';
import { emptySave, type Save } from '../src/game/systems/save.ts';
import { PlayerController, type PlayerHost } from '../src/game/systems/player.ts';
import { PlayerCombat, type CombatHost } from '../src/game/systems/combat.ts';
import { BossArena, type ArenaDef, type ArenaHost } from '../src/game/systems/arena.ts';
import type { Sfx } from '../src/scripts/sound.ts';
import type { World } from '../src/game/combat/types.ts';

const T = 16;
const DT = 1 / 60;
const COLS = 30;
const ROWS = 15;
const FLOOR_ROW = 12;
const FLOOR_Y = FLOOR_ROW * T;
const DEFAULT_ARENA: ArenaDef = { trigger: 6 * T + 8, gates: [4, 24], rows: [8, 11] };

interface BaselineShape {
  node: {
    guardian: {
      maxHp: number;
    };
  };
  browser: {
    health: {
      baseMaxHp: number;
      hpLossOnHit: number;
      hurtInvInitial: number;
      hurtStunInitial: number;
      knockbackVx: number;
      knockbackVy: number;
      hurtHitstop: number;
    };
  };
}

const BASELINE = JSON.parse(
  readFileSync(new URL('./balance-baseline.json', import.meta.url), 'utf8'),
) as BaselineShape;

interface ArenaRig {
  body: Body;
  cells: Uint8Array;
  map: TileMap;
  pc: PlayerController;
  feel: Feel;
  combat: PlayerCombat;
  save: Save;
  bossArena: BossArena;
  sfxLog: Sfx[];
  shakes: number[];
  stoneBursts: Array<{ x: number; y: number; n: number; speed: number; kind: 1; life: number }>;
  particles: Array<{ x: number; y: number; vx: number; vy: number; life: number; color: string; size: number; kind: 0 }>;
  titles: Array<{ title: string; subtitle: string }>;
  bossBars: Array<{ name: string; frac: number }>;
  hideBossCalls: number;
  saveWrites: number;
  unlockGuardianCalls: number;
  relicCalls: Array<{ x: number; y: number }>;
  laterCalls: Array<{ fn: () => void; ms: number }>;
  portalCalls: boolean[];
  events: string[];
  setActive(active: boolean): void;
  setCurrentArena(arena: ArenaDef | undefined): void;
  colCells(col: number, rows?: readonly [number, number]): number[];
}

function makeRig(opts?: {
  areaId?: string;
  arena?: ArenaDef | undefined;
  guardianDefeated?: boolean;
  x?: number;
  y?: number;
  hp?: number;
}): ArenaRig {
  const cells = new Uint8Array(COLS * ROWS);
  for (let r = 0; r < ROWS; r++) {
    for (let c = 0; c < COLS; c++) {
      cells[r * COLS + c] = c === 0 || c === COLS - 1 || r >= FLOOR_ROW ? Cell.Solid : Cell.Air;
    }
  }
  const map: TileMap = {
    cols: COLS,
    rows: ROWS,
    size: T,
    cell: (c, r) => cells[r * COLS + c] as Cell,
  };
  const solidAt = (x: number, y: number): boolean => {
    const c = Math.floor(x / T);
    const r = Math.floor(y / T);
    if (c < 0 || r < 0 || c >= COLS || r >= ROWS) return true;
    return cells[r * COLS + c] === Cell.Solid;
  };

  const body: Body = {
    x: opts?.x ?? 2 * T,
    y: opts?.y ?? FLOOR_Y - PLAYER_BODY.height,
    w: PLAYER_BODY.width,
    h: PLAYER_BODY.height,
    vx: 0,
    vy: 0,
    grounded: true,
  };

  let active = true;
  let currentArena: ArenaDef | undefined = opts && 'arena' in opts ? opts.arena : DEFAULT_ARENA;
  const sfxLog: Sfx[] = [];
  const shakes: number[] = [];
  const stoneBursts: ArenaRig['stoneBursts'] = [];
  const particles: ArenaRig['particles'] = [];
  const titles: ArenaRig['titles'] = [];
  const bossBars: ArenaRig['bossBars'] = [];
  const relicCalls: ArenaRig['relicCalls'] = [];
  const laterCalls: ArenaRig['laterCalls'] = [];
  const portalCalls: boolean[] = [];
  const events: string[] = [];

  const rig = {
    hideBossCalls: 0,
    saveWrites: 0,
    unlockGuardianCalls: 0,
  };

  const feel = new Feel(false);
  const origShake = feel.shake.bind(feel);
  feel.shake = (amount: number) => {
    shakes.push(amount);
    origShake(amount);
  };
  const save = emptySave('2026-12-08T00:00:00.000Z');
  save.progress.flags.guardian = Boolean(opts?.guardianDefeated);

  const pcHost: PlayerHost = {
    sfx: (name) => sfxLog.push(name),
    landingDust: () => {},
    dashBurst: () => {},
    onTriedStrike: () => {},
    onTriedDash: () => {},
    hasRelic: () => false,
    hasWindBlessing: () => false,
  };
  const pc = new PlayerController(body, pcHost);

  const combatHost: CombatHost = {
    sfx: (name) => sfxLog.push(name),
    burst: () => {},
    flinchHud: () => {},
    hideBossBar: () => {
      rig.hideBossCalls++;
    },
    showDeathTitle: () => {},
    playerActive: () => active,
    get returning() {
      return false;
    },
    hasRelic: () => false,
    tryAldricDefeat: () => false,
    strikeBreakables: () => {},
  };
  const combat = new PlayerCombat(body, pc, feel, combatHost);
  combat.hp = opts?.hp ?? BASELINE.browser.health.baseMaxHp;

  let arenaRef!: BossArena;
  const arenaHost: ArenaHost = {
    sfx: (name) => {
      sfxLog.push(name);
      if (name === 'gate') {
        const g0 = arenaRef.gates.get(DEFAULT_ARENA.gates[0])?.closed;
        const g1 = arenaRef.gates.get(DEFAULT_ARENA.gates[1])?.closed;
        events.push(`sfx:gate(${g0},${g1})`);
      } else {
        events.push(`sfx:${name}`);
      }
    },
    stoneBurst: (x, y, n, speed, kind, life) => {
      stoneBursts.push({ x, y, n, speed, kind, life });
      events.push(`stoneBurst:${x},${y}`);
    },
    emitParticle: (x, y, vx, vy, life, color, size, kind) => {
      particles.push({ x, y, vx, vy, life, color, size, kind });
    },
    showTitle: (title, subtitle) => {
      titles.push({ title, subtitle });
      events.push(`showTitle:${title}|${subtitle}|scale=${feel.timeScale}`);
    },
    showBoss: (name, frac) => {
      bossBars.push({ name, frac });
    },
    hideBoss: () => {
      rig.hideBossCalls++;
      events.push('hideBoss');
    },
    writeSave: () => {
      rig.saveWrites++;
      events.push(`writeSave:arena=${arenaRef.arena},flag=${save.progress.flags.guardian}`);
    },
    unlockGuardian: () => {
      rig.unlockGuardianCalls++;
      events.push('unlockGuardian');
    },
    relicFrom: (x, y) => {
      relicCalls.push({ x, y });
      events.push(`relicFrom:${x},${y}`);
    },
    later: (fn, ms) => {
      laterCalls.push({ fn, ms });
      events.push(`later:${ms}`);
    },
    spawnCryptPortal: (animate) => {
      portalCalls.push(animate);
      events.push(`spawnCryptPortal:${animate}`);
    },
    solidAt,
    playerActive: () => active,
    currentArena: () => currentArena,
    currentMap: () => map,
    currentCells: () => cells,
  };

  const bossArena = new BossArena(body, pc, combat, feel, save, T, arenaHost);
  arenaRef = bossArena;
  bossArena.clearGates();
  bossArena.setupArea(opts?.areaId ?? 'crypt', currentArena);
  if (currentArena) {
    for (const [col, g] of bossArena.gates) {
      if (g.closed) {
        for (let r = currentArena.rows[0]; r <= currentArena.rows[1]; r++) {
          cells[r * COLS + col] = Cell.Solid;
        }
      }
    }
  }

  return {
    body,
    cells,
    map,
    pc,
    feel,
    combat,
    save,
    bossArena,
    sfxLog,
    shakes,
    stoneBursts,
    particles,
    titles,
    bossBars,
    get hideBossCalls() {
      return rig.hideBossCalls;
    },
    get saveWrites() {
      return rig.saveWrites;
    },
    get unlockGuardianCalls() {
      return rig.unlockGuardianCalls;
    },
    relicCalls,
    laterCalls,
    portalCalls,
    events,
    setActive: (v: boolean) => {
      active = v;
    },
    setCurrentArena: (a: ArenaDef | undefined) => {
      currentArena = a;
    },
    colCells: (col: number, rows = currentArena?.rows ?? DEFAULT_ARENA.rows) => {
      const out: number[] = [];
      for (let r = rows[0]; r <= rows[1]; r++) out.push(cells[r * COLS + col]);
      return out;
    },
  };
}

function withStubbedRandom<T>(values: number[], fn: () => T): { result: T; calls: number } {
  const orig = Math.random;
  let i = 0;
  Math.random = () => {
    const v = values[Math.min(i, values.length - 1)];
    i++;
    return v;
  };
  try {
    const result = fn();
    return { result, calls: i };
  } finally {
    Math.random = orig;
  }
}

test('setGate() ignores unknown gates and same state, turns Solid immediately on close, waits on open, and triggers sfx and shake both ways', () => {
  const rig = makeRig({ areaId: 'crypt', guardianDefeated: false });
  const [entrance, exit] = DEFAULT_ARENA.gates;

  // Unknown column -> no-op
  rig.bossArena.setGate(99, true);
  assert.equal(rig.sfxLog.length, 0);
  assert.equal(rig.shakes.length, 0);

  // Same state (entrance already open, exit already closed) -> no-op
  rig.bossArena.setGate(entrance, false);
  rig.bossArena.setGate(exit, true);
  assert.equal(rig.sfxLog.length, 0);
  assert.equal(rig.shakes.length, 0);
  assert.deepEqual(rig.colCells(entrance), [Cell.Air, Cell.Air, Cell.Air, Cell.Air]);
  assert.deepEqual(rig.colCells(exit), [Cell.Solid, Cell.Solid, Cell.Solid, Cell.Solid]);

  // Close entrance: turns Solid immediately, plays gate sfx, triggers exact 0.2 shake
  rig.bossArena.setGate(entrance, true);
  assert.equal(rig.bossArena.gates.get(entrance)?.closed, true);
  assert.deepEqual(rig.colCells(entrance), [Cell.Solid, Cell.Solid, Cell.Solid, Cell.Solid]);
  assert.deepEqual(rig.sfxLog, ['gate']);
  assert.deepEqual(rig.shakes, [0.2]);

  // Open exit (currently closed, k = 1): cells stay Solid until updateGates drops k < 0.5; still plays gate sfx and 0.2 shake
  rig.bossArena.setGate(exit, false);
  assert.equal(rig.bossArena.gates.get(exit)?.closed, false);
  assert.deepEqual(rig.colCells(exit), [Cell.Solid, Cell.Solid, Cell.Solid, Cell.Solid]);
  assert.deepEqual(rig.sfxLog, ['gate', 'gate']);
  assert.deepEqual(rig.shakes, [0.2, 0.2]);
});

test('updateGates() moves k at 3/s closing and 1.6/s opening (clamped), opens cells on exact k < 0.5 frame and fires landing burst once', () => {
  const rig = makeRig({ areaId: 'crypt', guardianDefeated: false });
  const [entrance, exit] = DEFAULT_ARENA.gates;

  // Close entrance (starts k = 0) and step 19 frames at 1/60 s -> k = 19 * 0.05 = 0.95 < 1 (no burst yet)
  rig.bossArena.setGate(entrance, true);
  for (let i = 0; i < 19; i++) {
    rig.bossArena.updateGates(DT, DEFAULT_ARENA, rig.map, rig.cells);
  }
  const gEnt = rig.bossArena.gates.get(entrance)!;
  assert.ok(Math.abs(gEnt.k - 0.95) < 1e-12);
  assert.equal(rig.stoneBursts.length, 0);

  // Frame 20: k reaches 1 -> clamped at 1, exact single landing burst fires
  rig.bossArena.updateGates(DT, DEFAULT_ARENA, rig.map, rig.cells);
  assert.equal(gEnt.k, 1);
  assert.deepEqual(rig.stoneBursts, [
    {
      x: entrance * T + 8,
      y: (DEFAULT_ARENA.rows[1] + 1) * T - 2,
      n: 6,
      speed: 50,
      kind: 1,
      life: 0.5,
    },
  ]);

  // Further closing frames stay clamped at 1 with NO second landing burst
  rig.bossArena.updateGates(DT, DEFAULT_ARENA, rig.map, rig.cells);
  assert.equal(gEnt.k, 1);
  assert.equal(rig.stoneBursts.length, 1);

  // Open exit from k = 1: step dt = 0.3125 s so k drops from 1 to exact 0.5 (1 - 0.3125 * 1.6 = 0.5) -> STILL Solid!
  rig.bossArena.setGate(exit, false);
  const gExit = rig.bossArena.gates.get(exit)!;
  rig.bossArena.updateGates(0.3125, DEFAULT_ARENA, rig.map, rig.cells);
  assert.equal(gExit.k, 0.5);
  assert.deepEqual(rig.colCells(exit), [Cell.Solid, Cell.Solid, Cell.Solid, Cell.Solid], 'at exact k = 0.5 gate is still Solid');

  // Next tiny step drops k below 0.5 -> column becomes Air immediately on this exact frame!
  rig.bossArena.updateGates(DT, DEFAULT_ARENA, rig.map, rig.cells);
  assert.ok(gExit.k < 0.5);
  assert.deepEqual(rig.colCells(exit), [Cell.Air, Cell.Air, Cell.Air, Cell.Air]);

  // Advance past 0: k clamps cleanly at 0
  rig.bossArena.updateGates(1.0, DEFAULT_ARENA, rig.map, rig.cells);
  assert.equal(gExit.k, 0);
});

test('setupArea() configures phase and both gates for crypt unbeaten, crypt beaten, and non-crypt arenas', () => {
  // 1) Crypt, Guardian unbeaten -> idle, entrance open (k=0), exit closed (k=1)
  const unbeaten = makeRig({ areaId: 'crypt', guardianDefeated: false });
  assert.equal(unbeaten.bossArena.arena, 'idle');
  assert.deepEqual(unbeaten.bossArena.gates.get(DEFAULT_ARENA.gates[0]), { closed: false, k: 0 });
  assert.deepEqual(unbeaten.bossArena.gates.get(DEFAULT_ARENA.gates[1]), { closed: true, k: 1 });

  // 2) Crypt, Guardian beaten -> won, both gates open (k=0)
  const beaten = makeRig({ areaId: 'crypt', guardianDefeated: true });
  assert.equal(beaten.bossArena.arena, 'won');
  assert.deepEqual(beaten.bossArena.gates.get(DEFAULT_ARENA.gates[0]), { closed: false, k: 0 });
  assert.deepEqual(beaten.bossArena.gates.get(DEFAULT_ARENA.gates[1]), { closed: false, k: 0 });

  // 3) Arena outside the crypt (Aurelheim), unbeaten -> idle, BOTH gates open (k=0)
  const auUnbeaten = makeRig({ areaId: 'aurelheim', guardianDefeated: false });
  assert.equal(auUnbeaten.bossArena.arena, 'idle');
  assert.deepEqual(auUnbeaten.bossArena.gates.get(DEFAULT_ARENA.gates[0]), { closed: false, k: 0 });
  assert.deepEqual(auUnbeaten.bossArena.gates.get(DEFAULT_ARENA.gates[1]), { closed: false, k: 0 });

  // 4) Arena outside the crypt (Aurelheim), Guardian beaten -> still idle (not won), both gates open
  const auBeaten = makeRig({ areaId: 'aurelheim', guardianDefeated: true });
  assert.equal(auBeaten.bossArena.arena, 'idle');
  assert.deepEqual(auBeaten.bossArena.gates.get(DEFAULT_ARENA.gates[0]), { closed: false, k: 0 });
  assert.deepEqual(auBeaten.bossArena.gates.get(DEFAULT_ARENA.gates[1]), { closed: false, k: 0 });
});

test('updateGuardian() locks in strictly on left-edge p.x > trigger while idle/alive/active, closes entrance only, wakes boss and refreshes bar', () => {
  const rig = makeRig({ areaId: 'crypt', guardianDefeated: false });
  const boss = new Guardian(20 * T, FLOOR_Y, createRng(1015), false);
  assert.equal(boss.maxHp, GUARDIAN.hp);
  assert.equal(boss.maxHp, BASELINE.node.guardian.maxHp);

  // Without boss attached: nothing happens even past trigger
  rig.body.x = DEFAULT_ARENA.trigger + 10;
  rig.bossArena.updateGuardian(DEFAULT_ARENA);
  assert.equal(rig.bossArena.arena, 'idle');

  rig.bossArena.attachGuardian(boss);

  // Past trigger while !playerActive(): refused
  rig.setActive(false);
  rig.bossArena.updateGuardian(DEFAULT_ARENA);
  assert.equal(rig.bossArena.arena, 'idle');
  assert.equal(boss.state, 'dormant');

  // Active, standing at exact p.x === trigger (centre p.x + 5 > trigger): refused (strict left-edge >)
  rig.setActive(true);
  rig.body.x = DEFAULT_ARENA.trigger;
  rig.bossArena.updateGuardian(DEFAULT_ARENA);
  assert.equal(rig.bossArena.arena, 'idle');
  assert.equal(boss.state, 'dormant');

  // Past trigger with dead boss: refused
  boss.dead = true;
  rig.body.x = DEFAULT_ARENA.trigger + 1;
  rig.bossArena.updateGuardian(DEFAULT_ARENA);
  assert.equal(rig.bossArena.arena, 'idle');
  boss.dead = false;

  // Active, alive, p.x = trigger + 0.01 -> locks in!
  rig.body.x = DEFAULT_ARENA.trigger + 0.01;
  rig.bossArena.updateGuardian(DEFAULT_ARENA);
  assert.equal(rig.bossArena.arena, 'fight');
  assert.equal(rig.bossArena.gates.get(DEFAULT_ARENA.gates[0])?.closed, true);
  assert.deepEqual(rig.colCells(DEFAULT_ARENA.gates[0]), [Cell.Solid, Cell.Solid, Cell.Solid, Cell.Solid]);
  // Exit was already closed so setGate was only called once (for entrance)
  assert.deepEqual(rig.sfxLog, ['gate']);
  assert.equal(boss.state, 'rise');
  assert.deepEqual(rig.titles, [{ title: 'The Forgotten Guardian', subtitle: 'Last of the Ember Order' }]);
  assert.deepEqual(rig.bossBars, [{ name: 'The Forgotten Guardian', frac: 1 }]);

  // Subsequent frames refresh boss bar with live hp / maxHp
  boss.hp = 12;
  rig.bossArena.updateGuardian(DEFAULT_ARENA);
  assert.deepEqual(rig.bossBars[1], { name: 'The Forgotten Guardian', frac: 12 / GUARDIAN.hp });

  // While player is dying: boss bar stops refreshing
  rig.combat.dying = { t: 0 };
  rig.bossArena.updateGuardian(DEFAULT_ARENA);
  assert.equal(rig.bossBars.length, 2, 'boss bar not refreshed while player is dying');
});

test('blockByBoss() pushes out on each side, zeroes vx only when moving in, respects 6 px top allowance, and skips dash/charge/dormant/dead/inactive/wall', () => {
  const rig = makeRig({ areaId: 'crypt', guardianDefeated: false });
  const boss = new Guardian(16 * T, FLOOR_Y, createRng(1015), false);
  rig.bossArena.attachGuardian(boss);

  // Dormant (!awake) -> no block
  rig.body.x = boss.x - 6;
  rig.body.vx = 90;
  rig.bossArena.blockByBoss();
  assert.equal(rig.body.x, boss.x - 6);
  assert.equal(rig.body.vx, 90);

  // Rising (awake, but hurtbox() is null) -> no block
  boss.wake();
  assert.equal(boss.hurtbox(), null);
  rig.bossArena.blockByBoss();
  assert.equal(rig.body.x, boss.x - 6);

  // Idle (awake with hurtbox)
  boss.state = 'idle';
  const hb = boss.hurtbox()!;
  assert.ok(hb);

  // 1) Left side, moving into boss (vx > 0): pushed to hb.x - p.w, vx zeroed
  rig.body.x = boss.x - 8; // centre = boss.x - 3 < boss.x -> toLeft
  rig.body.y = FLOOR_Y - rig.body.h;
  rig.body.vx = 100;
  rig.bossArena.blockByBoss();
  assert.equal(rig.body.x, hb.x - rig.body.w);
  assert.equal(rig.body.vx, 0);

  // 1b) Side choice uses player centre (p.x + p.w / 2), not left edge p.x:
  // boss.x strictly between p.x and centre -> pushed RIGHT
  rig.body.x = boss.x - 3; // left = boss.x - 3 < boss.x, centre = boss.x + 2 >= boss.x
  rig.body.vx = 0;
  rig.bossArena.blockByBoss();
  assert.equal(rig.body.x, hb.x + hb.w, 'boss.x between left edge and centre pushes right');
  // boss.x strictly between centre and right edge -> pushed LEFT
  rig.body.x = boss.x - 7; // centre = boss.x - 2 < boss.x, right = boss.x + 3 > boss.x
  rig.bossArena.blockByBoss();
  assert.equal(rig.body.x, hb.x - rig.body.w, 'boss.x between centre and right edge pushes left');

  // 2) Left side, moving away from boss (vx < 0): pushed out, vx preserved
  rig.body.x = boss.x - 8;
  rig.body.vx = -80;
  rig.bossArena.blockByBoss();
  assert.equal(rig.body.x, hb.x - rig.body.w);
  assert.equal(rig.body.vx, -80);

  // 3) Right side, moving into boss (vx < 0): pushed to hb.x + hb.w, vx zeroed
  rig.body.x = boss.x + 2; // centre = boss.x + 7 >= boss.x -> toRight
  rig.body.vx = -100;
  rig.bossArena.blockByBoss();
  assert.equal(rig.body.x, hb.x + hb.w);
  assert.equal(rig.body.vx, 0);

  // 4) Right side, moving away from boss (vx > 0): pushed out, vx preserved
  rig.body.x = boss.x + 2;
  rig.body.vx = 80;
  rig.bossArena.blockByBoss();
  assert.equal(rig.body.x, hb.x + hb.w);
  assert.equal(rig.body.vx, 80);

  // 5) 6 px top allowance: feet at hb.y + 6 misses; feet at hb.y + 6.1 blocks
  rig.body.x = boss.x - 8;
  rig.body.y = hb.y + 6 - rig.body.h;
  rig.body.vx = 50;
  rig.bossArena.blockByBoss();
  assert.equal(rig.body.x, boss.x - 8, 'feet at exact hb.y + 6 clear the top allowance');
  rig.body.y = hb.y + 6.1 - rig.body.h;
  rig.bossArena.blockByBoss();
  assert.equal(rig.body.x, hb.x - rig.body.w, 'feet 0.1 px past hb.y + 6 are blocked');
  rig.body.y = FLOOR_Y - rig.body.h;

  // 6) Skipped while dashing, charging, dead, or !playerActive()
  rig.body.x = boss.x - 8;
  rig.pc.dash = { t: 0, dir: 1 };
  rig.bossArena.blockByBoss();
  assert.equal(rig.body.x, boss.x - 8, 'skipped while dashing');
  rig.pc.dash = null;

  boss.state = 'charge';
  rig.bossArena.blockByBoss();
  assert.equal(rig.body.x, boss.x - 8, 'skipped while charging');
  boss.state = 'idle';

  boss.dead = true;
  rig.bossArena.blockByBoss();
  assert.equal(rig.body.x, boss.x - 8, 'skipped while boss dead');
  boss.dead = false;

  rig.setActive(false);
  rig.bossArena.blockByBoss();
  assert.equal(rig.body.x, boss.x - 8, 'skipped while !playerActive()');
  rig.setActive(true);

  // 7) Skipped when push destination probe is solid (wall right beside hb.x - p.w)
  const wallCol = Math.floor((hb.x - rig.body.w + 1) / T);
  for (let r = 8; r < FLOOR_ROW; r++) rig.cells[r * COLS + wallCol] = Cell.Solid;
  rig.body.x = boss.x - 8;
  rig.body.vx = 60;
  rig.bossArena.blockByBoss();
  assert.equal(rig.body.x, boss.x - 8, 'skipped when push would shove player into a wall');
  assert.equal(rig.body.vx, 60);
});

test('shocks travel, stop at walls, expire at duration, knock back both ways, and roll Math.random() once per shock per frame', () => {
  const sw = GUARDIAN.shockwave;

  // 1) Travel, 1 Math.random() per shock per frame, particle emitted iff roll < sdt * 30
  const rig = makeRig({ x: 2 * T, y: FLOOR_Y - PLAYER_BODY.height });
  rig.bossArena.spawnShock(12 * T, FLOOR_Y, 1);
  const threshold = DT * 30; // 0.5

  // Roll just below threshold -> particle emitted
  const below = withStubbedRandom([threshold - 1e-6], () => rig.bossArena.updateShocks(DT));
  assert.equal(below.calls, 1, 'exactly one Math.random() call per shock per frame');
  assert.equal(rig.bossArena.shocks.length, 1);
  assert.ok(Math.abs(rig.bossArena.shocks[0].x - (12 * T + sw.speed * DT)) < 1e-12);
  assert.ok(Math.abs(rig.bossArena.shocks[0].t - DT) < 1e-12);
  assert.deepEqual(rig.particles, [
    { x: 12 * T + sw.speed * DT, y: FLOOR_Y - 2, vx: -20, vy: -20, life: 0.4, color: '#f6b462', size: 1, kind: 0 },
  ]);

  // Roll at exact threshold -> NO particle emitted (strict <)
  rig.particles.length = 0;
  const atBoundary = withStubbedRandom([threshold], () => rig.bossArena.updateShocks(DT));
  assert.equal(atBoundary.calls, 1);
  assert.equal(rig.particles.length, 0);

  // 2) Expiry at GUARDIAN.shockwave.duration: kept while t < duration, dropped at t >= duration without hurting an overlapping player
  rig.bossArena.shocks = [{ x: 12 * T, y: FLOOR_Y, dir: 1, t: sw.duration - DT * 1.5 }];
  withStubbedRandom([0.99], () => rig.bossArena.updateShocks(DT));
  assert.equal(rig.bossArena.shocks.length, 1, 'kept while t < duration');
  const expOverlap = makeRig({ x: 12 * T - 3, y: FLOOR_Y - PLAYER_BODY.height });
  // After +DT step, s.x = 192 + 2.083 overlaps hurtBox [190, 198] while s.t >= sw.duration -> must NOT hurt
  expOverlap.bossArena.shocks = [{ x: 12 * T, y: FLOOR_Y, dir: 1, t: sw.duration - DT * 0.5 }];
  withStubbedRandom([0.99], () => expOverlap.bossArena.updateShocks(DT));
  assert.equal(expOverlap.bossArena.shocks.length, 0, 'dropped once t >= duration');
  assert.equal(expOverlap.combat.hp, BASELINE.browser.health.baseMaxHp, 'expired shock does not hurt an overlapping player');

  // 3) Wall stop: closed exit gate at col 24 (x = 384). Overlap the player just inside the wall so t = 99 must skip the hit too.
  const wallRig = makeRig({ x: 24 * T - 10, y: FLOOR_Y - PLAYER_BODY.height });
  // After +DT step, s.x = 379.583 overlaps hurtBox [375, 383], and probe s.x + 6 = 385.583 hits col 24 wall -> t = 99
  // 2b) A shock dies with the one that threw it (BUG-011): never a blow from a fallen Guardian.
  const thrower = { dead: false };
  const deadRig = makeRig({ x: 12 * T - 4, y: FLOOR_Y - PLAYER_BODY.height });
  deadRig.bossArena.spawnShock(12 * T, FLOOR_Y, 1, thrower);
  thrower.dead = true;
  withStubbedRandom([0.99], () => deadRig.bossArena.updateShocks(DT));
  assert.equal(deadRig.bossArena.shocks.length, 0, 'the shock is gone the frame after its thrower fell');
  assert.equal(deadRig.combat.hp, BASELINE.browser.health.baseMaxHp, 'and it hurt no one on its way out');

  wallRig.bossArena.shocks = [{ x: 24 * T - sw.box.halfWidth - 0.5, y: FLOOR_Y, dir: 1, t: 0 }];
  withStubbedRandom([0.99], () => wallRig.bossArena.updateShocks(DT));
  assert.equal(wallRig.bossArena.shocks.length, 0, 'wall ends shockwave with t = 99 and filters it out');
  assert.equal(wallRig.combat.hp, BASELINE.browser.health.baseMaxHp, 'wall-stopped shockwave does not hurt an overlapping player');

  // 4) Shock hit box edges: { x: s.x - 6, y: FLOOR_Y - 10, w: 12, h: 10 } = [186, 198] x [182, 192] at s.x = 192.
  // Player hurtBox is [p.x + 1, p.x + 9] x [p.y + 3, p.y + 22]. Pin top (jump clearance), left and right edges to 1 px (sdt = 0).
  const shockHitsAt = (px: number, py: number): boolean => {
    const r = makeRig({ x: px, y: py });
    r.bossArena.shocks = [{ x: 12 * T, y: FLOOR_Y, dir: 1, t: 0 }];
    withStubbedRandom([0.99], () => r.bossArena.updateShocks(0));
    return r.combat.hp === BASELINE.browser.health.baseMaxHp - sw.damage;
  };
  assert.equal(shockHitsAt(187, 160), false, 'top edge: hurtBox bottom (182) touching shock top (182) misses (jump clears shock)');
  assert.equal(shockHitsAt(187, 161), true, 'top edge: hurtBox bottom (183) 1 px below shock top (182) hits');
  assert.equal(shockHitsAt(177, FLOOR_Y - PLAYER_BODY.height), false, 'left edge: hurtBox right (186) touching shock left (186) misses');
  assert.equal(shockHitsAt(178, FLOOR_Y - PLAYER_BODY.height), true, 'left edge: hurtBox right (187) 1 px inside shock left (186) hits');
  assert.equal(shockHitsAt(197, FLOOR_Y - PLAYER_BODY.height), false, 'right edge: hurtBox left (198) touching shock right (198) misses');
  assert.equal(shockHitsAt(196, FLOOR_Y - PLAYER_BODY.height), true, 'right edge: hurtBox left (197) 1 px inside shock right (198) hits');

  // 5) Hit + knockback direction BOTH ways at 9.5 px past player centre in the shock's direction of travel.
  // Strict overlap needs |s.x - pCenter| < 4 (hurtBox half-width) + 6 (shock halfWidth) = 10 px, so a shock that hits
  // can never be >= 10 px past pCenter; testing at 9.5 px pins the knockback offset strictly above 9.5 px (the maximum a hit test can pin).
  // 5a. Moving left (dir = -1): post-step s.x = pCenter - 9.5 -> fromX = s.x + 10 = pCenter + 0.5 -> knocks LEFT (-knockbackVx)
  const leftHit = makeRig({ x: 12 * T });
  const leftCenter = leftHit.body.x + leftHit.body.w / 2;
  leftHit.bossArena.shocks = [{ x: leftCenter - 9.5 + sw.speed * DT, y: FLOOR_Y, dir: -1, t: 0 }];
  withStubbedRandom([0.99], () => leftHit.bossArena.updateShocks(DT));
  assert.equal(leftHit.combat.hp, BASELINE.browser.health.baseMaxHp - sw.damage);
  assert.equal(sw.damage, BASELINE.browser.health.hpLossOnHit);
  assert.equal(leftHit.body.vx, -BASELINE.browser.health.knockbackVx, 'dir=-1 shock 9.5 px past centre still knocks player left');
  assert.equal(leftHit.body.vy, BASELINE.browser.health.knockbackVy);
  assert.equal(leftHit.combat.inv, BASELINE.browser.health.hurtInvInitial);
  assert.equal(leftHit.combat.hurtT, BASELINE.browser.health.hurtStunInitial);
  assert.equal(leftHit.feel.hitstop, BASELINE.browser.health.hurtHitstop);

  // 5b. Moving right (dir = +1): post-step s.x = pCenter + 9.5 -> fromX = s.x - 10 = pCenter - 0.5 -> knocks RIGHT (+knockbackVx)
  const rightHit = makeRig({ x: 12 * T });
  const rightCenter = rightHit.body.x + rightHit.body.w / 2;
  rightHit.bossArena.shocks = [{ x: rightCenter + 9.5 - sw.speed * DT, y: FLOOR_Y, dir: 1, t: 0 }];
  withStubbedRandom([0.99], () => rightHit.bossArena.updateShocks(DT));
  assert.equal(rightHit.combat.hp, BASELINE.browser.health.baseMaxHp - sw.damage);
  assert.equal(rightHit.body.vx, BASELINE.browser.health.knockbackVx, 'dir=+1 shock 9.5 px past centre still knocks player right');
});

test('a fallen Guardian is "settling" until its defeat is settled, so the game lets no one leave and lose the win (BUG-016)', () => {
  const rig = makeRig({ areaId: 'crypt', guardianDefeated: false });
  const boss = new Guardian(18 * T, FLOOR_Y, createRng(1015), false);
  rig.bossArena.attachGuardian(boss);
  rig.bossArena.arena = 'fight';
  assert.equal(rig.bossArena.settling, false, 'alive');
  boss.dead = true;
  boss.state = 'dying';
  boss.t = 0;
  assert.equal(rig.bossArena.settling, true, 'fallen, the win not yet kept');
  // A world that does nothing: only the dying state's effects are called.
  const world = new Proxy({}, { get: (_, k) => (k === 'map' ? rig.map : () => undefined) }) as unknown as World;
  boss.update(GUARDIAN.dyingDuration / 2, world);
  assert.equal(rig.bossArena.settling, true, 'still falling');
  boss.update(GUARDIAN.dyingDuration, world);
  assert.equal(rig.save.progress.flags.guardian, true, 'onDefeat settled the win');
  assert.equal(rig.bossArena.settling, false, 'settled');
});

test('winBoss() runs all 10 effects in exact order, schedules 1400/1200 ms callbacks, drops relic at (boss.x, boss.y - 30), and wires onDefeat', () => {
  const rig = makeRig({ areaId: 'crypt', guardianDefeated: false });
  const boss = new Guardian(18 * T, FLOOR_Y, createRng(1015), false);
  rig.bossArena.attachGuardian(boss);
  assert.equal(typeof boss.onDefeat, 'function');

  // Simulate active fight with entrance gate closed too (exit already closed from setup)
  rig.bossArena.arena = 'fight';
  rig.bossArena.setGate(DEFAULT_ARENA.gates[0], true);
  rig.events.length = 0;
  rig.sfxLog.length = 0;

  // Trigger winBoss() through Guardian's wired onDefeat callback
  boss.onDefeat!();

  assert.equal(rig.bossArena.arena, 'won');
  assert.equal(rig.save.progress.flags.guardian, true);
  assert.equal(rig.saveWrites, 1);
  assert.equal(rig.unlockGuardianCalls, 1);
  assert.equal(rig.feel.timeScale, 0.35);
  assert.deepEqual(rig.titles, [{ title: 'Rest now, Guardian', subtitle: 'The gate is open' }]);
  assert.equal(rig.bossArena.gates.get(DEFAULT_ARENA.gates[0])?.closed, false);
  assert.equal(rig.bossArena.gates.get(DEFAULT_ARENA.gates[1])?.closed, false);
  assert.deepEqual(rig.relicCalls, [{ x: boss.x, y: boss.y - 30 }]);
  assert.equal(rig.laterCalls.length, 2);
  assert.equal(rig.laterCalls[0].ms, 1400);
  assert.equal(rig.laterCalls[1].ms, 1200);

  // Exact effect order: arena='won' & flag=true -> writeSave -> unlockGuardian -> slowmo(0.9, 0.35) ->
  // showTitle -> open entrance (sfx:gate) -> open exit (sfx:gate) -> relicFrom -> later(1400) -> later(1200)
  assert.deepEqual(rig.events, [
    'writeSave:arena=won,flag=true',
    'unlockGuardian',
    'showTitle:Rest now, Guardian|The gate is open|scale=0.35',
    'sfx:gate(false,true)',
    'sfx:gate(false,false)',
    `relicFrom:${boss.x},${boss.y - 30}`,
    'later:1400',
    'later:1200',
  ]);

  // Invoking the scheduled callbacks runs hideBoss() and spawnCryptPortal(true)
  assert.equal(rig.hideBossCalls, 0);
  assert.deepEqual(rig.portalCalls, []);
  rig.laterCalls[0].fn();
  assert.equal(rig.hideBossCalls, 1);
  rig.laterCalls[1].fn();
  assert.deepEqual(rig.portalCalls, [true]);
});
