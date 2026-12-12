/**
 * Node unit tests for the skill tree in play (T-076, D-058; spec §3 and §4): the blade chain under Keen Edge and the
 * Third Cut, Burn, Exposed and the Opening Strike, Edge, Close Call, Ward Riposte, Last Stand and the boss cap, driven
 * frame by frame in Game's order through the real PlayerController, PlayerCombat, ClassSkills and TreeEffects.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Cell, type Body, type TileMap } from '../src/game/engine/physics.ts';
import type { Action } from '../src/game/engine/core.ts';
import { Feel } from '../src/game/engine/feel.ts';
import { createRng } from '../src/game/engine/rng.ts';
import { PLAYER_BODY, PLAYER_HEALTH } from '../src/game/data/player.ts';
import { CLASS_LEANS, type ClassId } from '../src/game/data/looks.ts';
import { TREE_FX } from '../src/game/data/tree.ts';
import { FoeRegistry } from '../src/game/combat/registry.ts';
import { FEILHEIM_FOES, type Foe } from '../src/game/combat/foes.ts';
import type { World } from '../src/game/combat/types.ts';
import { PlayerController } from '../src/game/systems/player.ts';
import { PlayerCombat } from '../src/game/systems/combat.ts';
import { ClassSkills } from '../src/game/systems/skills.ts';
import { TreeEffects } from '../src/game/systems/keywords.ts';
import { computeMods, strike, type Mods } from '../src/game/systems/mods.ts';
import type { Sfx } from '../src/scripts/sound.ts';

const T = 16;
const DT = 1 / 60;
const FLOOR_Y = 12 * T;

function makeMap(cols = 60): TileMap {
  return { cols, rows: 15, size: T, cell: (c: number, r: number) => (c <= 0 || c >= cols - 1 || r >= 12 ? Cell.Solid : Cell.Air) };
}

function makeRig(ranks: Record<string, number>, cls: ClassId = 'blade') {
  const map = makeMap();
  const sfx: Sfx[] = [];
  const foes: Foe[] = [];
  let mods: Mods = computeMods({ relics: [], lean: CLASS_LEANS[cls], ranks, windBlessing: false });
  const body: Body = { x: 160, y: FLOOR_Y - PLAYER_BODY.height, w: PLAYER_BODY.width, h: PLAYER_BODY.height, vx: 0, vy: 0, grounded: true };
  const pc = new PlayerController(body, {
    sfx: (n) => void sfx.push(n),
    landingDust: () => {},
    dashBurst: () => {},
    onTriedStrike: () => {},
    onTriedDash: () => {},
    hasRelic: () => false,
    hasWindBlessing: () => false,
    skill: () => 'rising-arc',
    mods: () => mods,
  });
  pc.facing = 1;
  const feel = new Feel(false);
  let skills!: ClassSkills;
  let fx!: TreeEffects;
  let world!: World;
  const combat = new PlayerCombat(body, pc, feel, {
    sfx: (n) => void sfx.push(n),
    burst: () => {},
    flinchHud: () => {},
    hideBossBar: () => {},
    showDeathTitle: () => {},
    playerActive: () => true,
    returning: false,
    hasRelic: () => false,
    tryAldricDefeat: () => false,
    strikeBreakables: () => {},
    guard: (fromX) => skills.guard(fromX),
    mods: () => mods,
    tree: {
      bladeDamage: (f, a) => fx.bladeDamage(f, a),
      extraStop: (f) => fx.extraStop(f),
      bladeLanded: (f, a, o) => fx.bladeLanded(f, a, o),
      dodged: () => fx.dodged(foes, -1e4, 1e4),
      shielded: () => fx.shielded(foes, world),
      hurt: () => fx.hurt(),
      lastStand: () => fx.lastStand(foes),
    },
  });
  combat.hp = mods.maxHearts;
  world = {
    time: 0,
    map,
    player: body,
    reduced: false,
    playerActive: true,
    rng: createRng(48),
    solidAt: (x, y) => map.cell(Math.floor(x / T), Math.floor(y / T)) === Cell.Solid,
    groundAt: (x, y) => map.cell(Math.floor(x / T), Math.floor(y / T)) !== Cell.Air,
    hurtPlayer: (d, fromX) => combat.hurtPlayer(d, fromX),
    shove: (fromX, force) => combat.shove(fromX, force),
    burst: () => {},
    shake: () => {},
    stop: () => {},
    sfx: (n) => void sfx.push(n),
    drop: () => {},
    shock: () => {},
  };
  skills = new ClassSkills(body, pc, {
    sfx: (n) => void sfx.push(n),
    burst: () => {},
    stop: (s) => feel.stop(s),
    shake: (a) => feel.shake(a),
    solidAt: world.solidAt,
    strikeBreakables: () => {},
    mods: () => mods,
  });
  const cut: number[] = [];
  let wards = 0;
  fx = new TreeEffects(body, pc, {
    mods: () => mods,
    sfx: (n) => void sfx.push(n),
    burst: () => {},
    emit: () => {},
    stop: (s) => feel.stop(s),
    shake: () => {},
    heal: () => false,
    ward: () => (wards < 1 ? (wards++, true) : false),
    cutCooldowns: (s) => void cut.push(s),
    playerActive: () => true,
  });
  skills.tree = fx;
  const registry = new FoeRegistry(FEILHEIM_FOES);
  let pressed = new Set<Action>();
  const input = { isDown: () => false, wasPressed: (a: Action) => pressed.has(a) };
  const rig = {
    body,
    pc,
    combat,
    skills,
    fx,
    world,
    foes,
    sfx,
    cut,
    setRanks(r: Record<string, number>) {
      mods = computeMods({ relics: [], lean: CLASS_LEANS[cls], ranks: r, windBlessing: false });
    },
    spawn(kind: 'skeleton' | 'crow' | 'guardian' | 'dummy', x: number): Foe {
      const f = registry.spawn(kind, x, FLOOR_Y, { tileSize: T, flags: {}, rng: createRng(7) })!;
      if (kind === 'skeleton') f.state = 'patrol';
      if (kind === 'guardian') f.state = 'idle';
      foes.push(f);
      return f;
    },
    /** One frame in Game's order; foes stand still unless `foesMove`. */
    frame(press: Action[] = [], foesMove = false) {
      pressed = new Set(press);
      pc.tickTimers(DT);
      combat.tickTimers(DT, DT);
      pc.stepMovement(DT, map, input, 0, false, false, combat.hurtT > 0, false);
      if (pc.advanceSwing(DT)) {
        combat.resolveBlade(foes, world, -1e4, 1e4);
        pc.finishSwingIfDone();
      }
      if (pc.advanceSkill(DT)) {
        skills.resolve(foes, world, -1e4, 1e4);
        pc.finishSkillIfDone();
      }
      skills.update(DT, foes, world, -1e4, 1e4);
      if (foesMove) for (const f of foes) if (!f.gone) f.update(DT, world);
      fx.update(DT, foes, world, -1e4, 1e4, combat.hurtBox());
    },
    run(seconds: number, press: Action[] = []) {
      for (let i = 0; i < Math.round(seconds / DT); i++) rig.frame(press);
    },
  };
  return rig;
}

