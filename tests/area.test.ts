/**
 * Node unit tests for AreaGrid and cellOfTile (T-027, D-031).
 * Drives AreaGrid directly with a stub AreaHost, real Feel, real Save and
 * shared Body on hand-made AreaDefs and the real Hollow Crypt (crypt()),
 * asserting exact equality with BLADE and tests/balance-baseline.json.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { Cell, type Body } from '../src/game/engine/physics.ts';
import type { Renderer } from '../src/game/engine/core.ts';
import { Feel } from '../src/game/engine/feel.ts';
import type { Lighting } from '../src/game/engine/light.ts';
import { BLADE, PLAYER_BODY } from '../src/game/data/player.ts';
import type { AreaDef, EntityDef } from '../src/game/world/types.ts';
import { crypt } from '../src/game/world/crypt.ts';
import type { PlayerAttack } from '../src/game/systems/player.ts';
import { emptySave, type Save } from '../src/game/systems/save.ts';
import { AreaGrid, cellOfTile, type AreaHost } from '../src/game/systems/area.ts';
import type { Sfx } from '../src/scripts/sound.ts';
import { createRng, type Rng } from '../src/game/engine/rng.ts';

const T = 16;
const DT = 1 / 60;

interface BaselineShape {
  browser: {
    areaTrace: {
      builds: {
        cryptUnbeaten: string;
        cryptBeaten: string;
      };
      hollowWall: string[];
      illusoryWall: string[];
    };
  };
}

const BASELINE = JSON.parse(
  readFileSync(new URL('./balance-baseline.json', import.meta.url), 'utf8'),
) as BaselineShape;

function parseCountedHash(field: string): number {
  const hashIdx = field.indexOf('#');
  assert.ok(hashIdx > 0, `expected <len>#<hex>, got ${field}`);
  return Number(field.slice(0, hashIdx));
}

function makeArea(
  tiles: string[],
  opts?: Partial<Omit<AreaDef, 'tiles' | 'cols' | 'rows'>>,
): AreaDef {
  return {
    id: opts?.id ?? 'crypt',
    name: opts?.name ?? 'Test Area',
    subtitle: opts?.subtitle ?? '',
    cols: tiles[0]?.length ?? 0,
    rows: tiles.length,
    tiles,
    outdoor: opts?.outdoor ?? false,
    theme: opts?.theme ?? 'crypt',
    entities: opts?.entities ?? [],
    spawns: opts?.spawns ?? { entry: T },
    dark: opts?.dark,
    groups: opts?.groups,
    sky: opts?.sky,
    arena: opts?.arena,
  };
}

function withRandom<R>(values: readonly number[], fn: () => R): { result: R; calls: number } {
  const orig = Math.random;
  let calls = 0;
  Math.random = () => {
    const v = values[calls];
    calls++;
    if (v === undefined) throw new Error(`unexpected Math.random() call #${calls}`);
    return v;
  };
  try {
    const result = fn();
    return { result, calls };
  } finally {
    Math.random = orig;
  }
}

/** Runs `fn` with the spawn rolls `values` on the rig's RNG and Math.random() throwing, counting the rolls (T-011). */
function withRolls<R>(rig: AreaRig, values: readonly number[], fn: () => R): { result: R; calls: number } {
  let calls = 0;
  rig.setRng({
    next: () => {
      const v = values[calls];
      calls++;
      if (v === undefined) throw new Error(`unexpected spawn roll #${calls}`);
      return v;
    },
  });
  const orig = Math.random;
  Math.random = () => {
    throw new Error('spawn groups rolled Math.random()');
  };
  try {
    const result = fn();
    return { result, calls };
  } finally {
    Math.random = orig;
  }
}

interface AreaRig {
  body: Body;
  feel: Feel;
  save: Save;
  grid: AreaGrid;
  events: string[];
  sfxLog: Sfx[];
  stoneBursts: Array<{ x: number; y: number; n: number; speed: number; kind: 4; life: number }>;
  particles: Array<{ x: number; y: number; vx: number; vy: number; life: number; color: string; size: number; kind: 1 }>;
  crumbles: Array<{ c: number; r: number }>;
  spikes: Array<{ c: number; r: number; timed: boolean }>;
  gateChecks: number[];
  spikePhaseCalls: number[];
  saveWrites: number;
  ossuaryUnlocks: number;
  illusoryUnlocks: number;
  setClosedGates(cols: number[]): void;
  setSpikePhase(fn: (col: number) => 0 | 1 | 2): void;
  setRng(rng: Rng): void;
  clearLogs(): void;
}

