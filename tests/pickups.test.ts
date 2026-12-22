/**
 * Node unit tests for Loot (T-024, D-028).
 * Drives Loot directly with a stub LootHost, real Feel, real PlayerCombat,
 * real PlayerController, real Save and shared Body on a flat TileMap,
 * asserting exact equality with tests/balance-baseline.json where scenarios match.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { Cell, type Body, type TileMap } from '../src/game/engine/physics.ts';
import { Feel } from '../src/game/engine/feel.ts';
import { PLAYER_BODY, PLAYER_HEALTH } from '../src/game/data/player.ts';
import { DROPS } from '../src/game/data/drops.ts';
import { RELICS, RELIC_IDS } from '../src/game/data/relics.ts';
import { PlayerController, type PlayerAttack, type PlayerHost } from '../src/game/systems/player.ts';
import { PlayerCombat, type CombatHost } from '../src/game/systems/combat.ts';
import { Loot, type LootHost, type UrnTarget } from '../src/game/systems/pickups.ts';
import { emptySave, type Save } from '../src/game/systems/save.ts';
import type { Sfx } from '../src/scripts/sound.ts';
import type { Rng } from '../src/game/engine/rng.ts';

const T = 16;
const DT = 1 / 60;
const FLOOR_ROW = 12;
const FLOOR_Y = FLOOR_ROW * T;

interface BaselineShape {
  browser: {
    health: {
      flaskHeal: number;
    };
    drops: {
      dropBase10: number;
      dropBlessingSouls10: number;
      dropBlessingSouls30Cap: number;
      urnSoulsMin: number;
      urnSoulsMax: number;
      urnFlaskAt0: number;
      urnFlaskAtMax: number;
      relicFallbackSouls: number;
      relicFallbackFlaskAt0: number;
      relicFallbackFlaskAtHalf: number;
    };
  };
}

const BASELINE = JSON.parse(
  readFileSync(new URL('./balance-baseline.json', import.meta.url), 'utf8'),
) as BaselineShape;

function makeMap(): TileMap {
  const cols = 60;
  const rows = 15;
  return {
    cols,
    rows,
    size: T,
    cell(c: number, r: number): Cell {
      if (c <= 0 || c >= cols - 1 || r >= FLOOR_ROW) return Cell.Solid;
      return Cell.Air;
    },
  };
}

function withRandom<TResult>(fn: () => number, body: () => TResult): TResult {
  const orig = Math.random;
  Math.random = fn;
  try {
    return body();
  } finally {
    Math.random = orig;
  }
}

/** A loot RNG that hands out numbers from `source` and counts its draws (T-011). With nothing to hand out it throws. */
function scriptedRng(source: readonly number[] | (() => number) = []): Rng & { draws: number } {
  const rng = {
    draws: 0,
    next(): number {
      const v = typeof source === 'function' ? source() : source[rng.draws];
      if (v === undefined) throw new Error(`unexpected loot roll #${rng.draws + 1}`);
      rng.draws++;
      return v;
    },
  };
  return rng;
}

/** Runs `body` with Math.random() throwing, so loot rolls can only come from the loot RNG (T-011). */
function noMathRandom<TResult>(body: () => TResult): TResult {
  const orig = Math.random;
  Math.random = () => {
    throw new Error('loot rolled Math.random()');
  };
  try {
    return body();
  } finally {
    Math.random = orig;
  }
}

interface LootRig {
  body: Body;
  pc: PlayerController;
  feel: Feel;
  combat: PlayerCombat;
  save: Save;
  loot: Loot;
  sfxLog: Sfx[];
  bursts: Array<{ x: number; y: number; n: number; colors: readonly string[] }>;
  emittedParticles: number;
  titles: Array<{ title: string; subtitle: string }>;
  saveWrites: number;
  relicsAchievementCount: number;
  events: string[];
  setTime(t: number): void;
  setSoulsBlessing(v: boolean): void;
}

