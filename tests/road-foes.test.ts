/**
 * Tests (T-099) for the East Road's bestiary (combat/road.ts, data/road.ts): every kind builds through ROAD_FOES, lives a few
 * seconds on a flat floor without throwing, telegraphs before every attack, takes hits and dies; the rare-boss sites
 * build their boss only when the roll passes.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DREAD_FOES, Dread } from '../src/game/combat/dreads.ts';
import { DREADS, DREAD_SITES } from '../src/game/data/dreads.ts';
import { ROAD_FOES } from '../src/game/combat/road.ts';
import { Foe } from '../src/game/combat/foes.ts';
import { FoeRegistry, type FoeSpawnContext } from '../src/game/combat/registry.ts';
import { overlap, type Box, type World } from '../src/game/combat/types.ts';
import { Cell, type Body, type TileMap } from '../src/game/engine/physics.ts';
import { createRng, type Rng } from '../src/game/engine/rng.ts';
import { RARE_CHANCE, ROAD_BOSS_XP, ROAD_XP } from '../src/game/data/road.ts';

const T = 16;
const FLOOR_ROW = 12;
const FLOOR_Y = FLOOR_ROW * T;
const KINDS = ['hound', 'wight', 'beetle', 'thorn', 'imp', 'rustknight'];
const BOSSES = ['moorking', 'colossus', 'wyrm'];
/** The wind-up states that must come before any live attack box. */
const TELEGRAPH: Record<string, string[]> = {
  hound: ['crouch'],
  wight: ['windup'],
  beetle: ['curl'],
  thorn: ['emerge'],
  imp: ['glow'],
  rustknight: ['windup'],
  moorking: ['cleaveW', 'dashW', 'raise'],
  colossus: ['rear', 'chargeW', 'rainW'],
  wyrm: ['warn', 'breathW', 'spitW'],
};

/** A rng whose first draw is `first`, then a seeded stream. */
function rngFirst(first: number, seed = 7): Rng {
  const rest = createRng(seed);
  let used = false;
  return {
    next: () => {
      if (used) return rest.next();
      used = true;
      return first;
    },
  };
}

function ctx(rng: Rng): FoeSpawnContext {
  return { tileSize: T, flags: {}, rng };
}

interface Stub extends World {
  player: Body;
  hurts: number;
  drops: number;
  time: number;
}

/** A flat floor 120 tiles wide with walls at both ends. */
function stubWorld(px: number): Stub {
  const map: TileMap = {
    cols: 120,
    rows: 20,
    size: T,
    cell: (c, r) => (r >= FLOOR_ROW || c === 0 || c === 119 ? Cell.Solid : Cell.Air),
  };
  const solid = (x: number, y: number): boolean => {
    const c = Math.floor(x / T),
      r = Math.floor(y / T);
    if (c < 0 || c >= map.cols || r >= map.rows) return true;
    if (r < 0) return false;
    return map.cell(c, r) === Cell.Solid;
  };
  const w: Stub = {
    time: 0,
    map,
    player: { x: px - 5, y: FLOOR_Y - 24, w: 10, h: 24, vx: 0, vy: 0, grounded: true },
    reduced: false,
    playerActive: true,
    rng: createRng(99),
    hurts: 0,
    drops: 0,
    solidAt: solid,
    groundAt: solid,
    hurtPlayer() {
      w.hurts++;
    },
    shove() {},
    burst() {},
    shake() {},
    stop() {},
    sfx() {},
    drop() {
      w.drops++;
    },
    shock() {},
  };
  return w;
}

function playerBox(w: Stub): Box {
  return { x: w.player.x, y: w.player.y, w: w.player.w, h: w.player.h };
}

function spawn(kind: string, x: number, rng: Rng = rngFirst(0.01)): Foe {
  const foe = new FoeRegistry(ROAD_FOES).spawn(kind, x, FLOOR_Y, ctx(rng));
  assert.ok(foe instanceof Foe, `${kind} builds a Foe`);
  return foe;
}

test('the data: the rare chance, and XP for every kind', () => {
  assert.equal(RARE_CHANCE, 0.3);
  for (const k of KINDS) assert.ok(ROAD_XP[k] > 0, `${k} is worth XP`);
  for (const k of BOSSES) {
    assert.equal(ROAD_XP[k], 0, `${k} pays a lump instead`);
    assert.ok(ROAD_BOSS_XP[k] > 0);
  }
  assert.ok(Object.isFrozen(ROAD_XP));
});

test('every kind builds through ROAD_FOES with its own kind and position', () => {
  const reg = new FoeRegistry(ROAD_FOES);
  assert.deepEqual(reg.kinds().sort(), [...KINDS, ...BOSSES].sort());
  for (const kind of [...KINDS, ...BOSSES]) {
    const foe = spawn(kind, 400);
    assert.equal(foe.kind, kind);
    assert.equal(foe.x, 400);
    assert.equal(foe.dead, false);
    assert.equal(foe.isBoss, BOSSES.includes(kind));
    assert.ok(foe.hp > 0 && foe.hp === foe.maxHp);
  }
});