function makeRig(opts?: {
  ossuary?: boolean;
  closedGates?: number[];
  x?: number;
  y?: number;
}): AreaRig {
  const body: Body = {
    x: opts?.x ?? 2 * T,
    y: opts?.y ?? 4 * T,
    w: PLAYER_BODY.width,
    h: PLAYER_BODY.height,
    vx: 0,
    vy: 0,
    grounded: true,
  };
  const feel = new Feel(false);
  const save = emptySave();
  if (opts?.ossuary) save.progress.flags.ossuary = true;
  let rng: Rng = createRng(1017);

  const events: string[] = [];
  const sfxLog: Sfx[] = [];
  const stoneBursts: AreaRig['stoneBursts'] = [];
  const particles: AreaRig['particles'] = [];
  const crumbles: AreaRig['crumbles'] = [];
  const spikes: AreaRig['spikes'] = [];
  const gateChecks: number[] = [];
  const spikePhaseCalls: number[] = [];
  let closedGates = new Set<number>(opts?.closedGates ?? []);
  let spikePhaseFn: (col: number) => 0 | 1 | 2 = () => 0;
  let saveWrites = 0;
  let ossuaryUnlocks = 0;
  let illusoryUnlocks = 0;

  // Instrument feel.stop / feel.shake so tests can verify exact side-effect ordering.
  const origStop = feel.stop.bind(feel);
  feel.stop = (sec: number) => {
    events.push(`feel.stop(${sec})`);
    origStop(sec);
  };
  const origShake = feel.shake.bind(feel);
  feel.shake = (mag: number) => {
    events.push(`feel.shake(${mag})`);
    origShake(mag);
  };

  let grid!: AreaGrid;
  const host: AreaHost = {
    sfx(name) {
      sfxLog.push(name);
      events.push(`sfx(${name})`);
    },
    stoneBurst(x, y, n, speed, kind, life) {
      stoneBursts.push({ x, y, n, speed, kind, life });
      events.push(`stoneBurst(${x},${y},${n},${speed},${kind},${life})`);
    },
    emitParticle(x, y, vx, vy, life, color, size, kind) {
      particles.push({ x, y, vx, vy, life, color, size, kind });
      events.push(`emitParticle(${x},${y},${vx},${vy},${life},${color},${size},${kind})`);
    },
    writeSave() {
      saveWrites++;
      events.push(`writeSave(ossuary=${save.progress.flags.ossuary})`);
    },
    unlockOssuary() {
      ossuaryUnlocks++;
      events.push('unlockOssuary');
    },
    unlockIllusory() {
      illusoryUnlocks++;
      events.push('unlockIllusory');
    },
    addCrumble(c, r) {
      crumbles.push({ c, r });
      events.push(`addCrumble(${c},${r})`);
    },
    addSpike(c, r, timed) {
      spikes.push({ c, r, timed });
      events.push(`addSpike(${c},${r},${timed})`);
    },
    spikePhase(c) {
      spikePhaseCalls.push(c);
      return spikePhaseFn(c);
    },
    isGateClosed(col) {
      gateChecks.push(col);
      return closedGates.has(col);
    },
    get rng() {
      return rng;
    },
  };

  grid = new AreaGrid(body, feel, save, T, host);

  return {
    body,
    feel,
    save,
    grid,
    events,
    sfxLog,
    stoneBursts,
    particles,
    crumbles,
    spikes,
    gateChecks,
    spikePhaseCalls,
    get saveWrites() {
      return saveWrites;
    },
    get ossuaryUnlocks() {
      return ossuaryUnlocks;
    },
    get illusoryUnlocks() {
      return illusoryUnlocks;
    },
    setClosedGates(cols) {
      closedGates = new Set(cols);
    },
    setSpikePhase(fn) {
      spikePhaseFn = fn;
    },
    setRng(next) {
      rng = next;
    },
    clearLogs() {
      events.length = 0;
      sfxLog.length = 0;
      stoneBursts.length = 0;
      particles.length = 0;
      crumbles.length = 0;
      spikes.length = 0;
      gateChecks.length = 0;
      spikePhaseCalls.length = 0;
    },
  };
}

function makeSwing(): PlayerAttack {
  return { t: BLADE.activeStart, dir: 1, hit: new Set(), struck: false };
}

test('cellOfTile() maps every legend character across all four themes and build() scans in row-major order', () => {
  const themes: AreaDef['theme'][] = ['kingdom', 'interior', 'crypt', 'aurelheim'];
  for (const theme of themes) {
    for (const ch of ['#', 'B', 'P', 'M', 'R', 'K', 'T']) {
      assert.equal(cellOfTile(ch, theme), Cell.Solid, `${theme} ${ch}`);
    }
    // 'F' is Air only in Aurelheim (decorative foreground), Solid in Feilheim themes.
    assert.equal(cellOfTile('F', theme), theme === 'aurelheim' ? Cell.Air : Cell.Solid, `${theme} F`);

    for (const ch of ['=', 'C']) {
      assert.equal(cellOfTile(ch, theme), Cell.OneWay, `${theme} ${ch}`);
    }
    assert.equal(cellOfTile('X', theme), Cell.Solid, `${theme} X unbroken`);
    assert.equal(cellOfTile('X', theme, { crackedBroken: false }), Cell.Solid, `${theme} X explicit unbroken`);
    assert.equal(cellOfTile('X', theme, { crackedBroken: true }), Cell.Air, `${theme} X broken`);

    assert.equal(cellOfTile('G', theme), Cell.Air, `${theme} G default open`);
    assert.equal(cellOfTile('G', theme, { gateClosed: false }), Cell.Air, `${theme} G open`);
    assert.equal(cellOfTile('G', theme, { gateClosed: true }), Cell.Solid, `${theme} G closed`);

    for (const ch of ['^', 't', 'I', '.', '?']) {
      assert.equal(cellOfTile(ch, theme), Cell.Air, `${theme} ${ch}`);
    }
  }

  // Row-major scan, dynamic tile registration, host callbacks, gate lookup and live map.cell() view.
  const rig = makeRig({ ossuary: false, closedGates: [5] });
  const area = makeArea(
    [
      'ICX^tG',
      'G.F=R#',
    ],
    { theme: 'aurelheim' },
  );
  rig.grid.build(area);

  assert.deepEqual(rig.crumbles, [{ c: 1, r: 0 }]);
  assert.deepEqual(rig.spikes, [
    { c: 3, r: 0, timed: false },
    { c: 4, r: 0, timed: true },
  ]);
  assert.deepEqual(rig.gateChecks, [5, 0], 'isGateClosed queried only on G tiles in row-major order');
  assert.deepEqual(rig.grid.dyn, [
    { c: 0, r: 0, ch: 'I' },
    { c: 2, r: 0, ch: 'X' },
    { c: 4, r: 0, ch: 't' },
  ]);
  // Row 0: I(Air), C(OneWay), X(Solid), ^(Air), t(Air), G@5(Solid)
  assert.deepEqual(
    [0, 1, 2, 3, 4, 5].map((c) => rig.grid.map.cell(c, 0)),
    [Cell.Air, Cell.OneWay, Cell.Solid, Cell.Air, Cell.Air, Cell.Solid],
  );
  // Row 1 (aurelheim): G@0(Air), .(Air), F(Air in aurelheim), =(OneWay), R(Solid), #(Solid)
  assert.deepEqual(
    [0, 1, 2, 3, 4, 5].map((c) => rig.grid.map.cell(c, 1)),
    [Cell.Air, Cell.Air, Cell.Air, Cell.OneWay, Cell.Solid, Cell.Solid],
  );

  // map.cell() reflects live mutations to grid.cells (used by Traps, BossArena and Game).
  rig.grid.cells[1 * area.cols + 1] = Cell.Solid;
  assert.equal(rig.grid.map.cell(1, 1), Cell.Solid);
  rig.grid.cells[1 * area.cols + 1] = Cell.Air;
  assert.equal(rig.grid.map.cell(1, 1), Cell.Air);

  // Rebuilding with ossuary flag set makes 'X' Air, omits 'X' from dyn, and allocates a fresh cracked object.
  const firstCracked = rig.grid.cracked;
  rig.save.progress.flags.ossuary = true;
  rig.grid.build(area);
  assert.notEqual(rig.grid.cracked, firstCracked);
  assert.deepEqual(rig.grid.cracked, { hits: 0, broken: true, shake: 0 });
  assert.equal(rig.grid.map.cell(2, 0), Cell.Air);
  assert.deepEqual(rig.grid.dyn, [
    { c: 0, r: 0, ch: 'I' },
    { c: 4, r: 0, ch: 't' },
  ]);

  // Cross-check real Hollow Crypt layout against tests/balance-baseline.json counts.
  const cryptDef = crypt();
  const unbeatenCols = BASELINE.browser.areaTrace.builds.cryptUnbeaten.split('|');
  const beatenCols = BASELINE.browser.areaTrace.builds.cryptBeaten.split('|');

  const [gEnt, gExit] = cryptDef.arena!.gates;
  const cRig = makeRig({ ossuary: false, closedGates: [gExit] });
  cRig.grid.build(cryptDef);
  assert.equal(cRig.grid.map.cols, 288);
  assert.equal(cRig.grid.map.rows, 15);
  assert.equal(cRig.grid.dyn.length, parseCountedHash(unbeatenCols[2]));
  assert.equal(cRig.grid.rims.length, parseCountedHash(unbeatenCols[3]));
  assert.equal(cRig.crumbles.length, parseCountedHash(unbeatenCols[4]));
  assert.equal(cRig.spikes.length, parseCountedHash(unbeatenCols[5]));
  assert.deepEqual(
    [3, 4, 5].map((r) => cRig.grid.map.cell(103, r)),
    [Cell.Solid, Cell.Solid, Cell.Solid],
  );
  assert.equal(cRig.grid.map.cell(gEnt, 8), Cell.Air);
  assert.equal(cRig.grid.map.cell(gExit, 8), Cell.Solid);

  cRig.clearLogs();
  cRig.save.progress.flags.ossuary = true;
  cRig.setClosedGates([]);
  cRig.grid.build(cryptDef);
  assert.equal(cRig.grid.dyn.length, parseCountedHash(beatenCols[2]));
  assert.equal(cRig.grid.rims.length, parseCountedHash(beatenCols[3]));
  assert.deepEqual(
    [3, 4, 5].map((r) => cRig.grid.map.cell(103, r)),
    [Cell.Air, Cell.Air, Cell.Air],
  );
  assert.equal(cRig.grid.map.cell(gExit, 8), Cell.Air);
});

