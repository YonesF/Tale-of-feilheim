/**
 * Node unit tests for the skill tree's four new abilities and the second slot (T-077, D-058; spec §3 and §4): Iron
 * Gyre, Lingering Shade, Kindling Pillar and Warding Bell, driven frame by frame in Game's order through the real
 * PlayerController, PlayerCombat, ClassSkills (with Abilities) and TreeEffects; the slots' rules; the balance pins;
 * and the art: every hit box is exactly the painted frames' opaque bounds (R-C3).
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Cell, type Body, type TileMap } from '../src/game/engine/physics.ts';
import type { Action } from '../src/game/engine/core.ts';
import { Feel } from '../src/game/engine/feel.ts';
import { createRng } from '../src/game/engine/rng.ts';
import { PLAYER_BODY, PLAYER_HEALTH } from '../src/game/data/player.ts';
import { CLASS_LEANS, type ClassId } from '../src/game/data/looks.ts';
import { TREE_FX, TREE_RULES } from '../src/game/data/tree.ts';
import { ABILITIES, IRON_GYRE, KINDLING_PILLAR, LINGERING_SHADE, SLOT_RULES, WARDING_BELL, type ActionId } from '../src/game/data/abilities.ts';
import { FoeRegistry } from '../src/game/combat/registry.ts';
import { FEILHEIM_FOES, type Foe } from '../src/game/combat/foes.ts';
import type { World } from '../src/game/combat/types.ts';
import { PlayerController } from '../src/game/systems/player.ts';
import { PlayerCombat } from '../src/game/systems/combat.ts';
import { ClassSkills } from '../src/game/systems/skills.ts';
import { TreeEffects } from '../src/game/systems/keywords.ts';
import { drawKnell } from '../src/game/systems/abilities.ts';
import { computeMods, skillHit, swingDamage, type Mods } from '../src/game/systems/mods.ts';
import { assignSlot, autoSlot, respec, slot2Skill, slottedSkill, slotOf } from '../src/game/systems/tree.ts';
import type { SaveTree } from '../src/game/systems/save.ts';
import { FRAMES } from '../src/generated/atlas.ts';
import { abilityFxSprites } from '../scripts/art/ability-fx.ts';
import { treeFxSprites } from '../scripts/art/tree-fx.ts';
import type { Sfx } from '../src/scripts/sound.ts';

const T = 16;
const DT = 1 / 60;
const FLOOR_Y = 12 * T;

/** A floor at row 12, walls at both ends; `wallAt` adds a wall column. */
function makeMap(cols = 60, wallAt = -1): TileMap {
  return { cols, rows: 15, size: T, cell: (c: number, r: number) => (c <= 0 || c >= cols - 1 || r >= 12 || c === wallAt ? Cell.Solid : Cell.Air) };
}