function makeRig(opts?: { x?: number; y?: number; relics?: string[]; soulsBlessing?: boolean; hp?: number; rng?: Rng; flaskBonus?: number }): LootRig {
  const map = makeMap();
  const save = emptySave();
  for (const r of opts?.relics ?? []) save.character.relics.push(r);

  const sfxLog: Sfx[] = [];
  const bursts: Array<{ x: number; y: number; n: number; colors: readonly string[] }> = [];
  const titles: Array<{ title: string; subtitle: string }> = [];
  const events: string[] = [];
  let emittedParticles = 0;
  let saveWrites = 0;
  let relicsAchievementCount = 0;
  let time = 0;
  let soulsBlessing = opts?.soulsBlessing ?? false;

  const hasRelic = (id: string) => save.character.relics.includes(id);
  const getMaxHp = () => PLAYER_HEALTH.baseMaxHearts + (hasRelic('emberheart') ? RELICS.emberheart.extraHearts : 0);

  const body: Body = {
    x: opts?.x ?? 120,
    y: opts?.y ?? FLOOR_Y - PLAYER_BODY.height,
    w: PLAYER_BODY.width,
    h: PLAYER_BODY.height,
    vx: 0,
    vy: 0,
    grounded: true,
  };

  const playerHost: PlayerHost = {
    sfx: () => {},
    landingDust: () => {},
    dashBurst: () => {},
    onTriedStrike: () => {},
    onTriedDash: () => {},
    hasRelic,
    hasWindBlessing: () => false,
  };
  const pc = new PlayerController(body, playerHost);
  const feel = new Feel(false);

  const combatHost: CombatHost = {
    sfx: () => {},
    burst: () => {},
    flinchHud: () => {},
    hideBossBar: () => {},
    showDeathTitle: () => {},
    playerActive: () => true,
    returning: false,
    hasRelic,
    tryAldricDefeat: () => false,
    strikeBreakables: () => {},
  };
  const combat = new PlayerCombat(body, pc, feel, combatHost);
  combat.hp = opts?.hp ?? getMaxHp();

  const lootHost: LootHost = {
    sfx: (name) => {
      sfxLog.push(name);
      events.push(`sfx:${name}`);
    },
    burst: (x, y, n, colors) => {
      bursts.push({ x, y, n, colors });
      events.push(`burst:${n}`);
    },
    emitParticle: () => {
      emittedParticles++;
    },
    showTitle: (title, subtitle) => {
      titles.push({ title, subtitle });
      events.push(`title:${title}`);
    },
    unlockRelicsAchievement: () => {
      relicsAchievementCount++;
      events.push('ach:relics');
    },
    groundAt: (x, y) => map.cell(Math.floor(x / T), Math.floor(y / T)) !== Cell.Air,
    get time() {
      return time;
    },
    hasSoulsBlessing: () => soulsBlessing,
    ...(opts?.flaskBonus !== undefined ? { flaskBonus: () => opts.flaskBonus! } : {}),
    get maxHp() {
      return getMaxHp();
    },
    hasRelic,
    writeSave: () => {
      saveWrites++;
      events.push('writeSave');
    },
    rng: opts?.rng ?? scriptedRng(),
  };

  const loot = new Loot(body, combat, feel, save, T, lootHost);

  return {
    body,
    pc,
    feel,
    combat,
    save,
    loot,
    sfxLog,
    bursts,
    get emittedParticles() {
      return emittedParticles;
    },
    titles,
    get saveWrites() {
      return saveWrites;
    },
    get relicsAchievementCount() {
      return relicsAchievementCount;
    },
    events,
    setTime: (t) => {
      time = t;
    },
    setSoulsBlessing: (v) => {
      soulsBlessing = v;
    },
  };
}