test('crypt rims cover #, B and = beneath ., ^ or t, close at right edge, skip row 0 and non-crypt themes', () => {
  const tiles = [
    '#B=.....', // row 0: never produces rims
    '.^t#CX..', // open above: cols 0,1,2,6,7; non-open: cols 3(#),4(C),5(X)
    '#B=#B=B#', // row 2: standing at 0,1,2 (open above -> run 0..3); 3,4,5 (non-open above); 6,7 (open above -> run 6..8 closes at cols)
    '........', // all open above
    'CXIFP#B=', // row 4: only #, B, = (cols 5..8) stand; C, X, I, F, P do not
  ];

  const rig = makeRig();
  rig.grid.build(makeArea(tiles, { theme: 'crypt' }));
  assert.deepEqual(rig.grid.rims, [
    [3 * T, 1 * T, 1 * T], // row 1 col 3 '#' under row 0 '.'; row 0 itself produces none
    [0 * T, 2 * T, 3 * T],
    [6 * T, 2 * T, 2 * T],
    [5 * T, 4 * T, 3 * T],
  ]);

  // Non-crypt themes produce zero rims even on the exact same tile grid.
  for (const theme of ['kingdom', 'interior', 'aurelheim'] as const) {
    rig.grid.build(makeArea(tiles, { theme }));
    assert.deepEqual(rig.grid.rims, [], `theme ${theme} must produce no rims`);
  }
});

test('random groups draw (members - 1) rolls in Object.entries order, keep first n, and preserve entity order', () => {
  const entities: EntityDef[] = [
    { kind: 'torch', x: 10, y: 10 },
    { kind: 'urn', x: 20, y: 10, group: 'a' },
    { kind: 'urn', x: 30, y: 10, group: 'b' },
    { kind: 'urn', x: 40, y: 10, group: 'a' },
    { kind: 'torch', x: 50, y: 10 },
    { kind: 'urn', x: 60, y: 10, group: 'b' },
    { kind: 'urn', x: 70, y: 10, group: 'a' },
    { kind: 'urn', x: 80, y: 10, group: 'b' },
    { kind: 'urn', x: 90, y: 10, group: 'a' },
  ];
  const area = makeArea(['....', '####'], {
    entities,
    groups: { a: 2, b: 1 },
  });

  // Identity Fisher-Yates (rolls near 1 => j = i): keeps FIRST n members (20, 40 for 'a'; 30 for 'b'), not last n.
  const rig = makeRig();
  const idRun = withRolls(rig, [0.999, 0.999, 0.999, 0.999, 0.999], () => rig.grid.build(area));
  assert.equal(idRun.calls, 3 + 2, 'exact (members - 1) rolls per group');
  assert.deepEqual(
    idRun.result.map((e) => e.x),
    [10, 20, 30, 40, 50],
    'ungrouped kept, first n kept per group, original array order preserved',
  );

  // Zero rolls rotate Fisher-Yates predictably:
  // 'a' = [20,40,70,90]: i=3,j=0 -> [90,40,70,20]; i=2,j=0 -> [70,40,90,20]; i=1,j=0 -> [40,70,90,20] -> first 2: 40, 70
  // 'b' = [30,60,80]: i=2,j=0 -> [80,60,30]; i=1,j=0 -> [60,80,30] -> first 1: 60
  const zeroRun = withRolls(rig, [0, 0, 0, 0, 0], () => rig.grid.build(area));
  assert.equal(zeroRun.calls, 5);
  assert.deepEqual(
    zeroRun.result.map((e) => e.x),
    [10, 40, 50, 60, 70],
    'shuffled picks still returned in original area.entities order',
  );

  // Different rolls per group pin Object.entries(groups) order: reversing a/b would keep [30] and [40, 70] instead.
  // Forward ('a' then 'b'): 'a' gets [0.999, 0.999, 0.999] -> [20, 40]; 'b' gets [0, 0] -> [60].
  const orderRun = withRolls(rig, [0.999, 0.999, 0.999, 0, 0], () => rig.grid.build(area));
  assert.equal(orderRun.calls, 5);
  assert.deepEqual(
    orderRun.result.map((e) => e.x),
    [10, 20, 40, 50, 60],
    'group order follows Object.entries(groups), not reversed',
  );

  // Real crypt() groups: verify exact draw count and per-group kept counts.
  const cryptDef = crypt();
  const expectedDraws = Object.entries(cryptDef.groups ?? {}).reduce((sum, [g]) => {
    const count = cryptDef.entities.filter((e) => e.group === g).length;
    return sum + Math.max(0, count - 1);
  }, 0);
  const cryptRolls = Array<number>(expectedDraws).fill(0.5);
  const cryptRun = withRolls(rig, cryptRolls, () => rig.grid.build(cryptDef));
  assert.equal(cryptRun.calls, expectedDraws);
  for (const [group, n] of Object.entries(cryptDef.groups ?? {})) {
    const keptInGroup = cryptRun.result.filter((e) => e.group === group);
    assert.equal(keptInGroup.length, n, `group ${group} should keep ${n}`);
  }
});

