/**
 * Node unit tests for the class skills (T-048, D-039): the table, casting and the cooldown in PlayerController, and
 * each skill's hits in ClassSkills, driven frame by frame in Game's order on a flat floor with real foes. The last
 * tests check the effects' frames against the atlas and the Rising Arc's reach against its painted crescent.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Cell, type Body, type TileMap } from '../src/game/engine/physics.ts';
import type { Action } from '../src/game/engine/core.ts';
import { Feel } from '../src/game/engine/feel.ts';
import { createRng } from '../src/game/engine/rng.ts';
import { PLAYER_BODY, PLAYER_HEALTH } from '../src/game/data/player.ts';
import { DEFAULT_LOOK, HERO_CLASSES } from '../src/game/data/looks.ts';
import {
  CLASS_SKILL, EMBER_BOLT, PHANTOM_STEP, RISING_ARC, SHIELD_BASH, SKILL_RULES, SKILLS, skillOf, type SkillId,
} from '../src/game/data/skills.ts';
import { FoeRegistry } from '../src/game/combat/registry.ts';
import { FEILHEIM_FOES, type Foe } from '../src/game/combat/foes.ts';
import type { Box, World } from '../src/game/combat/types.ts';
import { PlayerController, type PlayerHost } from '../src/game/systems/player.ts';
import { PlayerCombat, type CombatHost } from '../src/game/systems/combat.ts';
import { ClassSkills } from '../src/game/systems/skills.ts';
import { computeMods, NO_LEAN, type Mods } from '../src/game/systems/mods.ts';
import { FRAMES } from '../src/generated/atlas.ts';
import { skillFxSprites } from '../scripts/art/skill-fx.ts';
import type { Sfx } from '../src/scripts/sound.ts';

const T = 16;
const DT = 1 / 60;
const FLOOR_Y = 12 * T;

function makeMap(cols = 60): TileMap {
  return {
    cols,
    rows: 15,
    size: T,
    cell: (c: number, r: number) => (c <= 0 || c >= cols - 1 || r >= 12 ? Cell.Solid : Cell.Air),
  };
}

interface Rig {
  body: Body;
  pc: PlayerController;
  combat: PlayerCombat;
  skills: ClassSkills;
  world: World;
  foes: Foe[];
  sfx: Sfx[];
  breakables: Box[];
  /** The wanderer's centre x. */
  cx(): number;
  /** Puts a foe down with its feet on the floor (or at y), awake. */
  spawn(kind: 'skeleton' | 'crow' | 'guardian', x: number, y?: number): Foe;
  /** Runs one frame in Game's order; `press` presses actions this frame. */
  frame(press?: Action[], locked?: boolean): void;
  run(seconds: number): void;
}

/** An urn the rig's breakables stand for. */
const URN = { urn: true };