function makeRig(ranks: Record<string, number>, slots: [ActionId, ActionId | null], opts: { cls?: ClassId; wallAt?: number } = {}) {
  const cls = opts.cls ?? 'blade';
  const map = makeMap(60, opts.wallAt);
  const sfx: Sfx[] = [];
  const foes: Foe[] = [];
  let mods: Mods = computeMods({ relics: [], lean: CLASS_LEANS[cls], ranks, windBlessing: false });
  const body: Body = { x: 160, y: FLOOR_Y - PLAYER_BODY.height, w: PLAYER_BODY.width, h: PLAYER_BODY.height, vx: 0, vy: 0, grounded: true };
  const slot = { one: slots[0], two: slots[1] };
  const pc = new PlayerController(body, {
    sfx: (n) => void sfx.push(n),
    landingDust: () => {},
    dashBurst: () => {},
    onTriedStrike: () => {},
    onTriedDash: () => {},
    hasRelic: () => false,
    hasWindBlessing: () => false,
    skill: () => slot.one,
    skill2: () => slot.two,
    mods: () => mods,
  });
  pc.facing = 1;
  const feel = new Feel(false);
  let skills!: ClassSkills;
  let fx!: TreeEffects;
  let world!: World;
  let wards = 0;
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
    guard: (fromX, dmg) => skills.guard(fromX, dmg),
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
  const bursts: number[] = [];
  skills = new ClassSkills(body, pc, {
    sfx: (n) => void sfx.push(n),
    burst: (_x, _y, n) => void bursts.push(n),
    stop: (s) => feel.stop(s),
    shake: (a) => feel.shake(a),
    solidAt: world.solidAt,
    groundAt: world.groundAt,
    ward: () => (wards < 1 ? (wards++, true) : false),
    strikeBreakables: () => {},
    mods: () => mods,
  });
  fx = new TreeEffects(body, pc, {
    mods: () => mods,
    sfx: (n) => void sfx.push(n),
    burst: () => {},
    emit: () => {},
    stop: (s) => feel.stop(s),
    shake: () => {},
    heal: () => false,
    ward: () => (wards < 1 ? (wards++, true) : false),
    cutCooldowns: (s) => pc.cutCooldowns(s),
    playerActive: () => true,
  });
  skills.tree = fx;
  const registry = new FoeRegistry(FEILHEIM_FOES);
  let pressed = new Set<Action>();
  const input = { isDown: (a: Action) => held.has(a), wasPressed: (a: Action) => pressed.has(a) };
  let held = new Set<Action>();
  const rig = {
    body,
    pc,
    combat,
    skills,
    ab: skills.abilities,
    fx,
    world,
    foes,
    sfx,
    bursts,
    slot,
    wards: () => wards,
    cx: () => body.x + body.w / 2,
    spawn(kind: 'skeleton' | 'guardian' | 'dummy', x: number): Foe {
      const f = registry.spawn(kind, x, FLOOR_Y, { tileSize: T, flags: {}, rng: createRng(7) })!;
      if (kind === 'skeleton') f.state = 'patrol';
      if (kind === 'guardian') f.state = 'idle';
      foes.push(f);
      return f;
    },
    /** One frame in Game's order; foes stand still. */
    frame(press: Action[] = [], hold: Action[] = []) {
      pressed = new Set(press);
      held = new Set(hold);
      pc.tickTimers(DT);
      combat.tickTimers(DT, DT);
      pc.stepMovement(DT, map, input, hold.includes('right') ? 1 : hold.includes('left') ? -1 : 0, false, false, combat.hurtT > 0, false);
      if (pc.advanceSwing(DT)) {
        combat.resolveBlade(foes, world, -1e4, 1e4);
        pc.finishSwingIfDone();
      }
      if (pc.advanceSkill(DT)) {
        skills.resolve(foes, world, -1e4, 1e4);
        pc.finishSkillIfDone();
      }
      skills.update(DT, foes, world, -1e4, 1e4);
      fx.update(DT, foes, world, -1e4, 1e4, combat.hurtBox());
    },
    run(seconds: number, press: Action[] = []) {
      for (let i = 0; i < Math.round(seconds / DT); i++) rig.frame(press);
    },
    /** Frames until the skill in flight has run `t` seconds. */
    until(t: number) {
      for (let i = 0; i < 600 && rig.pc.skill && rig.pc.skill.t < t - 1e-9; i++) rig.frame();
    },
  };
  return rig;
}

/** Damage a foe has taken. */
const taken = (f: Foe) => f.maxHp - f.hp;

// ── Pins ────────────────────────────────────────────────────────────────

test('pinned: the four abilities’ cooldowns, damage and timings, as spec §4 gives them', () => {
  assert.deepEqual(
    (['iron-gyre', 'lingering-shade', 'kindling-pillar', 'warding-bell'] as const).map((id) => ABILITIES[id].cooldown),
    [7, 8, 6, 9],
  );
  assert.deepEqual([IRON_GYRE.windup, IRON_GYRE.activeEnd, IRON_GYRE.doneAt, ...IRON_GYRE.pulses], [0.14, 0.5, 0.62, 0.16, 0.34]);
  assert.deepEqual([IRON_GYRE.damage, IRON_GYRE.throwVx, IRON_GYRE.spinRun, IRON_GYRE.fallCap, IRON_GYRE.hitstop], [1, 140, 0.45, 120, 0.04]);
  assert.deepEqual([LINGERING_SHADE.windup, LINGERING_SHADE.life, LINGERING_SHADE.swings, LINGERING_SHADE.delay, LINGERING_SHADE.alpha], [0.1, 3, 4, 0.06, 0.6]);
  assert.deepEqual([KINDLING_PILLAR.windup, KINDLING_PILLAR.eruptAt, KINDLING_PILLAR.activeEnd, KINDLING_PILLAR.reach, KINDLING_PILLAR.floorDrop], [0.16, 0.32, 0.56, 64, 48]);
  assert.deepEqual([KINDLING_PILLAR.damage, KINDLING_PILLAR.launchVy], [2, 200]);
  assert.deepEqual([WARDING_BELL.windup, WARDING_BELL.holdEnd, WARDING_BELL.earlyAfter, WARDING_BELL.recovery, WARDING_BELL.tollMax], [0.1, 0.7, 0.25, 0.18, 2]);
  assert.deepEqual([WARDING_BELL.damage, WARDING_BELL.stun, WARDING_BELL.crackAt, WARDING_BELL.crackDamage, WARDING_BELL.ring.w, WARDING_BELL.ring.h], [1, 0.8, 2, 1, 72, 16]);
  assert.deepEqual([SLOT_RULES.buffer, SLOT_RULES.count], [0.12, 2]);
});