test('groundBelow() from a spawn row finds the floor beneath it in an area taller than the view (T-053)', () => {
  const rows = ['....', '....', '....', '####'];
  for (let r = 4; r < 30; r++) rows.push(r === 24 ? '####' : r > 24 ? '####' : '....');
  const rig = makeRig();
  rig.grid.build(makeArea(rows));
  assert.equal(rig.grid.map.rows, 30);
  assert.equal(rig.grid.groundBelow(T + 4), 3 * T, 'from the top: the first floor');
  assert.equal(rig.grid.groundBelow(T + 4, 4), 24 * T, 'from row 4: the floor 20 rows lower');
  assert.equal(rig.grid.solidAt(T + 4, 29 * T + 2), true);
  assert.equal(rig.grid.solidAt(T + 4, 20 * T), false);
});

test('groundBelow() with a body height stands a buried spawn on top of the blocks set on it (BUG-006)', () => {
  // A spawn row 2 above the floor (row 6), with a cave far below (rows 12–13) and ward stone under it.
  const base = (): string[] => {
    const rows: string[] = [];
    for (let r = 0; r < 16; r++) rows.push(r < 6 ? '....' : r === 12 || r === 13 ? '....' : '####');
    return rows;
  };
  const set = (rows: string[], r: number): void => { rows[r] = '#' + rows[r].slice(1); };
  const H = 22; // the wanderer: two tiles tall
  const rig = makeRig();
  rig.grid.build(makeArea(base()));
  assert.equal(rig.grid.groundBelow(4, 4, H), 6 * T, 'unbuilt: the same floor as without a height');
  assert.equal(rig.grid.groundBelow(4, 4), 6 * T);
  for (const [blocks, top] of [[[5], 5], [[4, 5], 4], [[3, 4, 5], 3]] as const) {
    const rows = base();
    for (const r of blocks) set(rows, r);
    rig.grid.build(makeArea(rows));
    const feet = rig.grid.groundBelow(4, 4, H);
    assert.equal(feet, top * T, `blocks on rows ${blocks.join(', ')}: on top of them`);
    for (let y = feet - H; y < feet; y += 4) assert.equal(rig.grid.solidAt(4, y), false, 'the body stands in open air');
  }
  // Blocks above and below a spawn row left open (three set down, the middle one dug again): the gap is too low for
  // a body two tiles tall, so it stands on top of the pile, not through the ground beneath it.
  const gap = base();
  set(gap, 3);
  set(gap, 5);
  rig.grid.build(makeArea(gap));
  assert.equal(rig.grid.groundBelow(4, 4), 5 * T, 'without a height: the block under the gap');
  assert.equal(rig.grid.groundBelow(4, 4, H), 3 * T, 'with a height: on top of the pile');
  // A floor with one free row under a ledge is no place for the body either: it stands on the ledge.
  const low = ['....', '#...', '....', '#...', '....', '....', '####'];
  rig.grid.build(makeArea(low));
  assert.equal(rig.grid.groundBelow(4, 2), 3 * T, 'without a height: the first floor, one row under a ledge');
  assert.equal(rig.grid.groundBelow(4, 2, H), 1 * T, 'with a height: the nearest floor above with room');
});