/** Mashes the blade at a standing skeleton until it falls; returns the swings that landed and their chain numbers. */
function hitsToKill(ranks: Record<string, number>): { hits: number; chain: number[] } {
  const rig = makeRig(ranks);
  const skel = rig.spawn('skeleton', rig.body.x + rig.body.w / 2 + 14);
  const chain: number[] = [];
  let hits = 0;
  for (let i = 0; i < 600 && !skel.dead; i++) {
    const hp = skel.hp;
    rig.frame(['attack']);
    if (skel.hp < hp) {
      hits++;
      chain.push(rig.pc.atk?.n ?? 0);
    }
  }
  assert.ok(skel.dead, 'the skeleton falls');
  return { hits, chain };
}

test('Keen Edge I takes a skeleton from three cuts to two (the chain’s second cut deals 2)', () => {
  assert.equal(hitsToKill({}).hits, 3);
  const ke = hitsToKill({ 'keen-edge': 1 });
  assert.equal(ke.hits, 2);
  assert.deepEqual(ke.chain, [1, 2]);
});

test('the Third Cut makes the chain three cuts: 1, 2, 3, then 1 again', () => {
  const rig = makeRig({ 'keen-edge': 1, 'third-cut': 1 });
  const dummy = rig.spawn('dummy', rig.body.x + rig.body.w / 2 + 14);
  const seen: number[] = [];
  for (let i = 0; i < 90; i++) {
    rig.frame(['attack']);
    const n = rig.pc.atk?.n;
    if (n && seen[seen.length - 1] !== n) seen.push(n);
  }
  assert.deepEqual(seen.slice(0, 4), [1, 2, 3, 1]);
  assert.ok(dummy);
});