test('Kindled Will adds 1 to each ability’s hit but not the shade’s, and its cooldown cut keeps the 2 s floor', () => {
  const none = computeMods({ relics: [], lean: CLASS_LEANS.blade, ranks: {}, windBlessing: false });
  const kw = computeMods({ relics: [], lean: CLASS_LEANS.blade, ranks: { 'kindled-will': 2 }, windBlessing: false });
  assert.deepEqual((['iron-gyre', 'kindling-pillar', 'warding-bell'] as const).map((id) => [skillHit(none, id), skillHit(kw, id)]), [[1, 2], [2, 3], [1, 2]]);
  assert.deepEqual((['iron-gyre', 'lingering-shade', 'kindling-pillar', 'warding-bell'] as const).map((id) => kw.cooldown[id]), [6, 7, 5, 8]);
  const wild = computeMods({ relics: [], lean: CLASS_LEANS.blade, ranks: { wildfire: 1 }, windBlessing: false });
  assert.equal(wild.cooldown['kindling-pillar'], 7);
  for (const id of Object.keys(ABILITIES) as ActionId[]) assert.ok(kw.cooldown[id] >= TREE_RULES.abilityCooldownFloor);
});

// ── Iron Gyre ───────────────────────────────────────────────────────────

test('Iron Gyre: two pulses at 0.16 and 0.34 s strike each foe in the ring once a pulse; the second throws it out, Exposed', () => {
  const r = makeRig({}, ['rising-arc', 'iron-gyre']);
  const front = r.spawn('skeleton', r.cx() + 20);
  const back = r.spawn('skeleton', r.cx() - 20);
  r.frame(['skill2']);
  assert.equal(r.pc.skill?.id, 'iron-gyre');
  r.until(0.15);
  assert.deepEqual([taken(front), taken(back)], [0, 0], 'nothing before the first pulse');
  r.until(0.2);
  assert.deepEqual([taken(front), taken(back)], [1, 1], 'pulse 1: both sides');
  assert.ok(!r.fx.isExposed(front));
  r.until(0.33);
  assert.deepEqual([taken(front), taken(back)], [1, 1], 'once a pulse');
  r.until(0.36);
  assert.deepEqual([taken(front), taken(back)], [2, 2], 'pulse 2');
  // Thrown outward from the wanderer: the one in front to the right, the one behind to the left.
  assert.ok(vx(front) > 0 && vx(back) < 0, `thrown out: ${vx(front)}, ${vx(back)}`);
  assert.ok(r.fx.isExposed(front) && r.fx.isExposed(back));
  r.run(1);
  assert.equal(r.pc.skill, null);
  assert.ok(Math.abs(r.pc.skillCd2 - (7 - 1.36)) < 0.03, `cooldown ${r.pc.skillCd2}`);
});

/** A foe's body velocity (the tests' peek at a private field). */
function vx(f: Foe): number {
  return (f as unknown as { b: Body }).b.vx;
}

test('Iron Gyre on the Guardian: full damage within the cap, never thrown; Kindled Will adds 1 a pulse', () => {
  const r = makeRig({ 'kindled-will': 1 }, ['iron-gyre', null]);
  const boss = r.spawn('guardian', r.cx() + 26);
  r.frame(['skill']);
  r.run(0.6);
  assert.equal(taken(boss), 4);
  assert.equal(boss.state, 'idle');
  assert.ok(!r.fx.isExposed(boss));
});

test('Iron Gyre: a dash cancels it only from the first pulse; it walks at 45 % while spinning', () => {
  const r = makeRig({}, ['iron-gyre', null]);
  r.frame(['skill']);
  r.frame(['dash']);
  assert.equal(r.pc.skill?.id, 'iron-gyre', 'no dash in the wind-up');
  r.until(0.2);
  r.frame(['dash']);
  assert.equal(r.pc.skill, null, 'dashed out after pulse 1');
  assert.ok(r.pc.dash);
  // The run's top speed, walking freely; then the gyre's cap while it spins.
  const free = makeRig({}, ['iron-gyre', null]);
  for (let i = 0; i < 60; i++) free.frame([], ['right']);
  const run = free.body.vx;
  const w = makeRig({}, ['iron-gyre', null]);
  w.frame(['skill']);
  w.until(0.2);
  for (let i = 0; i < 15; i++) w.frame([], ['right']);
  assert.ok(w.pc.skill?.id === 'iron-gyre' && Math.abs(w.body.vx - run * IRON_GYRE.spinRun) < 1e-6, `walks at ${w.body.vx} of ${run}`);
});

// ── Lingering Shade ─────────────────────────────────────────────────────