test('groundBelow(), solidAt() and groundAt() handle ceilings, OneWay, edges, corners and fallthrough', () => {
  const area = makeArea([
    '####.#', // r=0: solid ceiling on cols 0..3, 5; air at col 4
    '###..#', // r=1: solid ceiling continues on cols 0..2, 5
    '##=..#', // r=2: OneWay on col 2
    '#..=.#', // r=3: OneWay on col 3
    '#.##.#', // r=4: solid floor on col 0 (ceiling never opened!), col 2 (under OneWay), col 3 (under OneWay)
    '#....#', // r=5: solid continues on col 0, 5; air on 1..4
  ]);
  const rig = makeRig();
  rig.grid.build(area);

  // groundBelow():
  assert.equal(rig.grid.groundBelow(0 * T + 4), 6 * T, 'all-solid column returns rows * T');
  assert.equal(rig.grid.groundBelow(1 * T + 4), 6 * T, 'ceiling then air to bottom returns rows * T (not (rows-1)*T)');
  assert.equal(rig.grid.groundBelow(2 * T + 4), 4 * T, 'skips ceiling and OneWay, finds Solid under non-Solid');
  assert.equal(rig.grid.groundBelow(3 * T + 4), 4 * T, 'finds Solid beneath OneWay at r=3');
  assert.equal(rig.grid.groundBelow(4 * T + 4), 6 * T, 'all-air column returns rows * T');
  assert.equal(rig.grid.groundBelow(5 * T + 4), 6 * T, 'solid wall returns rows * T');
  // T-053: looking down from a given row (the spawn rows of tall areas); rows below 1 start at 1, as before.
  assert.equal(rig.grid.groundBelow(2 * T + 4, 3), 4 * T, 'from row 3 the same floor');
  assert.equal(rig.grid.groundBelow(2 * T + 4, 5), 6 * T, 'from below the floor, none');
  assert.equal(rig.grid.groundBelow(2 * T + 4, 0), 4 * T, 'row 0 starts at row 1');

  const cols = area.cols;
  const rows = area.rows;
  // Past all four edges (noting x-edge checks precede r < 0).
  assert.equal(rig.grid.solidAt(-1, 2 * T), true, 'left edge solidAt');
  assert.equal(rig.grid.groundAt(-1, 2 * T), true, 'left edge groundAt');
  assert.equal(rig.grid.solidAt(cols * T, 2 * T), true, 'right edge solidAt');
  assert.equal(rig.grid.groundAt(cols * T, 2 * T), true, 'right edge groundAt');
  assert.equal(rig.grid.solidAt(-1, -1), true, 'top-left outside x wins over r < 0 in solidAt');
  assert.equal(rig.grid.groundAt(-1, -1), true, 'top-left outside x wins over r < 0 in groundAt');
  assert.equal(rig.grid.solidAt(cols * T, -1), true, 'top-right outside x wins over r < 0 in solidAt');
  assert.equal(rig.grid.groundAt(cols * T, -1), true, 'top-right outside x wins over r < 0 in groundAt');
  assert.equal(rig.grid.solidAt(2 * T, -1), false, 'above row 0 is open in solidAt');
  assert.equal(rig.grid.groundAt(2 * T, -1), false, 'above row 0 is open in groundAt');
  assert.equal(rig.grid.solidAt(4 * T, rows * T), true, 'below bottom row is solid in solidAt');
  assert.equal(rig.grid.groundAt(4 * T, rows * T), true, 'below bottom row is ground in groundAt');

  // Four inside corners: (0,0)=Solid, (5,0)=Solid, (0,5)=Solid, (5,5)=Solid, and adjacent interior cells.
  assert.equal(rig.grid.solidAt(0, 0), true);
  assert.equal(rig.grid.solidAt(cols * T - 0.01, 0), true);
  assert.equal(rig.grid.solidAt(0, rows * T - 0.01), true);
  assert.equal(rig.grid.solidAt(cols * T - 0.01, rows * T - 0.01), true);
  assert.equal(rig.grid.groundAt(0, 0), true);
  assert.equal(rig.grid.groundAt(cols * T - 0.01, rows * T - 0.01), true);

  // Air vs Solid vs OneWay.
  // Air at (4, 0)
  assert.equal(rig.grid.solidAt(4 * T + 1, 1), false);
  assert.equal(rig.grid.groundAt(4 * T + 1, 1), false);
  // Solid at (2, 4)
  assert.equal(rig.grid.solidAt(2 * T + 1, 4 * T + 1), true);
  assert.equal(rig.grid.groundAt(2 * T + 1, 4 * T + 1), true);
  // OneWay at (2, 2)
  assert.equal(rig.grid.solidAt(2 * T + 1, 2 * T + 1), false);
  assert.equal(rig.grid.groundAt(2 * T + 1, 2 * T + 1), true);
});