test('a rare site holds its boss only when the roll passes', () => {
  for (const kind of BOSSES) {
    const home = spawn(kind, 400, rngFirst(RARE_CHANCE - 0.01));
    assert.equal(home.isBoss, true);
    assert.equal(home.dead, false);
    assert.equal(home.gone, false);
    const away = spawn(kind, 400, rngFirst(RARE_CHANCE + 0.01));
    assert.equal(away.kind, kind);
    assert.equal(away.dead, true, `${kind} away is dead`);
    assert.equal(away.gone, true, `${kind} away is gone`);
    assert.equal(away.hurtbox(), null);
    assert.equal(away.attackBox(), null);
    away.update(1 / 60, stubWorld(420));
  }
});

for (const kind of [...KINDS, ...BOSSES]) {
  test(`${kind}: fights for seconds without throwing, and every attack is telegraphed first`, () => {
    // The thornling only wakes when you stand close, so it is tried close.
    for (const offset of kind === 'thorn' ? [-30, 26, 40] : [-30, 26, 60, -90]) {
      const w = stubWorld(600 + offset);
      const foe = spawn(kind, 600, rngFirst(0.01, 3 + offset));
      const dt = 1 / 60;
      let seen = new Set<string>();
      let live = false;
      let attacks = 0;
      for (let i = 0; i < 60 * 12; i++) {
        w.time += dt;
        foe.update(dt, w);
        seen.add(foe.state);
        // Bosses pick the live box that touches the target; Game passes none in HEAD, so the type takes it as optional.
        const box = (foe as { attackBox(target?: unknown): ReturnType<typeof foe.attackBox> }).attackBox(playerBox(w));
        if (box && !live) {
          attacks++;
          assert.ok(
            TELEGRAPH[kind].some((s) => seen.has(s)),
            `${kind} attacked in ${foe.state} with no wind-up since its last attack (saw ${[...seen].join(', ')})`,
          );
        }
        if (!box && live) seen = new Set([foe.state]);
        live = Boolean(box);
        if (box && overlap(box, playerBox(w))) w.hurtPlayer(foe.damage, foe.x);
        assert.ok(Number.isFinite(foe.x) && Number.isFinite(foe.y), `${kind} stays finite`);
        assert.ok(foe.y <= FLOOR_Y + 1, `${kind} never sinks through the floor`);
      }
      assert.ok(attacks > 0, `${kind} attacks at least once from ${offset}px`);
    }
  });

  test(`${kind}: takes hits, dies, drops souls and is gone`, () => {
    const w = stubWorld(630);
    const foe = spawn(kind, 600, rngFirst(0.01, 11));
    const dt = 1 / 60;
    let hits = 0;
    for (let i = 0; i < 60 * 60 && !foe.dead; i++) {
      w.time += dt;
      foe.update(dt, w);
      // Every ninth frame, a blow from behind it (so the knight's shield is no excuse).
      if (i % 9 === 0 && foe.hurtbox() && foe.hit(1, foe.facing, w)) hits++;
    }
    assert.ok(foe.dead, `${kind} died (landed ${hits} hits)`);
    assert.ok(hits >= 1);
    assert.equal(foe.hurtbox(), null);
    assert.ok(w.drops >= 1, `${kind} dropped its souls`);
    for (let i = 0; i < 60 * 6 && !foe.gone; i++) foe.update(dt, w);
    assert.ok(foe.gone, `${kind} finished dying`);
  });
}

test('the rust knight turns blows from the front', () => {
  const w = stubWorld(700);
  const foe = spawn('rustknight', 600, rngFirst(0.01, 5));
  for (let i = 0; i < 60; i++) foe.update(1 / 60, w);
  assert.equal(foe.state, 'advance');
  assert.equal(foe.facing, 1, 'it faces the player on its right');
  const hp = foe.hp;
  // A blow from the player on its right pushes left (dir -1): into the shield.
  assert.equal(foe.hit(1, -1, w), false);
  assert.equal(foe.hp, hp);
});

test('a hidden thornling cannot be struck', () => {
  const w = stubWorld(900);
  const foe = spawn('thorn', 600);
  foe.update(1 / 60, w);
  assert.equal(foe.state, 'hidden');
  assert.equal(foe.hurtbox(), null);
  assert.equal(foe.hit(1, 1, w), false);
});