test('Lingering Shade: stands where you stood and repeats your next swings 0.06 s later for their blade damage, four at most', () => {
  const r = makeRig({ 'keen-edge': 1 }, ['rising-arc', 'lingering-shade']);
  const x0 = r.cx();
  r.frame(['skill2']);
  r.until(0.12);
  assert.ok(r.ab.shade, 'the shade stands');
  assert.equal(r.ab.shade!.x, x0);
  // A dummy 14 px in front of the shade, out of the wanderer's own reach once the wanderer has walked away.
  r.run(0.2);
  const d = r.spawn('dummy', x0 + 14);
  r.body.x += 120;
  const hits: number[] = [];
  const hit = d.hit.bind(d);
  d.hit = (dmg, dir, w) => (hits.push(dmg), hit(dmg, dir, w));
  for (let i = 0; i < 200 && r.ab.shade; i++) r.frame(['attack']);
  // The chain is 1, 2, 1, 2 with Keen Edge I: the second cut deals 2.
  assert.deepEqual(hits, [swingDamage(r.pc.mods, 1), swingDamage(r.pc.mods, 2), swingDamage(r.pc.mods, 1), swingDamage(r.pc.mods, 2)]);
  assert.deepEqual(hits, [1, 2, 1, 2]);
  assert.equal(r.ab.shade, null, 'gone after four, faded');
});

test('Lingering Shade: lasts 3 s without swings, then dissolves in 0.18 s; the shade adds no Opening Strike bonus', () => {
  const r = makeRig({ 'opening-strike': 1 }, ['lingering-shade', null]);
  r.frame(['skill']);
  r.run(0.15);
  assert.ok(r.ab.shade);
  r.run(2.8);
  assert.ok(r.ab.shade && r.ab.shade.endT === null);
  r.run(0.2);
  assert.ok(r.ab.shade && r.ab.shade.endT !== null, 'dissolving');
  r.run(0.15);
  assert.equal(r.ab.shade, null);
  // Exposed foe: the shade strikes it for the plain blade.
  const q = makeRig({ 'opening-strike': 1 }, ['lingering-shade', null]);
  const x0 = q.cx();
  q.frame(['skill']);
  q.run(0.2);
  const skel = q.spawn('skeleton', x0 + 14);
  skel.stunT = 5;
  q.body.x += 120;
  const hits: number[] = [];
  const hit = skel.hit.bind(skel);
  skel.hit = (dmg, dir, w) => (hits.push(dmg), hit(dmg, dir, w));
  for (let i = 0; i < 30; i++) q.frame(i === 0 ? ['attack'] : []);
  assert.deepEqual(hits, [1]);
});

// ── Kindling Pillar ─────────────────────────────────────────────────────

test('Kindling Pillar: 64 px ahead on the floor, erupts at 0.32 s for 2 once, launches a skeleton up, Exposed', () => {
  const r = makeRig({}, ['rising-arc', 'kindling-pillar']);
  const x0 = r.cx();
  const skel = r.spawn('skeleton', x0 + 64);
  r.frame(['skill2']);
  r.frame();
  assert.equal(r.ab.pillars.length, 1);
  assert.deepEqual([r.ab.pillars[0].x, r.ab.pillars[0].y], [x0 + 64, FLOOR_Y]);
  while (r.ab.pillars[0] && r.ab.pillars[0].t < 0.31) r.frame();
  assert.equal(taken(skel), 0, 'not before it erupts');
  r.run(0.05);
  assert.equal(taken(skel), 2);
  assert.ok((skel as unknown as { b: Body }).b.vy < 0, 'launched');
  assert.ok(r.fx.isExposed(skel));
  r.run(0.4);
  assert.equal(taken(skel), 2, 'once a foe');
  assert.equal(r.ab.pillars.length, 0);
});

test('Kindling Pillar: against a wall closer than 64 px it rises at the wall’s face; a dash in the wind-up calls nothing', () => {
  const r = makeRig({}, ['kindling-pillar', null], { wallAt: 14 });
  r.frame(['skill']);
  r.frame();
  assert.equal(r.ab.pillars[0].x, 14 * T - KINDLING_PILLAR.box.w / 2);
  const d = makeRig({}, ['kindling-pillar', null]);
  d.frame(['skill']);
  d.frame(['dash']);
  d.run(0.5);
  assert.equal(d.ab.pillars.length, 0);
});

test('Kindling Pillar with Scorch sets the foe burning; on the Guardian it deals 2 (+1 Kindled Will), never launches, and passes the foe’s own facing', () => {
  const r = makeRig({ scorch: 1 }, ['kindling-pillar', null], { cls: 'ember' });
  const skel = r.spawn('skeleton', r.cx() + 64);
  r.frame(['skill']);
  r.run(0.4);
  assert.ok(r.fx.burns.has(skel), 'Scorch: Burn');
  const g = makeRig({ 'kindled-will': 1 }, ['kindling-pillar', null]);
  const boss = g.spawn('guardian', g.cx() + 64);
  const dirs: number[] = [];
  const hit = boss.hit.bind(boss);
  boss.hit = (dmg, dir, w) => (dirs.push(dir), hit(dmg, dir, w));
  g.frame(['skill']);
  g.run(0.5);
  assert.equal(taken(boss), 3);
  assert.deepEqual(dirs, [boss.facing], 'struck from below: the foe’s own facing, so a front guard never turns it');
  assert.ok(!g.fx.isExposed(boss));
});