test('Burn: two ticks of 1 a second apart through hit(); reapplied it starts over and never stacks', () => {
  const rig = makeRig({ scorch: 1 });
  const skel = rig.spawn('skeleton', 400);
  rig.fx.ignite(skel);
  rig.fx.ignite(skel);
  assert.equal(rig.fx.burns.size, 1);
  rig.run(0.5);
  assert.equal(skel.hp, 3, 'no tick before a second');
  rig.run(0.55);
  assert.equal(skel.hp, 2);
  rig.run(1);
  assert.equal(skel.hp, 1);
  rig.run(2);
  assert.equal(skel.hp, 1, 'two ticks only');
  assert.equal(rig.fx.burns.size, 0);
  // Wildfire burns three ticks.
  const wild = makeRig({ wildfire: 1 });
  const g = wild.spawn('guardian', 400);
  const hp0 = g.hp;
  wild.fx.ignite(g);
  wild.run(3.2);
  assert.equal(hp0 - g.hp, TREE_FX.burn.wildfireTicks, 'bosses burn too');
});

test('Scorch: an Ember Bolt hit sets the foe burning', () => {
  const rig = makeRig({ scorch: 1 }, 'ember');
  const skel = rig.spawn('skeleton', 400);
  rig.fx.emberHit(skel);
  assert.ok(rig.fx.burns.has(skel));
  const plain = makeRig({}, 'ember');
  const s2 = plain.spawn('skeleton', 400);
  plain.fx.emberHit(s2);
  assert.equal(plain.fx.burns.size, 0);
});

test('Opening Strike: +1 on an Exposed (stunned or thrown) foe, never above the boss cap', () => {
  const rig = makeRig({ 'opening-strike': 1 });
  const skel = rig.spawn('skeleton', 400);
  const a = { t: 0.08, dir: 1, hit: new Set<object>(), struck: false, n: 1 };
  assert.equal(rig.fx.bladeDamage(skel, a), 1);
  skel.stunT = 1;
  assert.ok(rig.fx.isExposed(skel));
  assert.equal(rig.fx.bladeDamage(skel, a), 2);
  assert.equal(rig.fx.extraStop(skel), TREE_FX.openingStrike.hitstop);
  skel.stunT = 0;
  rig.fx.thrown(skel);
  assert.ok(rig.fx.isExposed(skel));
  rig.run(TREE_FX.exposed.thrown + 0.05);
  assert.ok(!rig.fx.isExposed(skel));
  // A stunned boss is not Exposed by its stun.
  const g = rig.spawn('guardian', 500);
  g.stunT = 1;
  assert.ok(!rig.fx.isExposed(g));
});

test('Duelist’s Oath: Edge builds on rhythmic hits, adds +1 at three, and a blow that gets through loses it', () => {
  const rig = makeRig({ 'duelists-oath': 1 });
  const dummy = rig.spawn('dummy', 400);
  const swing = () => ({ t: 0.08, dir: 1, hit: new Set<object>(), struck: false, n: 1 });
  const dmg: number[] = [];
  for (let i = 0; i < 5; i++) {
    const a = swing();
    dmg.push(rig.fx.bladeDamage(dummy, a));
    rig.fx.bladeLanded(dummy, a, false);
    rig.run(0.3);
  }
  assert.deepEqual(dmg, [1, 1, 1, 2, 2]);
  rig.fx.hurt();
  assert.equal(rig.fx.edge, 0);
  // Too slow: Edge runs out after its window.
  rig.fx.bladeLanded(dummy, swing(), false);
  rig.run(TREE_FX.edge.window + 0.1);
  assert.equal(rig.fx.edge, 0);
});