/** `mods`: the tree's aggregate for the skills; `urn`: every strike on breakables breaks one urn (it joins the attack's `hit`). */
function makeRig(skill: SkillId | null, opts: { x?: number; cols?: number; facing?: number; mods?: Mods; urn?: boolean } = {}): Rig {
  const map = makeMap(opts.cols);
  const sfx: Sfx[] = [];
  const breakables: Box[] = [];
  const foes: Foe[] = [];
  const body: Body = { x: opts.x ?? 160, y: FLOOR_Y - PLAYER_BODY.height, w: PLAYER_BODY.width, h: PLAYER_BODY.height, vx: 0, vy: 0, grounded: true };
  const host: PlayerHost = {
    sfx: (n) => void sfx.push(n),
    landingDust: () => {},
    dashBurst: () => {},
    onTriedStrike: () => {},
    onTriedDash: () => {},
    hasRelic: () => false,
    hasWindBlessing: () => false,
    ...(opts.mods ? { mods: () => opts.mods! } : {}),
    ...(skill ? { skill: () => skill } : {}),
  };
  const pc = new PlayerController(body, host);
  pc.facing = opts.facing ?? 1;
  const feel = new Feel(false);
  let skills: ClassSkills;
  const combatHost: CombatHost = {
    sfx: (n) => void sfx.push(n),
    burst: () => {},
    flinchHud: () => {},
    hideBossBar: () => {},
    showDeathTitle: () => {},
    playerActive: () => true,
    returning: false,
    hasRelic: () => false,
    tryAldricDefeat: () => false,
    strikeBreakables: (box) => void breakables.push(box),
    guard: (fromX) => skills.guard(fromX),
  };
  const combat = new PlayerCombat(body, pc, feel, combatHost);
  const world: World = {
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
    strikeBreakables: (box, a) => {
      breakables.push(box);
      if (opts.urn) a.hit.add(URN);
    },
    ...(opts.mods ? { mods: () => opts.mods! } : {}),
  });
  const registry = new FoeRegistry(FEILHEIM_FOES);
  let pressed = new Set<Action>();
  const input = { isDown: () => false, wasPressed: (a: Action) => pressed.has(a) };
  const rig: Rig = {
    body,
    pc,
    combat,
    skills,
    world,
    foes,
    sfx,
    breakables,
    cx: () => body.x + body.w / 2,
    spawn(kind, x, y = FLOOR_Y) {
      const f = registry.spawn(kind, x, y, { tileSize: T, flags: {}, rng: createRng(7) })!;
      // Wake it: skeletons and the Guardian start dormant.
      if (kind === 'skeleton') f.state = 'patrol';
      if (kind === 'guardian') f.state = 'idle';
      foes.push(f);
      return f;
    },
    frame(press = [], locked = false) {
      pressed = new Set(press);
      pc.tickTimers(DT);
      combat.tickTimers(DT, DT);
      pc.stepMovement(DT, map, input, 0, false, locked, combat.hurtT > 0, false);
      if (pc.advanceSkill(DT)) {
        skills.resolve(foes, world, -1e4, 1e4);
        pc.finishSkillIfDone();
      }
      skills.update(DT, foes, world, -1e4, 1e4);
    },
    run(seconds) {
      for (let i = 0; i < Math.round(seconds / DT); i++) rig.frame();
    },
  };
  return rig;
}

test('every class carries a skill of its own, and a save from before characters carries the Blade’s', () => {
  assert.deepEqual(HERO_CLASSES.map((c) => [c.id, CLASS_SKILL[c.id]]), [
    ['blade', 'rising-arc'],
    ['wind', 'phantom-step'],
    ['ember', 'ember-bolt'],
    ['bulwark', 'shield-bash'],
  ]);
  assert.equal(skillOf(DEFAULT_LOOK.cls), 'rising-arc');
  assert.equal(SKILL_RULES.cooldown, 5);
  assert.deepEqual(Object.values(SKILLS).map((s) => [s.name, s.short, s.damage]), [
    ['Rising Arc', 'Arc', 2],
    ['Phantom Step', 'Step', 1],
    ['Ember Bolt', 'Bolt', 2],
    ['Shield Bash', 'Bash', 1],
  ]);
  assert.ok(Object.isFrozen(RISING_ARC.box) && Object.isFrozen(SKILLS));
});

test('R casts the skill, which then recharges for five seconds; a press just before you are free still casts', () => {
  const r = makeRig('ember-bolt');
  r.frame(['skill']);
  assert.equal(r.pc.skill?.id, 'ember-bolt');
  assert.equal(r.pc.skillCd, SKILL_RULES.cooldown);
  assert.ok(r.sfx.includes('kindle'));
  r.run(1);
  assert.equal(r.pc.skill, null, 'the cast is over');
  r.frame(['skill']);
  assert.equal(r.pc.skill, null, 'still recharging: nothing happens');
  r.run(SKILL_RULES.cooldown - 1);
  assert.ok(r.pc.skillCd <= 0, 'recharged after five seconds');
  // Pressed late in a dash, it casts as soon as the dash ends.
  const skill = () => r.pc.skill;
  r.frame(['dash']);
  r.run(0.08);
  r.frame(['skill']);
  assert.equal(skill(), null, 'not during the dash');
  r.run(0.12);
  assert.equal(skill()?.id, 'ember-bolt', 'buffered through the dash');

  const locked = makeRig('rising-arc');
  locked.frame(['skill'], true);
  locked.frame();
  assert.equal(locked.pc.skill, null, 'no cast while locked (a panel, a fade, resting)');
  const none = makeRig(null);
  none.frame(['skill']);
  assert.equal(none.pc.skill, null, 'no skill, no cast');
});