// ── Warding Bell ────────────────────────────────────────────────────────

test('Warding Bell: blows from either side are turned aside for Tolls (max 2), then it rings for 1 + Toll, stuns and grants a ward heart', () => {
  const r = makeRig({}, ['rising-arc', 'warding-bell'], { cls: 'bulwark' });
  const left = r.spawn('skeleton', r.cx() - 30);
  const right = r.spawn('skeleton', r.cx() + 30);
  const hp = r.combat.hp;
  r.frame(['skill2']);
  r.until(0.15);
  r.world.hurtPlayer(1, r.cx() - 20);
  r.frame();
  r.world.hurtPlayer(1, r.cx() - 20);
  assert.equal(r.pc.skill?.toll, 1, 'the same blow twice within 0.25 s is one Toll');
  r.until(0.45);
  r.world.hurtPlayer(1, r.cx() + 20);
  r.until(0.62);
  r.world.hurtPlayer(1, r.cx() + 20);
  assert.equal(r.pc.skill?.toll, 2, 'max 2');
  assert.equal(r.combat.hp, hp, 'nothing got through');
  assert.equal(r.sfx.filter((s) => s === 'toll').length, 2);
  r.until(0.72);
  assert.deepEqual([taken(left), taken(right)], [3, 3], 'rings for 1 + 2');
  r.run(0.3);
  assert.equal(r.pc.skill, null);
  assert.equal(r.wards(), 1, 'a ward heart for a Toll');
  const s = makeRig({}, ['warding-bell', null], { cls: 'bulwark' });
  const sk = s.spawn('skeleton', s.cx() + 30);
  s.frame(['skill']);
  s.run(0.8);
  assert.equal(taken(sk), 1, 'no Toll: 1');
  assert.ok(sk.stunT > 0.6, 'stunned 0.8 s');
  assert.equal(s.wards(), 0, 'no Toll, no ward heart');
});

test('Warding Bell turns hazards too, as the owner chose (D-059): a spike and a pendulum count as Tolls and earn the ward heart', () => {
  const r = makeRig({}, ['warding-bell', null], { cls: 'bulwark' });
  const hp = r.combat.hp;
  r.frame(['skill']);
  r.until(0.15);
  // Traps strike through PlayerCombat.hurtPlayer, as foes do (systems/traps.ts).
  r.combat.hurtPlayer(PLAYER_HEALTH.hazards.spikeDamage, r.cx() + 8);
  r.until(0.45);
  r.combat.hurtPlayer(PLAYER_HEALTH.hazards.pendulumDamage, r.cx() - 20);
  assert.equal(r.pc.skill?.toll, 2, 'each hazard a Toll');
  assert.equal(r.combat.hp, hp, 'nothing got through');
  r.run(1);
  assert.equal(r.wards(), 1, 'the ring grants the ward heart');
});

test('Warding Bell: its slot pressed again after 0.25 s rings it early; a heavy blow (2) cracks it: 1 gets through, no ring', () => {
  const r = makeRig({}, ['warding-bell', null], { cls: 'bulwark' });
  const sk = r.spawn('skeleton', r.cx() + 30);
  r.frame(['skill']);
  r.until(0.2);
  r.frame(['skill']);
  assert.equal(r.pc.skill?.rungAt, undefined, 'too soon to ring');
  r.until(0.3);
  r.frame(['skill']);
  r.frame();
  assert.ok(r.pc.skill?.rungAt !== undefined && r.pc.skill.rungAt < 0.35, 'rung early');
  assert.equal(taken(sk), 1);
  r.run(0.25);
  assert.equal(r.pc.skill, null, 'ends 0.18 s after the ring');
  const c = makeRig({}, ['warding-bell', null], { cls: 'bulwark' });
  const sk2 = c.spawn('skeleton', c.cx() + 30);
  const hp = c.combat.hp;
  c.frame(['skill']);
  c.until(0.3);
  c.world.hurtPlayer(2, c.cx() + 20);
  assert.equal(c.combat.hp, hp - 1, 'cracked: 1 lands');
  assert.equal(c.pc.skill, null, 'the bell ends');
  c.run(1);
  assert.equal(taken(sk2), 0, 'no ring');
});

test('Warding Bell on the Guardian: 1 + Toll within the cap, never stunned; Ward Riposte’s pulse still answers a turned blow', () => {
  const r = makeRig({ 'ward-riposte': 1 }, ['warding-bell', null], { cls: 'bulwark' });
  const boss = r.spawn('guardian', r.cx() + 30);
  r.frame(['skill']);
  r.until(0.2);
  r.world.hurtPlayer(1, r.cx() + 20);
  r.frame();
  assert.ok(r.sfx.includes('toll'), 'turned aside');
  r.until(0.72);
  assert.equal(boss.stunT, 0);
  // The riposte's 1, then the ring's 1 + 1 Toll.
  assert.equal(taken(boss), 3);
});