test('drop() applies Blessing of Souls before 40-soul cap and preserves the exact order of loot rolls', () => {
  // Baseline counts
  const baseRig = makeRig({ rng: scriptedRng(() => 0) });
  noMathRandom(() => baseRig.loot.drop(120, 160, 10, 0.5));
  assert.equal(baseRig.loot.pickups.filter((k) => k.kind === 'soul').length, BASELINE.browser.drops.dropBase10);
  assert.equal(baseRig.loot.pickups.filter((k) => k.kind === 'flask').length, 1);

  const blessRig = makeRig({ soulsBlessing: true, rng: scriptedRng(() => 0) });
  noMathRandom(() => blessRig.loot.drop(120, 160, 10, 0.5));
  assert.equal(blessRig.loot.pickups.filter((k) => k.kind === 'soul').length, BASELINE.browser.drops.dropBlessingSouls10);

  const capRig = makeRig({ soulsBlessing: true, rng: scriptedRng(() => 0) });
  noMathRandom(() => capRig.loot.drop(120, 160, 30, 1));
  assert.equal(capRig.loot.pickups.filter((k) => k.kind === 'soul').length, BASELINE.browser.drops.dropBlessingSouls30Cap);

  // Exact roll order: 2 souls (vx, vy each), then flask roll, then flask vx
  const order = scriptedRng([0.2, 0.4, 0.8, 0.6, 0.1, 0.75]);
  const orderRig = makeRig({ rng: order });
  noMathRandom(() => orderRig.loot.drop(100, 150, 2, 0.5));
  assert.equal(order.draws, 6, '2 souls (4 rolls) + flask chance (1) + flask vx (1)');
  assert.equal(orderRig.loot.pickups.length, 3);
  assert.equal(orderRig.loot.pickups[0].vx, (0.2 - 0.5) * 130);
  assert.equal(orderRig.loot.pickups[0].vy, -60 - 0.4 * 100);
  assert.equal(orderRig.loot.pickups[1].vx, (0.8 - 0.5) * 130);
  assert.equal(orderRig.loot.pickups[1].vy, -60 - 0.6 * 100);
  assert.equal(orderRig.loot.pickups[2].kind, 'flask');
  assert.equal(orderRig.loot.pickups[2].vx, (0.75 - 0.5) * 40);
  assert.equal(orderRig.loot.pickups[2].vy, -120);

  // Flask roll is STILL drawn even when flaskChance is 0
  const zero = scriptedRng(() => 0);
  const zeroRig = makeRig({ rng: zero });
  noMathRandom(() => zeroRig.loot.drop(100, 150, 1, 0));
  assert.equal(zero.draws, 3, '2 soul rolls + 1 flask chance roll even at chance 0');
  assert.equal(zeroRig.loot.pickups.length, 1);
});

test('relicFrom() picks only missing relics in RELIC_IDS order with one loot roll, or drops fallback', () => {
  // Missing relics are ['phantom-sigil', 'wanderers-grace'] in RELIC_IDS order
  const pick = scriptedRng([0.75]); // floor(0.75 * 2) = 1 -> 'wanderers-grace'
  const rig = makeRig({ relics: ['emberheart', 'bloodstone'], rng: pick });
  noMathRandom(() => rig.loot.relicFrom(200, 140));
  assert.equal(pick.draws, 1);
  assert.equal(rig.loot.pickups.length, 1);
  assert.deepEqual(rig.loot.pickups[0], {
    kind: 'relic',
    id: 'wanderers-grace',
    x: 200,
    y: 140,
    vx: 0,
    vy: 0,
    t: 0,
    taken: false,
    claimed: true,
  });
  assert.deepEqual(rig.save.character.relics, ['emberheart', 'bloodstone', 'wanderers-grace'], 'saved as it appears');

  // Still exactly 1 roll even when only 1 relic is missing
  const one = scriptedRng([0.5]);
  const oneRig = makeRig({ relics: RELIC_IDS.slice(1), rng: one });
  noMathRandom(() => oneRig.loot.relicFrom(200, 140));
  assert.equal(one.draws, 1);
  assert.equal(oneRig.loot.pickups[0].id, RELIC_IDS[0]);

  // All 4 owned -> fallback drop matching baseline (12 souls, flask 50%, no relic roll)
  const fb0 = makeRig({ relics: [...RELIC_IDS], rng: scriptedRng(() => 0) });
  noMathRandom(() => fb0.loot.relicFrom(120, 160));
  assert.equal(fb0.loot.pickups.filter((k) => k.kind === 'soul').length, BASELINE.browser.drops.relicFallbackSouls);
  assert.equal(fb0.loot.pickups.filter((k) => k.kind === 'flask').length, BASELINE.browser.drops.relicFallbackFlaskAt0);
  assert.equal(fb0.loot.pickups.some((k) => k.kind === 'relic'), false);

  const fbHalf = makeRig({ relics: [...RELIC_IDS], rng: scriptedRng(() => 0.5) });
  noMathRandom(() => fbHalf.loot.relicFrom(120, 160));
  assert.equal(fbHalf.loot.pickups.filter((k) => k.kind === 'flask').length, BASELINE.browser.drops.relicFallbackFlaskAtHalf);
});