test('the Rising Arc hits in front and over your head for 2 after its wind-up, and throws a skeleton back', () => {
  const r = makeRig('rising-arc');
  const ahead = r.spawn('skeleton', r.cx() + 20);
  const above = r.spawn('crow', r.cx() + 6, r.body.y - 10);
  const behind = r.spawn('skeleton', r.cx() - 30);
  r.frame(['skill']);
  r.run(RISING_ARC.windup - 2 * DT);
  assert.equal(ahead.hp, 3, 'nothing is hit while the blade is drawn back');
  r.run(0.4);
  assert.equal(ahead.hp, 1, 'struck once, for 2');
  assert.equal(ahead.state, 'hurt', 'thrown back');
  assert.ok(above.dead, 'the crow over your head is cut down');
  assert.equal(behind.hp, 3, 'the foe behind you is not');
  assert.ok(r.breakables.length > 0, 'the sweep strikes urns and walls too');
  const box = r.skills.arcBox(1);
  assert.deepEqual([box.w, box.h], [RISING_ARC.box.back + RISING_ARC.box.forward, RISING_ARC.box.height]);
  const left = r.skills.arcBox(-1);
  assert.equal(left.x, r.cx() - RISING_ARC.box.forward, 'mirrored when facing left');
});

test('the Rising Arc leaves a boss standing: struck for 2, but not thrown back', () => {
  const r = makeRig('rising-arc');
  const boss = r.spawn('guardian', r.cx() + 24);
  // Even a boss that could be thrown back is not asked to be.
  let asked = 0;
  boss.stagger = () => (asked++, true);
  r.frame(['skill']);
  r.run(0.4);
  assert.equal(boss.maxHp - boss.hp, 2);
  assert.notEqual(boss.state, 'hurt');
  assert.equal(asked, 0, 'a boss is never staggered');
});

test('the Phantom Step carries you about four and a half tiles untouchable; your phantom then cuts every foe passed for 1', () => {
  const r = makeRig('phantom-step');
  const x0 = r.cx();
  const a = r.spawn('skeleton', x0 + 25);
  const b = r.spawn('skeleton', x0 + 50);
  const far = r.spawn('skeleton', x0 + 160);
  r.frame(['skill']);
  assert.equal(r.combat.vulnerable, false, 'untouchable from the first frame');
  r.combat.hurtPlayer(1, x0 + 30);
  assert.equal(r.combat.hp, PLAYER_HEALTH.baseMaxHearts, 'a blow mid-step passes through');
  r.run(PHANTOM_STEP.duration);
  const travelled = r.cx() - x0;
  assert.ok(Math.abs(travelled - PHANTOM_STEP.duration * PHANTOM_STEP.speed) <= 8, `travelled ${travelled}px`);
  assert.equal(a.hp, 3, 'the cut waits a moment');
  r.run(PHANTOM_STEP.strikeDelay + 0.05);
  assert.deepEqual([a.hp, b.hp, far.hp], [2, 2, 3], 'both foes passed are cut, the one ahead is not');
  r.run(1);
  assert.equal(r.skills.echoes.length, 0, 'the phantom fades');
});

test('a wall ends the Phantom Step where it stands, and the cut still covers the way it came', () => {
  const r = makeRig('phantom-step', { x: 59 * T - 50 });
  const x0 = r.cx();
  const foe = r.spawn('skeleton', x0 + 20);
  r.frame(['skill']);
  r.run(PHANTOM_STEP.duration + PHANTOM_STEP.strikeDelay + 0.05);
  assert.ok(r.cx() - x0 < PHANTOM_STEP.duration * PHANTOM_STEP.speed - 20, 'stopped short at the wall');
  assert.equal(foe.hp, 2);
});