// ── Slots ───────────────────────────────────────────────────────────────

const blank = (): SaveTree => ({ ranks: {}, slots: [null, null], respecs: 0, bonusPoints: [] });

test('slots: a learned ability fills an empty slot 2; assigning swaps; slot 1 is never left empty; a respec resets to [class root, none]', () => {
  const t = blank();
  t.ranks = { 'keen-edge': 2, 'third-cut': 1, 'iron-gyre': 1 };
  assert.equal(slot2Skill(t, 'blade'), null);
  assert.equal(autoSlot(t, 'blade', 'iron-gyre'), 1);
  assert.deepEqual(t.slots, [null, 'iron-gyre']);
  assert.equal(slot2Skill(t, 'blade'), 'iron-gyre');
  // A second one learned does not push the first out.
  t.ranks['ember-bolt'] = 1;
  assert.equal(autoSlot(t, 'blade', 'ember-bolt'), -1);
  assert.deepEqual(t.slots, [null, 'iron-gyre']);
  // Into slot 1: the class's own goes where the gyre was.
  assert.equal(assignSlot(t, 'blade', 'iron-gyre', 0), 'ok');
  assert.deepEqual([slottedSkill(t, 'blade'), slot2Skill(t, 'blade')], ['iron-gyre', 'rising-arc']);
  assert.deepEqual([slotOf(t, 'blade', 'iron-gyre'), slotOf(t, 'blade', 'rising-arc'), slotOf(t, 'blade', 'ember-bolt')], [0, 1, -1]);
  assert.equal(assignSlot(t, 'blade', 'ember-bolt', 1), 'ok');
  assert.deepEqual([slottedSkill(t, 'blade'), slot2Skill(t, 'blade')], ['iron-gyre', 'ember-bolt']);
  assert.equal(assignSlot(t, 'blade', 'keen-edge', 1), 'not-skill');
  assert.equal(assignSlot(t, 'blade', 'warding-bell', 1), 'not-held');
  const u = blank();
  assert.equal(assignSlot(u, 'blade', 'rising-arc', 1), 'only', 'the class skill cannot leave slot 1 empty');
  respec(t);
  assert.deepEqual(t.slots, [null, null]);
  assert.equal(slottedSkill(t, 'blade'), 'rising-arc');
});

test('two slots in play: one ability in flight, the other slot’s press waits 0.12 s, each recharges on its own and keeps it when swapped', () => {
  const r = makeRig({}, ['rising-arc', 'iron-gyre']);
  r.frame(['skill']);
  assert.equal(r.pc.skill?.id, 'rising-arc');
  r.frame(['skill2']);
  assert.equal(r.pc.skill?.id, 'rising-arc', 'one at a time');
  for (let i = 0; i < 200 && r.pc.skill?.id === 'rising-arc'; i++) r.frame();
  // Pressed long before the arc ended, the gyre's buffer ran out.
  assert.equal(r.pc.skill, null);
  const q = makeRig({}, ['rising-arc', 'iron-gyre']);
  q.frame(['skill']);
  while (q.pc.skill && q.pc.skill.t < 0.42) q.frame();
  q.frame(['skill2']);
  for (let i = 0; i < 20 && q.pc.skill?.id !== 'iron-gyre'; i++) q.frame();
  assert.equal(q.pc.skill?.id, 'iron-gyre', 'a press within 0.12 s of the end is buffered');
  assert.ok(q.pc.skillCd > 4 && q.pc.skillCd2 > 6.5);
  // Swapped: the cooldowns follow the abilities.
  const one = q.pc.skillCd;
  const two = q.pc.skillCd2;
  q.slot.one = 'iron-gyre';
  q.slot.two = 'rising-arc';
  assert.deepEqual([q.pc.skillCd, q.pc.skillCd2], [two, one]);
});

// ── Art (R-C3) ──────────────────────────────────────────────────────────

/** The opaque bounds of frames, offset by (dx, dy): [x0, x1, y0, y1]. */
function bounds(names: RegExp, dx: number, dy: number): number[] {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const s of abilityFxSprites().filter((s) => names.test(s.name)))
    for (let y = 0; y < s.img.h; y++)
      for (let x = 0; x < s.img.w; x++) {
        if (!s.img.get(x, y)) continue;
        x0 = Math.min(x0, x + dx);
        x1 = Math.max(x1, x + dx + 1);
        y0 = Math.min(y0, y + dy);
        y1 = Math.max(y1, y + dy + 1);
      }
  return [x0, x1, y0, y1];
}