test('Close Call: a blow inside a dash’s shield cuts the cooldowns and Exposes the foes, once per dash', () => {
  const rig = makeRig({ 'phantom-step': 1, 'close-call': 1 });
  const skel = rig.spawn('skeleton', 300);
  rig.frame(['dash']);
  assert.ok(rig.pc.dashShield > 0);
  const hp = rig.combat.hp;
  rig.combat.hurtPlayer(1, 300);
  assert.equal(rig.combat.hp, hp, 'the shield still takes the blow');
  assert.deepEqual(rig.cut, [TREE_FX.closeCall.cooldownCut]);
  assert.ok(rig.fx.isExposed(skel));
  rig.combat.hurtPlayer(1, 300);
  assert.equal(rig.cut.length, 1, 'once per dash');
});

test('Ward Riposte: a ward heart taking a blow sends a pulse that hits and stuns foes beside you, once a second', () => {
  const rig = makeRig({ 'ward-riposte': 1 }, 'bulwark');
  const skel = rig.spawn('skeleton', rig.body.x + rig.body.w / 2 + 20);
  rig.combat.ward = 1;
  rig.combat.hurtPlayer(1, skel.x);
  assert.equal(rig.combat.ward, 0);
  assert.equal(skel.hp, 2);
  assert.ok(skel.stunT >= TREE_FX.wardRiposte.stun - 1e-9);
});

test('Last Stand: the blow that would take the last heart leaves one, once until a shrine or a level-up', () => {
  const rig = makeRig({ 'last-stand': 1 }, 'bulwark');
  const skel = rig.spawn('skeleton', rig.body.x + 30);
  rig.combat.hp = 1;
  rig.combat.hurtPlayer(1, skel.x);
  assert.equal(rig.combat.hp, 1);
  assert.ok(!rig.combat.dying);
  assert.ok(skel.stunT >= TREE_FX.lastStand.stun - 1e-9);
  assert.ok(rig.sfx.includes('bell'));
  assert.ok(!rig.fx.lastStandReady);
  rig.combat.inv = 0;
  rig.combat.hurtT = 0;
  rig.combat.hurtPlayer(1, skel.x);
  assert.equal(rig.combat.hp, 0, 'spent');
  rig.fx.recharge();
  assert.ok(rig.fx.lastStandReady);
  // Without the keystone a last heart is lost as before.
  const plain = makeRig({}, 'bulwark');
  plain.combat.hp = 1;
  plain.combat.hurtPlayer(1, plain.body.x + 30);
  assert.equal(plain.combat.hp, 0);
});

test('Stout Heart raises the maximum hearts; the boss cap holds every tree bonus to 3 a hit', () => {
  const rig = makeRig({ 'stout-heart': 2 }, 'bulwark');
  assert.equal(rig.combat.hp, PLAYER_HEALTH.baseMaxHearts + 1 + 2);
  const capped = makeRig({ 'keen-edge': 2, 'third-cut': 1, 'opening-strike': 1 });
  const g = capped.spawn('guardian', 400);
  // Bosses are never thrown or Exposed by a stun; a Close Call Exposes them.
  capped.fx.thrown(g);
  assert.ok(!capped.fx.isExposed(g));
  capped.fx.expose(g, 1);
  const a = { t: 0.08, dir: 1, hit: new Set<object>(), struck: false, n: 3 };
  assert.equal(capped.fx.bladeDamage(g, a), 4, 'before the cap');
  const hp0 = g.hp;
  strike(g, capped.fx.bladeDamage(g, a), 1, capped.world);
  assert.equal(hp0 - g.hp, 3);
});