test('the Ember Bolt leaves the hand after its wind-up, flies until it meets a foe, and bursts on it for 2', () => {
  const r = makeRig('ember-bolt');
  const first = r.spawn('skeleton', r.cx() + 120);
  const second = r.spawn('skeleton', r.cx() + 140);
  const beside = r.spawn('skeleton', r.cx() + 120);
  r.frame(['skill']);
  r.run(EMBER_BOLT.windup - 2 * DT);
  assert.equal(r.skills.bolts.length, 0, 'still gathering in the hand');
  r.run(3 * DT);
  assert.equal(r.skills.bolts.length, 1);
  const start = r.skills.bolts[0].x;
  r.run(0.2);
  assert.ok(Math.abs(r.skills.bolts[0].x - start - EMBER_BOLT.speed * 0.2) < 5, 'flies at its speed');
  r.run(0.5);
  assert.deepEqual([first.hp, second.hp], [1, 3], 'the first foe takes the burst; the one behind it does not');
  assert.equal(beside.hp, 3, 'nor does one standing in the same spot');
  assert.equal(r.skills.bolts.length, 0);
  assert.ok(r.sfx.includes('flare'));
});

test('a bolt bursts on a wall without harm, and one that meets nothing burns out after 1.6 s', () => {
  const wall = makeRig('ember-bolt', { x: 59 * T - 60 });
  wall.frame(['skill']);
  wall.run(0.5);
  assert.equal(wall.skills.bolts.length, 0, 'stopped by the wall');
  assert.equal(wall.skills.bursts.length, 1, 'and burst on it');
  const open = makeRig('ember-bolt', { cols: 400 });
  open.frame(['skill']);
  open.run(EMBER_BOLT.windup + EMBER_BOLT.life - 0.1);
  assert.equal(open.skills.bolts.length, 1, 'still flying');
  open.run(0.2);
  assert.deepEqual([open.skills.bolts.length, open.skills.bursts.length], [0, 0], 'burnt out, no burst');
});

test('the Shield Bash’s guard turns aside a blow from the front, but not one from behind', () => {
  const r = makeRig('shield-bash');
  r.frame(['skill']);
  r.combat.hurtPlayer(1, r.cx() + 20);
  assert.equal(r.combat.hp, PLAYER_HEALTH.baseMaxHearts, 'blocked');
  assert.ok(r.sfx.includes('clang'));
  r.combat.hurtPlayer(1, r.cx() - 20);
  assert.equal(r.combat.hp, PLAYER_HEALTH.baseMaxHearts - 1, 'struck from behind');
  assert.equal(r.pc.skill, null, 'and the bash is broken off');
});

test('the Shield Bash charges about three tiles and stops on the first foe: 1 damage and a 1.2 s stun', () => {
  const r = makeRig('shield-bash');
  const x0 = r.cx();
  const foe = r.spawn('skeleton', x0 + 40);
  const next = r.spawn('skeleton', x0 + 60);
  r.frame(['skill']);
  while (r.pc.skill && !r.pc.skill.fired) r.frame();
  assert.equal(foe.hp, 2);
  assert.equal(foe.stunT, SHIELD_BASH.stun);
  assert.equal(next.hp, 3, 'only the first foe');
  assert.equal(r.pc.skill?.t, SHIELD_BASH.chargeEnd, 'the charge ends on contact');
  assert.ok(r.body.vx < 0, 'and you bounce back');

  const empty = makeRig('shield-bash');
  const e0 = empty.cx();
  empty.frame(['skill']);
  empty.run(SHIELD_BASH.doneAt + 0.1);
  const charge = (SHIELD_BASH.chargeEnd - SHIELD_BASH.windup) * SHIELD_BASH.speed;
  assert.ok(Math.abs(empty.cx() - e0 - charge) <= 6, `charged ${empty.cx() - e0}px`);
});

test('Iron Bash II carries through the first foe even when the charge broke an urn first (the T-076 review)', () => {
  const mods = computeMods({ relics: [], lean: NO_LEAN, ranks: { 'iron-bash': 2 }, windBlessing: false });
  const r = makeRig('shield-bash', { mods, urn: true });
  const x0 = r.cx();
  const foe = r.spawn('skeleton', x0 + 40);
  const next = r.spawn('skeleton', x0 + 60);
  r.frame(['skill']);
  while (r.pc.skill && !r.pc.skill.fired) r.frame();
  assert.equal(foe.hp, 2, 'the first foe is struck');
  assert.equal(next.hp, 2, 'and the bash goes on to the second');
  assert.equal(r.pc.skill?.foes, 2);
});