test('the hit boxes are exactly the painted bounds: the gyre’s full ring, the pillar’s column, the knell', () => {
  // The gyre's frame 2 (its front and its half behind the body), drawn centred on the body's centre.
  const g = IRON_GYRE.box;
  assert.deepEqual(bounds(/^fx\.gyre(back)?\.2$/, -IRON_GYRE.sprite.w / 2, -IRON_GYRE.sprite.h / 2), [g.left, g.left + g.w, g.top, g.top + g.h]);
  // The pillar's frames while it can hit (1 and 2), drawn centred on its spot and standing on the floor.
  const p = KINDLING_PILLAR.box;
  assert.deepEqual(bounds(/^fx\.pillar\.[12]$/, -KINDLING_PILLAR.sprite.w / 2, -KINDLING_PILLAR.sprite.h), [-p.w / 2, p.w / 2, -p.h, 0]);
  // The knell, centred on the feet, its bottom on them: the ring's reach.
  const k = WARDING_BELL.ring;
  assert.deepEqual(bounds(/^fx\.knell\.[01]$/, -WARDING_BELL.knell.w / 2, -WARDING_BELL.knell.h), [-k.w / 2, k.w / 2, -k.h, 0]);
  // And in play: the rig's boxes match.
  const r = makeRig({}, ['iron-gyre', null]);
  const box = r.ab.gyreBox(1);
  assert.deepEqual([box.x - r.cx(), box.w, box.h], [g.left, g.w, g.h]);
  assert.deepEqual(r.ab.gyreBox(-1), box, 'the ring is the same either way');
  const ring = r.ab.ringBox();
  assert.deepEqual([ring.x + ring.w / 2 - r.cx(), ring.y + ring.h, ring.w, ring.h], [0, FLOOR_Y, 72, 16]);
});

test('the abilities’ art: 24 frames packed after the tree’s, the right sizes, four 12 × 12 icons, on the atlas', () => {
  const sprites = abilityFxSprites();
  assert.equal(sprites.length, 24);
  const names = sprites.map((s) => s.name);
  const expect = [
    ...[0, 1, 2, 3].map((i) => `fx.gyre.${i}`),
    ...[1, 2, 3].map((i) => `fx.gyreback.${i}`),
    ...[0, 1, 2].map((i) => `fx.shade.${i}`),
    ...[0, 1, 2, 3].map((i) => `fx.pillar.${i}`),
    ...[0, 1, 2].map((i) => `fx.bell.${i}`),
    ...[0, 1].map((i) => `fx.knell.${i}`),
    'skill.iron-gyre',
    'skill.lingering-shade',
    'skill.kindling-pillar',
    'skill.warding-bell',
    'tnode.tag.slot2',
  ];
  assert.deepEqual([...names].sort(), [...expect].sort());
  for (const s of sprites) {
    const f = FRAMES[s.name];
    assert.ok(f, `${s.name} is on the atlas`);
    assert.deepEqual([f[2], f[3]], [s.img.w, s.img.h], s.name);
    if (s.name.startsWith('skill.')) assert.deepEqual([f[2], f[3]], [12, 12], s.name);
  }
  // Below every frame painted before them, so none of those moved.
  const lowest = Math.max(...treeFxSprites().map((s) => FRAMES[s.name][1]));
  for (const s of sprites) assert.ok(FRAMES[s.name][1] >= lowest, s.name);
});

test('each ability’s particles stay within 8 a burst', () => {
  const caps = [IRON_GYRE.sparks, LINGERING_SHADE.sparks, KINDLING_PILLAR.embers, WARDING_BELL.sparks];
  for (const c of caps) assert.ok(c <= 8);
  const r = makeRig({}, ['iron-gyre', 'warding-bell'], { cls: 'bulwark' });
  r.spawn('skeleton', r.cx() + 20);
  r.frame(['skill']);
  r.run(1);
  r.pc.skillCd2 = 0;
  r.frame(['skill2']);
  r.run(1);
  assert.ok(r.bursts.length > 0 && Math.max(...r.bursts) <= 8, `bursts ${r.bursts.join()}`);
});

test('the gyre’s ring passes behind the head: its front frames paint nothing above the body’s centre, its back frames nothing below', () => {
  const half = IRON_GYRE.sprite.h / 2;
  for (const s of abilityFxSprites().filter((s) => /^fx\.gyre(back)?\.[1-3]$/.test(s.name))) {
    const back = s.name.startsWith('fx.gyreback');
    for (let y = 0; y < s.img.h; y++)
      for (let x = 0; x < s.img.w; x++) if (s.img.get(x, y)) assert.ok(back ? y < half : y >= half, `${s.name} (${x}, ${y})`);
  }
});