test('a relic from relicFrom() is saved as it appears, so leaving before it arrives keeps it (BUG-005)', () => {
  const held = ['phantom-sigil', 'bloodstone', 'wanderers-grace'];
  // Only Emberheart is missing, so the one roll picks it.
  const left = makeRig({ x: 120, relics: [...held], hp: 3, rng: scriptedRng([0]) });
  left.loot.relicFrom(left.body.x + left.body.w / 2, left.body.y);
  assert.deepEqual(left.save.character.relics, [...held, 'emberheart']);
  assert.equal(left.saveWrites, 1, 'one write, with the chest or the Guardian');
  assert.equal(left.combat.hp, 4, "Emberheart's heart comes with the save");
  assert.equal(left.relicsAchievementCount, 1);
  assert.equal(left.titles.length, 0, 'not shown until it reaches you');
  // Leaving the area while it rises clears the pickup, not the relic.
  left.loot.clearForArea();
  assert.equal(left.loot.pickups.length, 0);
  assert.deepEqual(left.save.character.relics, [...held, 'emberheart']);

  // Reaching you shows it once, without a second write, heart or achievement.
  const shown = makeRig({ x: 120, relics: [...held], hp: 3, rng: scriptedRng([0]) });
  shown.loot.relicFrom(shown.body.x + shown.body.w / 2, shown.body.y);
  for (let i = 0; i < 120 && !shown.loot.pickups[0].taken; i++) shown.loot.updatePickups(DT);
  assert.equal(shown.loot.pickups[0].taken, true);
  assert.deepEqual(shown.save.character.relics, [...held, 'emberheart']);
  assert.equal(shown.saveWrites, 1);
  assert.equal(shown.combat.hp, 4);
  assert.equal(shown.relicsAchievementCount, 1);
  assert.equal(shown.emittedParticles, 24);
  assert.deepEqual(shown.titles, [{ title: RELICS.emberheart.name, subtitle: RELICS.emberheart.text }]);
});

test('pickup motion applies gravity, maxFall, floor bounce/snap/threshold, magnet and dying magnet gate', () => {
  const pk = DROPS.pickup;

  // Gravity & maxFall cap
  const fallRig = makeRig({ x: 400 }); // player far away so magnet does not interfere
  fallRig.loot.pickups.push({ kind: 'soul', x: 100, y: 20, vx: 0, vy: 295, t: 0, taken: false });
  fallRig.loot.updatePickups(DT);
  assert.equal(fallRig.loot.pickups[0].vy, pk.maxFall, 'vy capped at maxFall');

  // Floor bounce above bounceMinVy -> snap to tile top, restitution & friction
  const bounceRig = makeRig({ x: 400 });
  bounceRig.loot.pickups.push({ kind: 'soul', x: 100, y: FLOOR_Y - 1, vx: 100, vy: 100, t: 0, taken: false });
  bounceRig.loot.updatePickups(DT);
  const b = bounceRig.loot.pickups[0];
  const vyAfterGrav = 100 + pk.gravity * DT;
  assert.equal(b.y, FLOOR_Y, 'snaps to tile top');
  assert.equal(b.vy, -vyAfterGrav * pk.bounceRestitution);
  assert.equal(b.vx, 100 * pk.bounceFriction);

  // Floor settle below bounceMinVy -> vy = 0
  const settleRig = makeRig({ x: 400 });
  settleRig.loot.pickups.push({ kind: 'soul', x: 100, y: FLOOR_Y - 0.1, vx: 20, vy: 10, t: 0, taken: false });
  settleRig.loot.updatePickups(DT);
  assert.equal(settleRig.loot.pickups[0].y, FLOOR_Y);
  assert.equal(settleRig.loot.pickups[0].vy, 0);

  // Magnet: inactive at t <= soulMagnetDelay, active at t > soulMagnetDelay within radius, disabled when dying
  const magRig = makeRig({ x: 120 });
  const pcx = magRig.body.x + magRig.body.w / 2;
  const pcy = magRig.body.y + magRig.body.h / 2;
  // At t = 0.4 -> after +DT = 0.4167 <= 0.45 -> falls under gravity, vx stays 0
  magRig.loot.pickups.push({ kind: 'soul', x: pcx + 40, y: pcy, vx: 0, vy: 0, t: 0.4, taken: false });
  magRig.loot.updatePickups(DT);
  assert.equal(magRig.loot.pickups[0].vx, 0, 'no magnet before soulMagnetDelay');

  // Past delay and within radius -> pulled left toward player with exact accel + drag
  magRig.loot.pickups[0].x = pcx + 40;
  magRig.loot.pickups[0].y = pcy;
  magRig.loot.pickups[0].vx = 0;
  magRig.loot.pickups[0].vy = 0;
  magRig.loot.pickups[0].t = 0.5;
  magRig.loot.updatePickups(DT);
  const expectedS = pk.soulMagnetAccelMax * (1 - 40 / pk.soulMagnetRadius) + pk.soulMagnetAccelBase;
  const expectedVx = -expectedS * DT * (1 - pk.soulMagnetDrag * DT);
  assert.equal(magRig.loot.pickups[0].vx, expectedVx);

  // While player is dying -> magnet disabled (falls under gravity, vx stays 0)
  const dieRig = makeRig({ x: 120 });
  dieRig.combat.dying = { t: 0.2 };
  dieRig.loot.pickups.push({ kind: 'soul', x: dieRig.body.x + 40, y: pcy, vx: 0, vy: 0, t: 0.6, taken: false });
  dieRig.loot.updatePickups(DT);
  assert.equal(dieRig.loot.pickups[0].vx, 0, 'magnet must not pull while dying');
  assert.ok(dieRig.loot.pickups[0].vy > 0, 'unmagnetised soul falls under gravity');
});

