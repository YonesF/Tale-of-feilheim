/**
 * Tests for growth (T-075, D-058): XP from kills, digging and discoveries, the per-area anti-grind ledger, the
 * bosses' lump XP and bonus points, levels and skill points, and the level-up's frames on their own sheet.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { emptySave } from '../src/game/systems/save.ts';
import { bonusPoints, grant, ledgerXp, levelOf, pointsAvailable, xpProgress } from '../src/game/systems/growth.ts';
import { XP, xpForLevel } from '../src/game/data/xp.ts';
import { growthFxSprites, KINDLEUP_H, KINDLEUP_W } from '../scripts/art/growth-fx.ts';
import { skillFxSprites } from '../scripts/art/skill-fx.ts';
import { FRAMES } from '../src/generated/atlas.ts';

/** Runs `fn` with Math.random() made to throw, so a grant that rolled anything would fail the test. */
function noRandom<T>(fn: () => T): T {
  const real = Math.random;
  Math.random = () => {
    throw new Error('Math.random() was called');
  };
  try {
    return fn();
  } finally {
    Math.random = real;
  }
}

test('a kill pays its foe kind\'s XP plus a first-kill bonus once per kind, and the dummy and bosses pay none', () => {
  const s = emptySave();
  noRandom(() => {
    assert.deepEqual(grant(s, { kind: 'kill', foe: 'skeleton', area: 'crypt' }), { gained: 5 + 8, levelsUp: 0, level: 1 });
    assert.equal(grant(s, { kind: 'kill', foe: 'skeleton', area: 'well' }).gained, 5, 'the bonus is per kind, not per area');
    assert.deepEqual(s.progress.xp.ledger, { 'crypt:skeleton': 1, 'well:skeleton': 1 });
    // 18 + 10 reaches level 2, which clears the ledger.
    assert.deepEqual(grant(s, { kind: 'kill', foe: 'crow', area: 'crypt' }), { gained: 2 + 8, levelsUp: 1, level: 2 });
    for (const foe of ['dummy', 'guardian', 'aldric', 'unknown-foe']) assert.equal(grant(s, { kind: 'kill', foe, area: 'crypt' }).gained, 0, foe);
  });
  assert.deepEqual(s.progress.xp.firstKills, ['skeleton', 'crow']);
  assert.deepEqual(s.progress.xp.ledger, {});
  assert.equal(s.progress.xp.total, 13 + 5 + 10);
});

test('the ledger pays kills 1-3 of a kind in an area in full, 4-6 at half rounded up, then nothing', () => {
  assert.deepEqual([1, 2, 3, 4, 5, 6, 7, 8].map((n) => ledgerXp(5, n)), [5, 5, 5, 3, 3, 3, 0, 0]);
  assert.deepEqual([1, 4, 7].map((n) => ledgerXp(16, n)), [16, 8, 0]);
  const s = emptySave();
  // Keep below level 2 (20 XP) with crows, so the ledger is not cleared by a level-up.
  const got = Array.from({ length: 8 }, () => grant(s, { kind: 'kill', foe: 'crow', area: 'crypt' }).gained);
  assert.deepEqual(got, [2 + 8, 2, 2, 1, 1, 1, 0, 0]);
  assert.equal(s.progress.xp.ledger['crypt:crow'], 8);
  // Another area is its own ledger.
  assert.equal(grant(s, { kind: 'kill', foe: 'crow', area: 'aurelheim' }).gained, 2);
});

test('a level-up clears the whole ledger, so every area pays in full again', () => {
  const s = emptySave();
  for (let i = 0; i < 7; i++) grant(s, { kind: 'kill', foe: 'crow', area: 'crypt' });
  assert.equal(s.progress.xp.total, 10 + 2 + 2 + 1 + 1 + 1 + 0);
  assert.equal(grant(s, { kind: 'kill', foe: 'crow', area: 'crypt' }).gained, 0, 'the room has run dry');
  const up = grant(s, { kind: 'dig', tile: 'e' });
  assert.deepEqual(up, { gained: 10, levelsUp: 1, level: 2 });
  assert.deepEqual(s.progress.xp.ledger, {});
  assert.equal(grant(s, { kind: 'kill', foe: 'crow', area: 'crypt' }).gained, 2);
});

test('digging pays by tile: bone and ore only', () => {
  const s = emptySave();
  assert.deepEqual(['k', 'u', 'i', 'v', 'e', 'r', 'd', 'q', 'b', '#', 's', 'o'].map((tile) => grant(s, { kind: 'dig', tile }).gained), [1, 2, 4, 6, 10, 0, 0, 0, 0, 0, 0, 0]);
});