test('hollow wall strikeHollowWall(), hitWall() (all 9 effects in order) and tickWallShake() match BLADE and baseline', () => {
  const rig = makeRig({ ossuary: false });
  const area = makeArea([
    '......',
    '......',
    '......',
    '...X..',
    '...X..',
    '...X..',
    '..=t..',
  ]);
  rig.grid.build(area);
  rig.clearLogs();

  assert.deepEqual(rig.grid.cracked, { hits: 0, broken: false, shake: 0 });
  const wallBox = { x: 2 * T + 8, y: 3 * T + 4, w: 16, h: 32 }; // overlaps (3,3) and (3,4)
  const missBox = { x: 0, y: 0, w: 16, h: 16 };

  // Non-overlapping swing does nothing.
  const missSwing = makeSwing();
  rig.grid.strikeHollowWall(missBox, missSwing);
  assert.equal(rig.grid.cracked.hits, 0);
  assert.equal(missSwing.hit.size, 0);
  assert.deepEqual(rig.events, []);

  // Swing 1: overlaps two 'X' tiles, must hit once only, and repeat call with same swing must be ignored.
  const s1 = makeSwing();
  rig.grid.strikeHollowWall(wallBox, s1);
  assert.equal(s1.hit.has(rig.grid.cracked), true);
  rig.grid.strikeHollowWall(wallBox, s1);
  assert.equal(rig.grid.cracked.hits, 1);
  assert.equal(rig.grid.cracked.broken, false);
  assert.equal(rig.grid.cracked.shake, 0.2);
  assert.equal(rig.feel.hitstop, 0.05);
  assert.deepEqual(rig.events, [
    'sfx(hit)',
    'feel.stop(0.05)',
    'feel.shake(0.15)',
    `stoneBurst(${3 * T + 8},${3 * T + 24},8,90,4,0.7)`,
  ]);
  assert.equal(rig.save.progress.flags.ossuary, false);
  assert.equal(rig.saveWrites, 0);
  assert.equal(rig.ossuaryUnlocks, 0);

  // Swing 2: still unbroken (BLADE.crackedWallHits === 3).
  assert.equal(BLADE.crackedWallHits, 3);
  rig.clearLogs();
  rig.grid.strikeHollowWall(wallBox, makeSwing());
  assert.equal(rig.grid.cracked.hits, 2);
  assert.equal(rig.grid.cracked.broken, false);
  assert.equal(rig.grid.dyn.filter((d) => d.ch === 'X').length, 3);

  // Swing 3 (breaking hit): verify exact order of all 9 effects and live cell clearing before each burst.
  rig.clearLogs();
  const origBurst = rig.grid.host.stoneBurst;
  const cellsAtBreakBursts: Cell[] = [];
  rig.grid.host.stoneBurst = (x, y, n, speed, kind, life) => {
    origBurst(x, y, n, speed, kind, life);
    if (n === 12) {
      const c = Math.floor((x - 8) / T);
      const r = Math.floor((y - 8) / T);
      cellsAtBreakBursts.push(rig.grid.map.cell(c, r));
    }
  };

  rig.grid.strikeHollowWall(wallBox, makeSwing());
  assert.equal(rig.grid.cracked.hits, BLADE.crackedWallHits);
  assert.equal(rig.grid.cracked.broken, true);
  assert.equal(rig.grid.cracked.shake, 0.2);
  assert.deepEqual(cellsAtBreakBursts, [Cell.Air, Cell.Air, Cell.Air]);
  assert.deepEqual(
    [3, 4, 5].map((r) => rig.grid.map.cell(3, r)),
    [Cell.Air, Cell.Air, Cell.Air],
  );
  assert.deepEqual(rig.grid.dyn, [{ c: 3, r: 6, ch: 't' }], 'drops X tiles while preserving non-X dyn entries');
  assert.equal(rig.save.progress.flags.ossuary, true);
  assert.equal(rig.saveWrites, 1);
  assert.equal(rig.ossuaryUnlocks, 1);
  assert.deepEqual(rig.events, [
    'sfx(hit)',
    'feel.stop(0.05)',
    'feel.shake(0.15)',
    `stoneBurst(${3 * T + 8},${3 * T + 24},8,90,4,0.7)`,
    `stoneBurst(${3 * T + 8},${3 * T + 8},12,120,4,1)`,
    `stoneBurst(${3 * T + 8},${4 * T + 8},12,120,4,1)`,
    `stoneBurst(${3 * T + 8},${5 * T + 8},12,120,4,1)`,
    'writeSave(ossuary=true)',
    'sfx(crumble)',
    'feel.shake(0.4)',
    'unlockOssuary',
  ]);

  // Further swings after break are ignored completely.
  rig.clearLogs();
  const afterSwing = makeSwing();
  rig.grid.strikeHollowWall(wallBox, afterSwing);
  assert.equal(rig.grid.cracked.hits, BLADE.crackedWallHits);
  assert.equal(afterSwing.hit.size, 0);
  assert.deepEqual(rig.events, []);

  // tickWallShake(): matches the first baseline break frame after one 1/60 s tick, and stops once <= 0.
  const breakFrame = BASELINE.browser.areaTrace.hollowWall.find((row) => {
    const c = row.split('|')[2].split(',');
    return Number(c[0]) === BLADE.crackedWallHits && Number(c[1]) === 1;
  });
  assert.ok(breakFrame, 'baseline contains the hollow-wall break frame');
  const baselineBreakCracked = breakFrame.split('|')[2].split(',');
  assert.equal(Number(baselineBreakCracked[0]), BLADE.crackedWallHits);
  assert.equal(Number(baselineBreakCracked[1]), 1);
  rig.grid.tickWallShake(DT);
  assert.equal(rig.grid.cracked.shake, Number(baselineBreakCracked[2]));

  // Drive shake below 0 and confirm subsequent ticks do not keep decrementing.
  for (let i = 0; i < 12; i++) rig.grid.tickWallShake(DT);
  const settled = rig.grid.cracked.shake;
  assert.ok(settled <= 0, `expected shake <= 0 after 13 ticks, got ${settled}`);
  rig.grid.tickWallShake(DT);
  assert.equal(rig.grid.cracked.shake, settled, 'shake stops decrementing once <= 0');

  // Pin all four strict overlap() edges of a single 'X' tile (3,4) = [48, 64) x [64, 80) to 1 px.
  const singleXArea = makeArea([
    '......',
    '......',
    '......',
    '......',
    '...X..',
    '......',
  ]);
  const edgeCases: Array<{ label: string; miss: { x: number; y: number; w: number; h: number }; hit: { x: number; y: number; w: number; h: number } }> = [
    { label: 'left', miss: { x: 3 * T - 1, y: 4 * T + 4, w: 1, h: 1 }, hit: { x: 3 * T, y: 4 * T + 4, w: 1, h: 1 } },
    { label: 'right', miss: { x: 4 * T, y: 4 * T + 4, w: 1, h: 1 }, hit: { x: 4 * T - 1, y: 4 * T + 4, w: 1, h: 1 } },
    { label: 'top', miss: { x: 3 * T + 4, y: 4 * T - 1, w: 1, h: 1 }, hit: { x: 3 * T + 4, y: 4 * T, w: 1, h: 1 } },
    { label: 'bottom', miss: { x: 3 * T + 4, y: 5 * T, w: 1, h: 1 }, hit: { x: 3 * T + 4, y: 5 * T - 1, w: 1, h: 1 } },
  ];
  for (const ec of edgeCases) {
    const eRig = makeRig({ ossuary: false });
    eRig.grid.build(singleXArea);
    eRig.grid.strikeHollowWall(ec.miss, makeSwing());
    assert.equal(eRig.grid.cracked.hits, 0, `${ec.label} touching edge must miss`);
    eRig.grid.strikeHollowWall(ec.hit, makeSwing());
    assert.equal(eRig.grid.cracked.hits, 1, `${ec.label} 1 px inside edge must hit`);
  }

  // Each hollow-wall row (3, 4 and 5) can be hit on its own while the other two are out of reach.
  for (const row of [3, 4, 5]) {
    const rRig = makeRig({ ossuary: false });
    rRig.grid.build(area);
    rRig.grid.strikeHollowWall({ x: 3 * T + 4, y: row * T + 4, w: 4, h: 4 }, makeSwing());
    assert.equal(rRig.grid.cracked.hits, 1, `row ${row} 'X' tile must be hittable on its own`);
  }
});

test('emitHollowWallDust() rolls once unbroken even without X, enforces strict < threshold, r===5, <200px, and skips broken', () => {
  const rig = makeRig({ ossuary: false, x: 10 * T });

  // Area with NO 'X' tiles still consumes 1 Math.random() call per frame while unbroken.
  rig.grid.build(makeArea(['....', '####']));
  const noX = withRandom([0], () => rig.grid.emitHollowWallDust(DT, 1));
  assert.equal(noX.calls, 1);
  assert.equal(rig.particles.length, 0);

  // Area with X at rows 3, 4, 5 at col 20 (x = 320):
  const tiles = [
    '.'.repeat(30),
    '.'.repeat(30),
    '.'.repeat(30),
    '.'.repeat(20) + 'X' + '.'.repeat(9),
    '.'.repeat(20) + 'X' + '.'.repeat(9),
    '.'.repeat(20) + 'X' + '.'.repeat(9),
  ];
  rig.grid.build(makeArea(tiles));
  const threshold = DT * 1.2 * 1;

  // At exact threshold (strict '<'): does NOT emit and makes only 1 roll.
  rig.body.x = 20 * T;
  const atBoundary = withRandom([threshold], () => rig.grid.emitHollowWallDust(DT, 1));
  assert.equal(atBoundary.calls, 1);
  assert.equal(rig.particles.length, 0);

  // Below threshold, right at |c*T - body.x| === 200 (strict '<'): does NOT emit (still 1 roll).
  rig.body.x = 20 * T - 200;
  const atDist200Left = withRandom([threshold - 1e-9], () => rig.grid.emitHollowWallDust(DT, 1));
  assert.equal(atDist200Left.calls, 1);
  assert.equal(rig.particles.length, 0);
  rig.body.x = 20 * T + 200;
  const atDist200Right = withRandom([threshold - 1e-9], () => rig.grid.emitHollowWallDust(DT, 1));
  assert.equal(atDist200Right.calls, 1);
  assert.equal(rig.particles.length, 0);

  // Just inside 200 px: emits ONLY for r === 5 (not r === 3 or r === 4) with exact particle args.
  rig.body.x = 20 * T - 199.9;
  const inside = withRandom([threshold - 1e-9, 0.25], () => rig.grid.emitHollowWallDust(DT, 1));
  assert.equal(inside.calls, 2);
  assert.deepEqual(rig.particles, [
    {
      x: 20 * T + 4 + 0.25 * 8,
      y: 5 * T + 15,
      vx: 0,
      vy: 10,
      life: 1.4,
      color: '#6a6976',
      size: 1,
      kind: 1,
    },
  ]);

  // Reduced motion rate 0.3 lowers threshold to dt * 1.2 * 0.3.
  rig.clearLogs();
  const reducedThresh = DT * 1.2 * 0.3;
  const reducedMiss = withRandom([reducedThresh], () => rig.grid.emitHollowWallDust(DT, 0.3));
  assert.equal(reducedMiss.calls, 1);
  assert.equal(rig.particles.length, 0);
  const reducedHit = withRandom([reducedThresh - 1e-9, 0.5], () => rig.grid.emitHollowWallDust(DT, 0.3));
  assert.equal(reducedHit.calls, 2);
  assert.equal(rig.particles.length, 1);
  assert.equal(rig.particles[0].x, 20 * T + 4 + 0.5 * 8);

  // Once broken: zero Math.random() draws and zero emissions.
  rig.clearLogs();
  rig.grid.cracked.broken = true;
  const brokenCall = withRandom([], () => rig.grid.emitHollowWallDust(DT, 1));
  assert.equal(brokenCall.calls, 0);
  assert.equal(rig.particles.length, 0);
});

