/**
 * The living's own sheets (T-172): every townsperson and singer the game cuts out is there, whole inside its cell, and
 * stands on the pixel the game puts on the ground. And what they throw (T-173): every thing in the bosses' arts has its
 * pictures, for a missing one would hurt unseen; and the keepers' strikes stay above the floor and are gone when over.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { Pixmap } from '../scripts/lib/pixmap.ts';
import { singerSheet } from '../scripts/art/singers.ts';
import { townSheet } from '../scripts/art/townsfolk.ts';
import { paintVows, VOW_FRAMES, VOW_H, VOW_W } from '../scripts/art/vows.ts';
import { ARMS_FRAMES } from '../src/generated/arms.ts';
import { Arsenal } from '../src/game/combat/arts.ts';
import { KITS } from '../src/game/combat/kits.ts';
import { SINGER_ART, SINGER_HEIGHT, SINGER_WIDTH, singerCell } from '../src/game/world/singer-sheet.ts';
import { CAT_CELL, KEEPER_CELL, KEEPER_POSES, ROOK_CELL, ROOK_X, SMALL_Y, WALKERS_Y, WALK_CELL, WALK_FRAMES } from '../src/game/world/townsfolk.ts';

type Cell = readonly [w: number, h: number, ox: number, oy: number];

/** What is painted in a cell: how much, how much of it on the sides and the top, and its lowest row over the ground. */
function look(sheet: Pixmap, x0: number, y0: number, [w, h, , oy]: Cell) {
  let count = 0;
  let cut = 0;
  let low = -1;
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      if (!(sheet.get(x0 + x, y0 + y) & 255)) continue;
      count++;
      if (!x || !y || x === w - 1) cut++;
      if (y <= oy + 1) low = y;
    }
  return { count, cut, low };
}

test('every townsperson, the cat and the rooks are whole in their cells and stand on the ground', () => {
  const sheet = townSheet();
  const whole = (what: string, x: number, y: number, cell: Cell, least: number, stands = true) => {
    const seen = look(sheet, x, y, cell);
    assert.ok(seen.count >= least, `${what}: ${seen.count} pixels`);
    assert.equal(seen.cut, 0, `${what} is cut off by its cell`);
    if (stands) assert.ok(cell[3] - seen.low <= 2, `${what} floats ${cell[3] - seen.low} px`);
  };
  for (let id = 0; id < 16; id++) for (let pose = 0; pose < KEEPER_POSES; pose++) whole(`keeper ${id}, pose ${pose}`, pose * KEEPER_CELL[0], id * KEEPER_CELL[1], KEEPER_CELL, 300);
  const per = Math.floor(sheet.w / (WALK_CELL[0] * WALK_FRAMES));
  for (let k = 0; k < 16; k++)
    for (let f = 0; f < WALK_FRAMES; f++) whole(`walker ${k}, frame ${f}`, ((k % per) * WALK_FRAMES + f) * WALK_CELL[0], WALKERS_Y + Math.floor(k / per) * WALK_CELL[1], WALK_CELL, 150);
  for (let f = 0; f < 8; f++) whole(`cat ${f}`, f * CAT_CELL[0], SMALL_Y, CAT_CELL, 40);
  for (let f = 0; f < 6; f++) whole(`rook ${f}`, ROOK_X + f * ROOK_CELL[0], SMALL_Y, ROOK_CELL, 15, false);
});

test('Maera, before and after she cracks, and her choir have every pose the game plays, none cut off', () => {
  const sheet = singerSheet();
  assert.deepEqual([sheet.w, sheet.h], [SINGER_WIDTH, SINGER_HEIGHT]);
  for (const [row, at] of Object.entries(SINGER_ART))
    for (const [pose, [first, n]] of Object.entries(at.poses))
      for (let i = first; i < first + n; i++) {
        const [x, y] = singerCell(at, i);
        assert.ok(x + at.w <= sheet.w && y + at.h <= sheet.h, `${row}.${pose} lies off the sheet`);
        const seen = look(sheet, x, y, [at.w, at.h, at.ox, at.oy]);
        assert.ok(seen.count >= 60, `${row}.${pose} ${i - first}: ${seen.count} pixels`);
        assert.equal(seen.cut, 0, `${row}.${pose} ${i - first} is cut off by its cell`);
      }
});

test('everything a boss throws, drops or calls out of the ground has its four pictures', () => {
  // Beams, silk, winds and the banes are drawn as they are; smoke is only a shade.
  const flies = new Set(['bolt', 'lob', 'hop', 'ric', 'spin', 'hang', 'chase', 'pend']);
  const own = new Set(['webball', 'smoke']);
  const need = new Set<string>();
  for (const [kind, kit] of Object.entries(KITS))
    for (const i of kit.arts.keys())
      for (const rage of [0, 1, 2])
        for (const s of new Arsenal(kit).open([kind, i, 400, 200, -1, 300, 0, 700, rage, 7, 1], () => 200)) {
          if (own.has(s.art) || s.art.startsWith('bane.')) continue;
          if (flies.has(s.m) || s.m === 'pool') need.add(s.art);
          if (s.land) need.add(s.land);
        }
  assert.ok(need.size > 70, `${need.size} found`);
  for (const name of need) for (let f = 0; f < 4; f++) assert.ok(ARMS_FRAMES[`${name}.${f}`], `${name}.${f}`);
});

test('the keepers’ strikes stand on the floor, never under it, and have crumbled when they end', () => {
  const FLOOR_ROW = 72;
  const sheet = paintVows();
  for (let who = 0; who < sheet.h / VOW_H; who++) {
    const full = Array.from({ length: VOW_FRAMES }, (_, f) => {
      let n = 0;
      for (let y = 0; y < VOW_H; y++)
        for (let x = 0; x < VOW_W; x++) {
          if (!(sheet.get(f * VOW_W + x, who * VOW_H + y) & 255)) continue;
          n++;
          assert.ok(y < FLOOR_ROW, `strike ${who} hangs under the floor in frame ${f}`);
        }
      return n;
    });
    const strike = full.slice(8);
    assert.ok(strike.at(-1)! < Math.max(...strike) * 0.35, `strike ${who} is not gone at its end: ${strike}`);
  }
});