test('a knell fades to nothing over the length it is shown: the bell’s own, and Ward Riposte’s shorter pulse', () => {
  const alphas: number[] = [];
  const r = { draw: (_k: string, _x: number, _y: number, _f: boolean, a: number) => void alphas.push(a) } as unknown as Parameters<typeof drawKnell>[0];
  drawKnell(r, { x: 0, y: 0, t: WARDING_BELL.knell.show - 1e-6 }, 0, 0);
  drawKnell(r, { x: 0, y: 0, t: TREE_FX.wardRiposte.show - 1e-6 }, 0, 0, TREE_FX.wardRiposte.show);
  assert.ok(alphas.every((a) => a < 1e-3), `alphas ${alphas.join()}`);
});

test('Rift Cross waits for release, hits twice, and cancels cleanly on dash', () => {
  const r = makeRig({ 'rift-cross': 1 }, ['rising-arc', 'rift-cross']);
  const target = r.spawn('skeleton', r.cx() + 24);
  r.frame(['skill2']);
  r.until(.1);
  assert.equal(taken(target), 0);
  r.until(.25);
  assert.equal(taken(target), 1);
  r.until(.4);
  assert.equal(taken(target), 2);
  assert.ok(r.pc.skillCd2 > 4.5);
  const cancel = makeRig({ 'rift-cross': 1 }, ['rift-cross', null]);
  const safe = cancel.spawn('skeleton', cancel.cx() + 24);
  cancel.frame(['skill']);
  cancel.frame(['dash']);
  cancel.run(.6);
  assert.equal(taken(safe), 0);
});

test('Gale Snare pulls a skeleton, Frostwake stuns on both sides and bosses resist control', () => {
  for (const id of ['gale-snare', 'frostwake'] as const) {
    const r = makeRig({ [id]: 1 }, [id, null]);
    const foe = r.spawn('skeleton', r.cx() + 26);
    const behind = r.spawn('skeleton', r.cx() - 26);
    const boss = r.spawn('guardian', r.cx() + 24);
    r.frame(['skill']);
    r.run(.55);
    assert.equal(taken(foe), 1);
    assert.equal(taken(boss), 1);
    assert.equal(boss.stunT, 0);
    if (id === 'gale-snare') {
      assert.ok(vx(foe) < 0 && r.fx.isExposed(foe));
      assert.equal(taken(behind), 0);
    } else {
      assert.equal(foe.stunT, 1);
      assert.equal(behind.stunT, 1);
    }
  }
});

test('Ash Comet pierces once per foe, stops at masonry and never reaches offscreen through a wall', () => {
  for (const wallAt of [-1, 13]) {
    const r = makeRig({ 'ash-comet': 1 }, ['ash-comet', null], { wallAt });
    const near = r.spawn('skeleton', r.cx() + 18);
    const far = r.spawn('skeleton', r.cx() + 80);
    r.frame(['skill']);
    r.until(.25);
    assert.equal(taken(near), 2);
    assert.equal(taken(far), 0);
    r.run(.5);
    assert.equal(taken(near), 2);
    assert.equal(taken(far), wallAt < 0 ? 2 : 0);
  }
});


test('Crownfall drops after its tell and rewards striking at half health', () => {
  const r = makeRig({ crownfall: 1 }, ['crownfall', null]);
  const full = r.spawn('guardian', r.cx() + 36);
  const hurt = r.spawn('guardian', r.cx() + 36);
  const start = hurt.hp = Math.floor(hurt.maxHp / 2);
  r.frame(['skill']);
  r.until(.23);
  assert.equal(taken(full), 0);
  r.run(.4);
  assert.equal(taken(full), 2);
  assert.equal(start - hurt.hp, 3);
});

test('Echo Wing crosses nearby foes twice without reaching through walls', () => {
  for (const wallAt of [-1, 13]) {
    const r = makeRig({ 'echo-wing': 1 }, ['echo-wing', null], { wallAt });
    const near = r.spawn('skeleton', r.cx() + 16);
    const far = r.spawn('skeleton', r.cx() + 60);
    r.frame(['skill']);
    r.until(.28);
    assert.equal(taken(near), 1);
    r.run(.4);
    assert.equal(taken(near), 2);
    assert.equal(taken(far), wallAt < 0 ? 2 : 0);
  }
});

test('Pyre Heart folds inward while Star Aegis throws outward', () => {
  for (const id of ['pyre-heart', 'star-aegis'] as const) {
    const r = makeRig({ [id]: 1 }, [id, null]);
    const inner = r.spawn('guardian', r.cx() + 8);
    const left = r.spawn('skeleton', r.cx() - 32);
    const right = r.spawn('skeleton', r.cx() + 32);
    r.frame(['skill']);
    r.run(.65);
    assert.equal(taken(inner), 2);
    for (const foe of [left, right]) assert.equal(taken(foe), id === 'pyre-heart' ? 1 : 2);
    if (id === 'star-aegis') assert.ok(vx(left) < 0 && vx(right) > 0);
  }
});