test('addWallLight() lights only unbroken row-4 X tiles at (c*T+8-camX, r*T+8-camY, 14, 0.35)', () => {
  const rig = makeRig({ ossuary: false });
  rig.grid.build(
    makeArea([
      '......',
      '......',
      '......',
      '...X..',
      '.I.Xt.',
      '...X..',
    ]),
  );

  const lights: Array<[number, number, number, number]> = [];
  const fakeLighting = {
    light(x: number, y: number, r: number, s: number) {
      lights.push([x, y, r, s]);
    },
  } as unknown as Lighting;

  rig.grid.addWallLight(fakeLighting, 10, 5);
  assert.deepEqual(lights, [[3 * T + 8 - 10, 4 * T + 8 - 5, 14, 0.35]]);

  // Once broken, emits no wall lights.
  lights.length = 0;
  rig.grid.cracked.broken = true;
  rig.grid.addWallLight(fakeLighting, 10, 5);
  assert.deepEqual(lights, []);
});

test('checkIllusoryWall() requires kingdom, reads area.tiles at player centre, triggers once and survives rebuilds', () => {
  const tiles = [
    '......',
    '......',
    '..II..',
    '..II..',
    '######',
  ];
  const kingdomArea = makeArea(tiles, { id: 'kingdom', theme: 'kingdom' });
  const cryptArea = makeArea(tiles, { id: 'crypt', theme: 'crypt' });

  const rig = makeRig();
  rig.grid.build(cryptArea);
  // Place player centre squarely inside 'I' at (2, 2), but in crypt: must NOT trigger.
  rig.body.x = 2 * T + 3;
  rig.body.y = 2 * T - 3; // centre y = 2*T - 3 + 11 = 2*T + 8 -> row 2
  rig.grid.checkIllusoryWall(cryptArea);
  assert.equal(rig.grid.illusoryFound, false);
  assert.equal(rig.illusoryUnlocks, 0);

  // Switch to kingdom.
  rig.grid.build(kingdomArea);

  // Left edge (body.x) inside col 3 'I', but centre (body.x + 5) is in col 4 '.': must NOT trigger.
  rig.body.x = 4 * T - 5; // left edge 59 (col 3), centre 64 (col 4)
  rig.body.y = 2 * T - 3; // centre row 2
  rig.grid.checkIllusoryWall(kingdomArea);
  assert.equal(rig.grid.illusoryFound, false);

  // Feet (body.y + 22) inside row 2 'I', but centre (body.y + 11) is in row 1 '.': must NOT trigger.
  rig.body.x = 2 * T + 3; // centre col 2
  rig.body.y = 2 * T - 12; // centre y = 2*T - 1 (row 1), feet y = 2*T + 10 (row 2)
  rig.grid.checkIllusoryWall(kingdomArea);
  assert.equal(rig.grid.illusoryFound, false);

  // Move centre 1 px down into row 2 'I' (even though cells for 'I' is Air — reads area.tiles).
  assert.equal(rig.grid.map.cell(2, 2), Cell.Air);
  rig.body.y = 2 * T - 11; // centre y = 2*T (row 2)
  rig.clearLogs();
  rig.grid.checkIllusoryWall(kingdomArea);
  assert.equal(rig.grid.illusoryFound, true);
  assert.equal(rig.illusoryUnlocks, 1);
  assert.deepEqual(rig.events, ['unlockIllusory', 'sfx(door)']);

  // Calling again does not re-trigger.
  rig.clearLogs();
  rig.grid.checkIllusoryWall(kingdomArea);
  assert.equal(rig.illusoryUnlocks, 1);
  assert.deepEqual(rig.events, []);

  // Rebuilding another area and returning to kingdom preserves illusoryFound === true and does not re-fire.
  rig.grid.build(makeArea(['....', '####'], { id: 'hall', theme: 'interior' }));
  assert.equal(rig.grid.illusoryFound, true);
  rig.grid.build(kingdomArea);
  assert.equal(rig.grid.illusoryFound, true);
  rig.grid.checkIllusoryWall(kingdomArea);
  assert.equal(rig.illusoryUnlocks, 1);
  assert.deepEqual(rig.events, []);
});