test('soul collection honours delay, pre-move radius, 1 save write per soul, 0.05 s sfx throttle and 2-particle burst', () => {
  const rig = makeRig({ x: 120 });
  const pcx = rig.body.x + rig.body.w / 2;
  const pcy = rig.body.y + rig.body.h / 2;

  // Before collectDelay (0.3s) -> not collected even right on player centre
  rig.loot.pickups.push({ kind: 'soul', x: pcx, y: pcy, vx: 0, vy: 0, t: 0.1, taken: false });
  rig.setTime(0.1);
  rig.loot.updatePickups(DT);
  assert.equal(rig.loot.pickups[0].taken, false);
  assert.equal(rig.save.character.souls, 0);

  // Pre-move radius check:
  // 1) Starts outside soulCollectRadius (d = 15 >= 14), moves well inside during the frame (post-move d < 11) -> NOT taken yet.
  // 2) Starts inside soulCollectRadius (d = 13 < 14), moves well outside during the frame (post-move d > 17) -> TAKEN this frame.
  const preRig = makeRig({ x: 120 });
  const preCx = preRig.body.x + preRig.body.w / 2;
  const preCy = preRig.body.y + preRig.body.h / 2;
  const rCol = DROPS.pickup.soulCollectRadius;
  const movingIn = { kind: 'soul' as const, x: preCx + rCol + 1, y: preCy, vx: -300, vy: 0, t: 0.35, taken: false };
  const movingOut = { kind: 'soul' as const, x: preCx + rCol - 1, y: preCy, vx: 300, vy: 0, t: 0.35, taken: false };
  preRig.loot.pickups = [movingIn, movingOut];
  preRig.setTime(0.5);
  preRig.loot.updatePickups(DT);
  assert.ok(Math.hypot(preCx - movingIn.x, preCy - movingIn.y) < rCol, 'movingIn ended inside collect radius');
  assert.equal(movingIn.taken, false, 'soul entering radius during the frame is not collected using post-move position');
  assert.ok(Math.hypot(preCx - movingOut.x, preCy - movingOut.y) > rCol, 'movingOut ended outside collect radius');
  assert.equal(movingOut.taken, true, 'soul starting inside radius is collected even if motion carries it out');
  assert.equal(preRig.save.character.souls, 1);
  // On the next frame movingIn starts inside collect radius, so it is collected now.
  preRig.loot.updatePickups(DT);
  assert.equal(movingIn.taken, true);
  assert.equal(preRig.save.character.souls, 2);

  // Two souls ready on same frame at time = 0.1 -> both increment souls & writeSave, but ONLY ONE 'soul' sfx!
  rig.loot.pickups = [
    { kind: 'soul', x: pcx + 4, y: pcy, vx: 0, vy: 0, t: 0.5, taken: false },
    { kind: 'soul', x: pcx - 4, y: pcy, vx: 0, vy: 0, t: 0.5, taken: false },
  ];
  rig.setTime(0.1);
  rig.loot.updatePickups(DT);
  assert.equal(rig.save.character.souls, 2);
  assert.equal(rig.saveWrites, 2, 'one writeSave per soul');
  assert.equal(rig.sfxLog.filter((s) => s === 'soul').length, 1, 'second soul within 0.05s throttles sfx');
  assert.equal(rig.bursts.length, 2);
  assert.equal(rig.bursts[0].n, 2);
  assert.equal(rig.bursts[1].n, 2);

  // 0.04s later (time = 0.14, diff 0.04 <= 0.05) -> still throttled; at 0.16 (diff 0.06 > 0.05) -> plays again
  // Also verify clearForArea() does NOT reset soulSfxT!
  rig.loot.clearForArea();
  rig.loot.pickups.push({ kind: 'soul', x: pcx, y: pcy, vx: 0, vy: 0, t: 0.5, taken: false });
  rig.setTime(0.14);
  rig.loot.updatePickups(DT);
  assert.equal(rig.sfxLog.filter((s) => s === 'soul').length, 1);

  rig.loot.pickups.push({ kind: 'soul', x: pcx, y: pcy, vx: 0, vy: 0, t: 0.5, taken: false });
  rig.setTime(0.16);
  rig.loot.updatePickups(DT);
  assert.equal(rig.sfxLog.filter((s) => s === 'soul').length, 2);
});