for(const {foe:kind} of DREAD_SITES) {
  test(kind+' always appears, warns before its art and breaks it off at half health',()=>{
    const w=stubWorld(640);
    const boss=new FoeRegistry(DREAD_FOES).spawn(kind,600,FLOOR_Y,ctx(rngFirst(.999)));
    assert.ok(boss instanceof Dread);
    assert.ok(boss.isBoss && !boss.dead);
    // The game lets its arts fly; here the test does.
    const think = boss.update.bind(boss);
    boss.update = (dt: number, at: World) => {
      think(dt, at);
      boss.arts!.step(dt, at.player.x + 5, at.player.y + 11);
    };
    const dt=1/60;
    const advance=(state:string)=>{
      for(let i=0;i<700 && boss.state!==state;i++) boss.update(dt,w);
      assert.equal(boss.state,state);
    };
    advance('tell');
    const arms=boss.arts!;
    assert.ok(arms.shots.length && arms.shots.every(s=>s.age<0),'shown at once, harmless yet');
    advance('cast');
    advance('recover');
    advance('cast');
    boss.hit(Math.ceil(boss.maxHp/2),1,w);
    boss.update(dt,w);
    assert.ok(boss.phase2);
    assert.equal(boss.attackBox(),null);
    advance('tell');
    advance('cast');
    boss.hit(999,1,w);
    assert.equal(boss.hit(1,1,w),false);
    assert.equal(boss.attackBox(),null);
    assert.equal(boss.hurtbox(),null);
    assert.equal(w.drops,1);
    boss.update(2,w);
    assert.ok(boss.gone);
  });
}

test('the four hunts get faster eastward',()=>{
  let last=Infinity;
  for(const {foe:kind} of DREAD_SITES) {
    assert.ok(DREADS[kind].tell<last);
    last=DREADS[kind].tell;
  }
});

test('an imp crossing into a wall is never lifted up through the rock above (BUG-018)', () => {
  // The wanderer two tiles from the wall: the imp hovers 64 px to their far side, into the stone.
  const w = stubWorld(58 * T);
  // A wall of stone from column 60 rising to the top of the map, as beside a delve's low corridor.
  w.map.cell = (c, r) => (r >= FLOOR_ROW || c === 0 || c >= 60 ? Cell.Solid : Cell.Air);
  const imp = spawn('imp', 59 * T, createRng(3));
  let highest = imp.y;
  for (let i = 0; i < 60 * 20; i++) {
    w.time += 1 / 60;
    imp.update(1 / 60, w);
    highest = Math.min(highest, imp.y);
    assert.equal(w.solidAt(imp.x, imp.y), false, `in open air at ${i}: (${imp.x.toFixed(1)}, ${imp.y.toFixed(1)})`);
  }
  assert.ok(imp.x < 60 * T, 'it stays on its side of the wall');
  assert.ok(highest > 3 * T, `never carried up to the top of the map (highest ${highest.toFixed(0)})`);
});

test('under a low roof an imp hovers low enough to be struck, and lights no coal inside the stone (BUG-018)', () => {
  const w = stubWorld(40 * T);
  // A corridor three tiles high: stone from the top of the map down to row 8.
  const roof = (FLOOR_ROW - 3) * T;
  w.map.cell = (c, r) => (r >= FLOOR_ROW || r < FLOOR_ROW - 3 || c === 0 || c === 119 ? Cell.Solid : Cell.Air);
  const imp = spawn('imp', 44 * T, createRng(3)) as Foe & { coal: { x: number; y: number } | null };
  let buried = 0;
  let coalsInStone = 0;
  let lit: unknown = null;
  const frames = 60 * 20;
  for (let i = 0; i < frames; i++) {
    w.time += 1 / 60;
    imp.update(1 / 60, w);
    const box = imp.hurtbox();
    if (box && box.y + box.h <= roof) buried++;
    if (imp.coal && imp.coal !== lit) {
      lit = imp.coal;
      if (w.solidAt(imp.coal.x, imp.coal.y)) coalsInStone++;
    }
  }
  assert.ok(lit, 'it throws');
  assert.equal(coalsInStone, 0, 'every coal is lit in the air');
  assert.ok(buried / frames < 0.05, `its body is in the stone ${((buried / frames) * 100).toFixed(1)}% of the time`);
});

test('an imp still rises along a cliff face to a wanderer on the ledge above (BUG-018)', () => {
  for (const tiles of [5, 7, 9]) {
    const w = stubWorld(66 * T);
    w.map.cell = (c, r) => (r >= FLOOR_ROW || c === 0 || c === 119 || (c >= 60 && r >= FLOOR_ROW - tiles) ? Cell.Solid : Cell.Air);
    w.player.y = (FLOOR_ROW - tiles) * T - w.player.h;
    const imp = spawn('imp', 59 * T, createRng(3));
    let crossed = false;
    for (let i = 0; i < 60 * 20 && !crossed; i++) {
      w.time += 1 / 60;
      imp.update(1 / 60, w);
      assert.equal(w.solidAt(imp.x, imp.y), false, `${tiles} tiles: never in the stone`);
      crossed = imp.x >= 60 * T;
    }
    assert.ok(crossed, `${tiles} tiles high: it crosses over the cliff`);
  }
});