test('drawDynamicTiles() and drawRims() honour tile art, alpha, jitter, rattle, reduced motion and exact view culling', () => {
  const tiles = [
    'I.........', // r=0: I at (0,0) has out-of-bounds above -> floor art
    '=.X.......', // r=1: '=' above (0,2), X at (2,1)
    'I.X.t....I', // r=2: I at (0,2) has '=' above -> floor; X at (2,2); t at (4,2); I at (9,2) has '.' above -> floor
    'I...t.....', // r=3: I at (0,3) has 'I' above -> wall art; t at (4,3)
    '##########',
  ];
  const area = makeArea(tiles, { id: 'kingdom', theme: 'crypt' });
  const rig = makeRig({ ossuary: false });
  rig.grid.build(area);

  type DrawCall = { name: string; x: number; y: number; flip: boolean | undefined; alpha: number | undefined };
  const calls: DrawCall[] = [];
  const makeRenderer = (w: number) =>
    ({
      w,
      draw(name: string, x: number, y: number, flip?: boolean, alpha?: number) {
        calls.push({ name, x, y, flip, alpha });
      },
    }) as unknown as Renderer;

  // Choose time where sin(time * 80) and sin(time * 70) round to non-zero (+1 / -1).
  const time = 0.02;
  const expectedJitter = Math.round(Math.sin(time * 80));
  const expectedRattle = Math.round(Math.sin(time * 70));
  assert.notEqual(expectedJitter, 0);
  assert.notEqual(expectedRattle, 0);

  // Full view: camX=0, w=200 covers cols 0..9. Uncracked (hits=0), shake=0, spike phase=1, illusoryFound=false.
  rig.setSpikePhase(() => 1);
  rig.grid.drawDynamicTiles(makeRenderer(200), area, 0, 4, time, false);

  assert.deepEqual(calls, [
    { name: `tile.crypt-floor-${(0 * 7 + 0 * 3) % 3}`, x: 0, y: -4, flip: false, alpha: 1 },
    { name: 'tile.crypt-cracked-0', x: 2 * T, y: 1 * T - 4, flip: undefined, alpha: undefined },
    { name: `tile.crypt-floor-${(0 * 7 + 2 * 3) % 3}`, x: 0, y: 2 * T - 4, flip: false, alpha: 1 },
    { name: 'tile.crypt-cracked-0', x: 2 * T, y: 2 * T - 4, flip: undefined, alpha: undefined },
    { name: 'tile.spikes-1', x: 4 * T + expectedRattle, y: 2 * T - 4 + T - 12, flip: undefined, alpha: undefined },
    { name: `tile.crypt-floor-${(9 * 7 + 2 * 3) % 3}`, x: 9 * T, y: 2 * T - 4, flip: false, alpha: 1 },
    { name: `tile.crypt-wall-2-${(3 & 1) * 2 + (0 & 1)}`, x: 0, y: 3 * T - 4, flip: false, alpha: 1 },
    { name: 'tile.spikes-1', x: 4 * T + expectedRattle, y: 3 * T - 4 + T - 12, flip: undefined, alpha: undefined },
  ]);

  // After hit (hits=1, shake=0.2) and illusoryFound=true:
  // Normal motion: cracked-1 + jitter, alpha 0.45, rattle in phase 1 (not in phase 2).
  rig.grid.cracked.hits = 1;
  rig.grid.cracked.shake = 0.2;
  rig.grid.illusoryFound = true;
  rig.setSpikePhase(() => 2);
  calls.length = 0;
  rig.grid.drawDynamicTiles(makeRenderer(200), area, 0, 0, time, false);
  const xDraw = calls.find((c) => c.name.startsWith('tile.crypt-cracked-'));
  assert.deepEqual(xDraw, { name: 'tile.crypt-cracked-1', x: 2 * T + expectedJitter, y: 1 * T, flip: undefined, alpha: undefined });
  const iDraw = calls.find((c) => c.name.startsWith('tile.crypt-wall-2-'));
  assert.equal(iDraw?.alpha, 0.45);
  const tPhase2 = calls.find((c) => c.name === 'tile.spikes-2');
  assert.equal(tPhase2?.x, 4 * T, 'phase 2 never rattles');

  // Reduced motion suppresses both cracked-wall jitter and phase-1 spike rattle.
  rig.setSpikePhase(() => 1);
  calls.length = 0;
  rig.grid.drawDynamicTiles(makeRenderer(200), area, 0, 0, time, true);
  assert.equal(calls.find((c) => c.name === 'tile.crypt-cracked-1')?.x, 2 * T, 'reduced motion suppresses cracked jitter');
  assert.equal(calls.find((c) => c.name === 'tile.spikes-1')?.x, 4 * T, 'reduced motion suppresses spike rattle');

  // View culling boundary: d.c * T > camX - T && d.c * T < camX + w + T.
  // With camX = 1 * T (16) and w = 7 * T (112):
  //   camX - T = 0  -> col 0 (0) is excluded (0 > 0 is false), col 2 (32) is included
  //   camX + w + T = 9 * T (144) -> col 9 (144) is excluded (144 < 144 is false)
  calls.length = 0;
  rig.grid.drawDynamicTiles(makeRenderer(7 * T), area, 1 * T, 0, time, true);
  assert.deepEqual(
    calls.map((c) => c.x + 1 * T),
    [2 * T, 2 * T, 4 * T, 4 * T],
  );
  // Nudge camX by -1 (camX = 15) -> col 0 (0 > -1) enters; nudge w by +1 (camX+w+T = 145) -> col 9 (144 < 145) enters.
  calls.length = 0;
  rig.grid.drawDynamicTiles(makeRenderer(7 * T + 2), area, 1 * T - 1, 0, time, true);
  assert.equal(calls.length, 8, 'both boundary cols enter when shifted by 1 px');

  // drawRims() exact culling: x + len > camX && x < camX + w.
  const rimArea = makeArea(
    [
      '..........',
      '.##...##..',
    ],
    { theme: 'crypt' },
  );
  rig.grid.build(rimArea);
  // Rims: [16, 16, 32] (ends at 48) and [96, 16, 32] (starts at 96).
  assert.deepEqual(rig.grid.rims, [
    [16, 16, 32],
    [96, 16, 32],
  ]);

  const edges: Array<[number, number, number, number]> = [];
  const fakeL = {
    edge(x: number, y: number, len: number, s: number) {
      edges.push([x, y, len, s]);
    },
  } as unknown as Lighting;

  // camX = 48, w = 48 => [16..48] has x+len===camX (culled), [96..128] has x===camX+w (culled).
  rig.grid.drawRims(fakeL, 48, 4, 48, 0.55);
  assert.deepEqual(edges, []);

  // camX = 47, w = 50 => [16..48] has 48 > 47 (included), [96..128] has 96 < 97 (included).
  rig.grid.drawRims(fakeL, 47, 4, 50, 0.55);
  assert.deepEqual(edges, [
    [16 - 47, 16 - 4, 32, 0.55],
    [96 - 47, 16 - 4, 32, 0.55],
  ]);
});