test('a fallen wanderer drinks no flask: it stays lying for when they rise (BUG-037)', () => {
  const rig = makeRig({ x: 120, hp: 0 });
  rig.combat.dying = { t: 0.2 };
  rig.loot.placeFlask(rig.body.x + rig.body.w / 2, rig.body.y + rig.body.h);
  for (let i = 0; i < 30; i++) rig.loot.updatePickups(DT);
  assert.equal(rig.loot.pickups[0].taken, false);
  assert.equal(rig.combat.hp, 0);
  rig.combat.dying = null;
  rig.combat.hp = 2;
  rig.loot.updatePickups(DT);
  assert.equal(rig.loot.pickups[0].taken, true, 'risen and hurt, it is drunk');
});

test('flask collection respects delay, refuses full hp, caps at maxHp, and reads hp live across two flasks in one frame', () => {
  const rig = makeRig({ x: 120, hp: 5 });
  const pcx = rig.body.x + rig.body.w / 2;
  const feetY = rig.body.y + rig.body.h;

  // Refused at full health
  rig.loot.pickups.push({ kind: 'flask', x: pcx, y: feetY, vx: 0, vy: 0, t: 0.5, taken: false });
  rig.loot.updatePickups(DT);
  assert.equal(rig.loot.pickups[0].taken, false);

  // Refused before collectDelay even when hurt
  rig.combat.hp = 2;
  rig.loot.pickups = [{ kind: 'flask', x: pcx, y: feetY, vx: 0, vy: 0, t: 0.1, taken: false }];
  rig.loot.updatePickups(DT);
  assert.equal(rig.loot.pickups[0].taken, false);
  assert.equal(rig.combat.hp, 2);

  // Placed area flask (t = 1) is drunk immediately, heals baseline flaskHeal (+2), emits 14 particles
  rig.loot.clearForArea();
  rig.loot.placeFlask(pcx, feetY);
  assert.equal(rig.loot.pickups[0].t, 1);
  rig.loot.updatePickups(DT);
  assert.equal(rig.loot.pickups[0].taken, true);
  assert.equal(rig.combat.hp, 2 + BASELINE.browser.health.flaskHeal);
  assert.equal(rig.emittedParticles, 14);
  assert.ok(rig.sfxLog.includes('heal'));

  // Two flasks on the SAME frame when 2 hearts down (3/5): first heals 3 -> 5, second stays untaken!
  const twoRig = makeRig({ x: 120, hp: 3 });
  const cx2 = twoRig.body.x + twoRig.body.w / 2;
  const fy2 = twoRig.body.y + twoRig.body.h;
  twoRig.loot.pickups.push({ kind: 'flask', x: cx2, y: fy2, vx: 0, vy: 0, t: 0.5, taken: false });
  twoRig.loot.pickups.push({ kind: 'flask', x: cx2, y: fy2, vx: 0, vy: 0, t: 0.5, taken: false });
  twoRig.loot.updatePickups(DT);
  assert.equal(twoRig.combat.hp, 5);
  assert.equal(twoRig.loot.pickups[0].taken, true);
  assert.equal(twoRig.loot.pickups[1].taken, false, 'second flask sees live hp === maxHp');
  assert.equal(twoRig.emittedParticles, 14);

  // Capped at maxHp with Emberheart (5/6 -> 6/6)
  const ehRig = makeRig({ x: 120, relics: ['emberheart'], hp: 5 });
  ehRig.loot.placeFlask(ehRig.body.x + ehRig.body.w / 2, ehRig.body.y + ehRig.body.h);
  ehRig.loot.updatePickups(DT);
  assert.equal(ehRig.combat.hp, 6);
});