test('discoveries pay their XP; regions and the illusory wall pay once per save by themselves', () => {
  const s = emptySave();
  assert.equal(grant(s, { kind: 'discovery', what: 'chest' }).gained, 15);
  assert.equal(grant(s, { kind: 'discovery', what: 'milestone' }).gained, 10);
  assert.equal(grant(s, { kind: 'discovery', what: 'region', key: 'crypt:The Ossuary' }).gained, 10);
  assert.equal(grant(s, { kind: 'discovery', what: 'region', key: 'crypt:The Ossuary' }).gained, 0);
  assert.equal(grant(s, { kind: 'discovery', what: 'region' }).gained, 0, 'a region needs a key');
  assert.deepEqual(s.progress.xp.seenRegions, ['crypt:The Ossuary']);
  assert.equal(grant(s, { kind: 'discovery', what: 'illusory' }).gained, 15);
  assert.equal(s.progress.flags.illusory, true);
  assert.equal(grant(s, { kind: 'discovery', what: 'illusory' }).gained, 0);
  for (const what of ['relic', 'ossuary', 'aurelheim'] as const) assert.equal(grant(s, { kind: 'discovery', what }).gained, XP.discovery[what]);
});

test('a boss pays its lump XP and a bonus point once per save; points are levels above 1 plus bonus points', () => {
  const s = emptySave();
  assert.equal(pointsAvailable(s), 0);
  const g = noRandom(() => grant(s, { kind: 'boss', boss: 'guardian' }));
  // 120 XP from level 1: 20 + 34 + 50 = 104 reaches level 4.
  assert.deepEqual(g, { gained: 120, levelsUp: 3, level: 4 });
  assert.deepEqual(s.character.tree.bonusPoints, ['guardian']);
  assert.equal(bonusPoints(s), 1);
  assert.equal(pointsAvailable(s), 3 + 1);
  assert.deepEqual(grant(s, { kind: 'boss', boss: 'guardian' }), { gained: 0, levelsUp: 0, level: 4 });
  grant(s, { kind: 'boss', boss: 'aldric' });
  assert.equal(s.progress.xp.total, 320);
  assert.equal(levelOf(s), 6);
  assert.equal(pointsAvailable(s), 5 + 2);
  // A bonus id the tables no longer know adds nothing.
  s.character.tree.bonusPoints.push('someone');
  assert.equal(bonusPoints(s), 2);
  // Nor do names the table only inherits, which a damaged save could hold.
  s.character.tree.bonusPoints.push('toString', 'constructor', '__proto__');
  assert.equal(bonusPoints(s), 2);
  assert.equal(pointsAvailable(s), 5 + 2);
});

test('progress within a level: XP into it, XP it needs and the share filled; full at the cap', () => {
  const s = emptySave();
  assert.deepEqual(xpProgress(s), { level: 1, into: 0, need: 20, frac: 0 });
  s.progress.xp.total = 30;
  assert.deepEqual(xpProgress(s), { level: 2, into: 10, need: 34, frac: 10 / 34 });
  s.progress.xp.total = xpForLevel(30) + 5000;
  assert.deepEqual(xpProgress(s), { level: 30, into: 0, need: 0, frac: 1 });
  assert.equal(pointsAvailable(s), 29);
  // Several levels in one grant are reported together.
  const t = emptySave();
  assert.deepEqual(grant(t, { kind: 'boss', boss: 'aldric' }), { gained: 200, levelsUp: 4, level: 5 });
});

test('the level-up has three 24 x 40 frames on their own sheet, below the stall, after the class skills\' frames', () => {
  const sprites = growthFxSprites();
  assert.equal(sprites.length, 3);
  assert.deepEqual(sprites.map((s) => s.name), ['fx.kindleup.0', 'fx.kindleup.1', 'fx.kindleup.2']);
  // The class skills' sheet keeps its own count (pinned in skills.test.ts) and none of its names.
  assert.equal(skillFxSprites().length, 26);
  assert.equal(skillFxSprites().some((s) => s.name.startsWith('fx.kindleup')), false);
  const stall = FRAMES['prop.capestall.0'];
  const lastSkill = Math.max(...skillFxSprites().map((s) => FRAMES[s.name][1]));
  for (const s of sprites) {
    assert.deepEqual([s.img.w, s.img.h], [KINDLEUP_W, KINDLEUP_H]);
    const f = FRAMES[s.name];
    assert.ok(f, `${s.name} is in the atlas`);
    assert.deepEqual(f.slice(2), [KINDLEUP_W, KINDLEUP_H], `${s.name} keeps its size`);
    assert.ok(f[1] > stall[1] + stall[3], `${s.name} is below the stall`);
    assert.ok(f[1] >= lastSkill, `${s.name} comes after the class skills' frames`);
  }
  // What each frame shows: the ring on the bottom rows; sparks risen above it; motes near the top only.
  const rows = (i: number) => {
    const img = sprites[i].img;
    const ys: number[] = [];
    for (let y = 0; y < img.h; y++) for (let x = 0; x < img.w; x++) if (img.get(x, y)) ys.push(y);
    return ys;
  };
  const r0 = rows(0);
  const r1 = rows(1);
  const r2 = rows(2);
  assert.ok(r0.length > 20 && Math.min(...r0) >= 34, 'frame 0 is the ring at the feet');
  assert.ok(Math.min(...r1) <= 16 && r1.some((y) => y >= 34), 'frame 1 rises to the crown and keeps the broken ring');
  assert.ok(r1.filter((y) => y >= 34).length < r0.length, 'the ring breaks up in frame 1');
  assert.ok(r2.length >= 3 && Math.max(...r2) <= 12, 'frame 2 is motes near the top');
});