test('a boss is struck by the Shield Bash but not stunned', () => {
  const r = makeRig('shield-bash');
  const boss = r.spawn('guardian', r.cx() + 30);
  r.frame(['skill']);
  while (r.pc.skill && !r.pc.skill.fired) r.frame();
  assert.equal(boss.maxHp - boss.hp, 1);
  assert.equal(boss.stunT, 0);
});

test('the effects have rows of their own below the stall, and the Rising Arc reaches exactly as far as its crescent is drawn', () => {
  const stall = FRAMES['prop.capestall.0'];
  const sprites = skillFxSprites();
  assert.equal(sprites.length, 26);
  for (const s of sprites) {
    const f = FRAMES[s.name];
    assert.ok(f, `${s.name} is in the atlas`);
    assert.deepEqual(f.slice(2), [s.img.w, s.img.h], `${s.name} keeps its size`);
    assert.ok(f[1] > stall[1] + stall[3], `${s.name} is below the stall`);
  }
  for (const id of Object.keys(SKILLS)) assert.deepEqual(FRAMES[`skill.${id}`]?.slice(2), [12, 12], `the ${id} icon`);
  // The frames shown while the sweep can hit (0 to 2), drawn where the game draws them, cover exactly the reach.
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const s of sprites.filter((s) => /^fx\.arc\.[012]$/.test(s.name)))
    for (let y = 0; y < s.img.h; y++)
      for (let x = 0; x < s.img.w; x++) {
        if (!s.img.get(x, y)) continue;
        x0 = Math.min(x0, x - RISING_ARC.sprite.back);
        x1 = Math.max(x1, x - RISING_ARC.sprite.back + 1);
        y0 = Math.min(y0, y - RISING_ARC.sprite.above);
        y1 = Math.max(y1, y - RISING_ARC.sprite.above + 1);
      }
  const b = RISING_ARC.box;
  assert.deepEqual([x0, x1, y0, y1], [-b.back, b.forward, -b.above, b.height - b.above]);
});

import { BOONS, POWERS, SIGIL } from '../src/game/data/set-boons.ts';

test('legendary rites trigger once per cast, hit on the painted frames and expire', () => {
  for (const power of POWERS) {
    const mods=computeMods({relics:[],lean:NO_LEAN,ranks:{},windBlessing:false});
    mods.set=BOONS[power];
    const r=makeRig('ember-bolt',{mods});
    let wards=0;
    r.skills.host.ward=()=>{wards++;return true;};
    const f=r.spawn('skeleton',r.cx()+22);
    const hits:number[]=[];
    f.hit=d=>{hits.push(d);return true;};
    r.pc.dashCd=1;
    r.frame(['skill']);
    assert.equal(r.skills.rites.length,1);
    // Isolate the rite from the regular bolt while the cast animation runs.
    r.skills.bolts.length=0;
    if (r.pc.skill) r.pc.skill.fired=true;
    r.run((SIGIL.impact*2-2)*DT);
    assert.deepEqual(hits,[]);
    r.frame();
    assert.deepEqual(hits,[power==='dawn'?4:power==='saint'?1:2]);
    assert.equal(wards,Number(power==='saint'));
    assert.equal(r.pc.dashCd===0,power==='harrier');
    r.run(0.75);
    assert.equal(hits.length,power==='regent'?2:1);
    assert.equal(r.skills.rites.length,0);
  }
});

test('breaking the set before impact cancels the cast and a wall blocks a pillar',()=>{
  const mods=computeMods({relics:[],lean:NO_LEAN,ranks:{},windBlessing:false});
  mods.set=BOONS.dawn;
  const r=makeRig('rising-arc',{mods});
  r.skills.host.solidAt=x=>x>r.cx()+5;
  r.frame(['skill']);
  assert.ok(r.skills.rites[0].right<=r.cx()+5);
  delete mods.set;
  r.frame();
  assert.equal(r.skills.rites.length,0);
});