test('relic rise/chase/collect, grant() save/title/ring/Emberheart, duplicate guard and relics achievement', () => {
  // Rising relic right on player centre (distance 0 < relicCollectRadius) must NOT collect while t <= relicRiseDuration
  const earlyRig = makeRig({ x: 120, hp: 5 });
  const earlyCx = earlyRig.body.x + earlyRig.body.w / 2;
  const earlyCy = earlyRig.body.y + earlyRig.body.h / 2;
  const earlyRelic = { kind: 'relic' as const, id: 'bloodstone', x: earlyCx, y: earlyCy, vx: 0, vy: 0, t: 0, taken: false };
  earlyRig.loot.pickups.push(earlyRelic);
  earlyRig.loot.updatePickups(DT);
  assert.ok(Math.hypot(earlyCx - earlyRelic.x, earlyCy - earlyRelic.y) < DROPS.pickup.relicCollectRadius);
  assert.equal(earlyRelic.taken, false, 'relic inside collect radius is not collected during rise');
  // Boundary: t === relicRiseDuration still does not collect (requires strict t > relicRiseDuration)
  earlyRelic.x = earlyCx;
  earlyRelic.y = earlyCy;
  earlyRelic.t = DROPS.pickup.relicRiseDuration;
  earlyRig.loot.updatePickups(0);
  assert.equal(earlyRelic.taken, false, 'relic at exact t === relicRiseDuration is not collected yet');
  assert.equal(earlyRig.save.character.relics.length, 0);
  // One tick past relicRiseDuration -> collected immediately
  earlyRig.loot.updatePickups(DT);
  assert.equal(earlyRelic.taken, true);
  assert.deepEqual(earlyRig.save.character.relics, ['bloodstone']);

  // Full rise -> chase -> collect cycle for Emberheart at full health (5 -> 6)
  const rig = makeRig({ x: 120, relics: ['phantom-sigil', 'bloodstone', 'wanderers-grace'], hp: 5 });
  const pcx = rig.body.x + rig.body.w / 2;
  const pcy = rig.body.y + rig.body.h / 2;
  rig.loot.pickups.push({ kind: 'relic', id: 'emberheart', x: pcx + 12, y: pcy, vx: 0, vy: 0, t: 0, taken: false });

  // Rise phase (t < 0.9): moves upward only
  const y0 = rig.loot.pickups[0].y;
  rig.loot.updatePickups(DT);
  assert.equal(rig.loot.pickups[0].x, pcx + 12);
  assert.equal(rig.loot.pickups[0].y, y0 - DT * DROPS.pickup.relicRiseSpeed);
  assert.equal(rig.save.character.relics.length, 3);

  // Step through full rise and chase until collected, verifying grant() draws 0 Math.random() calls!
  let randomCallsDuringGrant = 0;
  for (let i = 0; i < 120 && !rig.loot.pickups[0].taken; i++) {
    withRandom(
      () => {
        randomCallsDuringGrant++;
        return 0.5;
      },
      () => rig.loot.updatePickups(DT),
    );
  }
  assert.equal(rig.loot.pickups[0].taken, true);
  assert.equal(randomCallsDuringGrant, 0, 'relic chase and 24-particle grant ring draw 0 Math.random()');
  assert.ok(rig.save.character.relics.includes('emberheart'));
  assert.equal(rig.combat.hp, 6, 'Emberheart caps at updated maxHp (6) after push to save');
  assert.equal(rig.saveWrites, 1);
  assert.equal(rig.feel.hitstop, 0.06);
  assert.equal(rig.emittedParticles, 24);
  assert.deepEqual(rig.titles[0], { title: RELICS.emberheart.name, subtitle: RELICS.emberheart.text });
  assert.equal(rig.relicsAchievementCount, 1, 'all 4 relics owned unlocks achievement');

  // Emberheart granted while hurt (3 -> 4) without unlocking 'relics' achievement (only 1 of 4 owned)
  const hurtRig = makeRig({ x: 120, hp: 3 });
  hurtRig.loot.grant('emberheart');
  assert.equal(hurtRig.combat.hp, 4);
  assert.equal(hurtRig.relicsAchievementCount, 0);

  // Duplicate guard: granting emberheart again is a complete no-op
  const writesBefore = hurtRig.saveWrites;
  const particlesBefore = hurtRig.emittedParticles;
  hurtRig.loot.grant('emberheart');
  assert.equal(hurtRig.save.character.relics.length, 1);
  assert.equal(hurtRig.saveWrites, writesBefore);
  assert.equal(hurtRig.emittedParticles, particlesBefore);
  assert.equal(hurtRig.titles.length, 1);
});

test('compaction runs only above 60 entries and preserves untaken order', () => {
  const rig = makeRig({ x: 400 });
  for (let i = 0; i < 60; i++) {
    rig.loot.pickups.push({ kind: 'soul', x: 100 + i, y: FLOOR_Y, vx: 0, vy: 0, t: 0, taken: i % 3 === 0 });
  }
  rig.loot.updatePickups(DT);
  assert.equal(rig.loot.pickups.length, 60, 'exactly 60 entries must NOT compact');

  rig.loot.pickups.push({ kind: 'soul', x: 200, y: FLOOR_Y, vx: 0, vy: 0, t: 0, taken: false });
  const expectedUntaken = rig.loot.pickups.filter((k) => !k.taken);
  rig.loot.updatePickups(DT);
  assert.equal(rig.loot.pickups.length, expectedUntaken.length);
  assert.deepEqual(rig.loot.pickups, expectedUntaken, 'order of untaken entries preserved');
});

test('strikeUrns() breaks overlapping urns once per swing, draws soul count after clay burst, and matches baseline drops', () => {
  const makeSwing = (): PlayerAttack => ({ t: 0.06, dir: 1, hit: new Set(), struck: false });

  // Verify baseline urn min (rand = 0) and max (rand = 0.999999)
  for (const [randVal, expSouls, expFlasks] of [
    [0, BASELINE.browser.drops.urnSoulsMin, BASELINE.browser.drops.urnFlaskAt0],
    [0.999999, BASELINE.browser.drops.urnSoulsMax, BASELINE.browser.drops.urnFlaskAtMax],
  ] as const) {
    const roll = scriptedRng(() => randVal);
    const rig = makeRig({ x: 120, rng: roll });
    const urn: UrnTarget = { kind: 'urn', x: 135, y: FLOOR_Y, done: false };
    const atk = makeSwing();
    const box = rig.pc.bladeBox(1);

    let rollsAtBurst = -1;
    const origBurst = rig.loot.host.burst;
    rig.loot.host.burst = (...args) => {
      rollsAtBurst = roll.draws;
      origBurst(...args);
    };
    noMathRandom(() => rig.loot.strikeUrns(box, atk, [urn]));

    assert.equal(urn.done, true);
    assert.equal(atk.hit.has(urn), true);
    assert.equal(rig.feel.hitstop, 0.03);
    assert.equal(rollsAtBurst, 0, 'urn soul count must NOT be rolled before clay burst');
    assert.equal(rig.loot.pickups.filter((k) => k.kind === 'soul').length, expSouls);
    assert.equal(rig.loot.pickups.filter((k) => k.kind === 'flask').length, expFlasks);
    assert.ok(rig.sfxLog.includes('break'));

    // Calling strikeUrns again with the same swing does nothing (already in atk.hit and done)
    const countBefore = rig.loot.pickups.length;
    rig.loot.strikeUrns(box, atk, [urn]);
    assert.equal(rig.loot.pickups.length, countBefore);
  }
});

test('an Ember flask heals one more heart, still capped at the maximum (T-044)', () => {
  const drink = (hp: number, flaskBonus?: number) => {
    const rig = makeRig({ x: 120, hp, flaskBonus });
    const cx = rig.body.x + rig.body.w / 2;
    rig.loot.placeFlask(cx, rig.body.y + rig.body.h);
    rig.loot.updatePickups(DT);
    assert.equal(rig.loot.pickups[0].taken, true);
    return rig.combat.hp;
  };
  assert.equal(drink(1), 1 + PLAYER_HEALTH.flaskHeal);
  assert.equal(drink(1, 0), 1 + PLAYER_HEALTH.flaskHeal);
  assert.equal(drink(1, 1), 1 + PLAYER_HEALTH.flaskHeal + 1);
  assert.equal(drink(3, 1), PLAYER_HEALTH.baseMaxHearts);
});
