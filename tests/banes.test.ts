/**
 * Node tests (T-165) for the banes: every boss of the Colosseum has one, the last art of its kit; each is pure and the
 * same in every game, nothing of it hurts before its warning ends, what hurts is what is drawn (checked against the baked
 * sheet's own pixels), it keeps its budgets and stays in the ring. That a very good wanderer gets through every one is
 * tests/arts.test.ts's, which walks through every art of every kit, banes included.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { Arsenal, dealArts, type Shot } from '../src/game/combat/arts.ts';
import { baneArt, type Bane, type Glyph } from '../src/game/combat/bane.ts';
import { BANE_BY_ID, BANE_LIST, BANES } from '../src/game/combat/banes/index.ts';
import { KITS } from '../src/game/combat/kits.ts';
import { ART_RULES, pressOf } from '../src/game/data/arts.ts';
import { BOUTS, wrathOf } from '../src/game/data/colosseum.ts';
import { BANE_SHEET } from '../src/game/world/bane-sheet.ts';
import { frameOf } from '../src/game/world/banes-art.ts';
import { decodePNG } from '../scripts/lib/png-decode.ts';
import { FLOOR, L, R } from './lib/survive.ts';

const SHEET = decodePNG(readFileSync(new URL('../src/game/world/banes.png', import.meta.url)));
const STEP = 1 / 30;
/** Where the boss stands, where you do, how hurt it is, the dice. */
const CASTS = [[460, 250, 0, 7], [200, 480, 2, 41], [140, 84, 1, 7], [570, 622, 2, 3], [330, 345, 0, 19]] as const;

const shotsOf = (b: Bane, x: number, aim: number, rage: number, seed: number): Shot[] => {
  const bout = BOUTS.findIndex((o) => o.kind === b.kind);
  const tell = Math.max(ART_RULES.leastTell, b.tell * pressOf(wrathOf(bout)).tell);
  return new Arsenal({ ...KITS[b.kind]!, arts: [baneArt(b)] }).open([b.kind, 0, x, FLOOR, aim < x ? -1 : 1, aim, L, R, rage, seed, tell], () => FLOOR);
};

/** Every moment of a cast: what is drawn and what hurts, from the first frame of its warning to its end. */
function moments(b: Bane, shots: Shot[]): { T: number; glyphs: Glyph[]; hurts: { x: number; y: number; w: number; h: number }[] }[] {
  const end = Math.max(...shots.map((s) => s.wait + s.life));
  const out = [];
  for (let T = 0; T <= end; T += STEP) {
    const glyphs: Glyph[] = [];
    const hurts = [];
    for (const s of shots) {
      const a = T - s.wait;
      if (a >= s.life) continue;
      glyphs.push(...b.look(s, a, T));
      if (a >= 0) hurts.push(...b.hurt(s, a));
    }
    out.push({ T, glyphs, hurts });
  }
  return out;
}

/** How much of a box the sprites drawn cover with something that shows (0 to 1). */
function cover(glyphs: readonly Glyph[], h: { x: number; y: number; w: number; h: number }): number {
  let n = 0;
  let k = 0;
  for (let y = Math.floor(h.y); y < h.y + h.h; y++)
    for (let x = Math.floor(h.x); x < h.x + h.w; x++) {
      n++;
      if (glyphs.some((g) => shows(g, x, y))) k++;
    }
  return n ? k / n : 1;
}
function shows(g: Glyph, wx: number, wy: number): boolean {
  const an = BANE_SHEET[g.anim];
  if (!an) return false;
  const [sx, sy, w, h, ox, oy] = frameOf(an, g.f);
  const x = g.flip ? ox - 1 - (wx - Math.round(g.x)) : wx - Math.round(g.x) + ox;
  const y = wy - Math.round(g.y) + oy;
  // Only what shows counts: a faint glow, or a sprite faded nearly out, does not (77 of 255, as the preview has it).
  return x >= 0 && y >= 0 && x < w && y < h && SHEET.data[((sy + y) * SHEET.w + sx + x) * 4 + 3]! * Math.max(0, Math.min(1, g.alpha ?? 1)) >= 77;
}

test('every boss of the Colosseum has a bane of its own, the last art of its kit, and no other art shares its name', () => {
  assert.equal(BANE_LIST.length, BOUTS.length);
  const names = new Set<string>();
  for (const o of BOUTS) {
    const b = BANES[o.kind];
    assert.ok(b, `${o.kind} has no bane`);
    assert.equal(b.id, `bane.${o.kind}`);
    assert.equal(BANE_BY_ID[b.id], b);
    const arts = KITS[o.kind]!.arts;
    assert.equal(arts[arts.length - 1]!.name, b.name, `${o.kind}: its bane is its last art`);
    assert.equal(arts.filter((a) => a.name === b.name).length, 1);
    assert.ok(!names.has(b.name), b.name);
    names.add(b.name);
    assert.ok(b.tell >= 0.6 && b.tell <= 1.6, `${b.name}: a warning of ${b.tell} s`);
  }
  for (const kit of Object.values(KITS)) for (const a of kit.arts.slice(0, -1)) assert.ok(!names.has(a.name), a.name);
});

test('a boss shows its bane among the first arts of a fight; after that the shuffle decides', () => {
  for (const o of BOUTS) {
    const arts = KITS[o.kind]!.arts;
    const bane = arts.length - 1;
    const every = arts.map((_, i) => i);
    let late = 0;
    for (let seed = 1; seed <= 40; seed++) {
      let v = seed * 7919;
      const next = (): number => (v = (v * 1103515245 + 12345) % 2147483648) / 2147483648;
      // Taken from the end.
      const first = dealArts(arts, next, true);
      assert.deepEqual([...first].sort((a, b) => a - b), every, `${o.kind}: every art once`);
      assert.ok(first.slice(-ART_RULES.baneBy).includes(bane), `${o.kind}: its bane is not among its first ${ART_RULES.baneBy}`);
      const again = dealArts(arts, next, false);
      assert.deepEqual([...again].sort((a, b) => a - b), every);
      if (!again.slice(-ART_RULES.baneBy).includes(bane)) late++;
    }
    assert.ok(late > 0, `${o.kind}: later the shuffle alone decides`);
  }
});

test('a bane touches you from the part of it that does, so knock-back and a raised guard read it right', () => {
  for (const b of BANE_LIST) {
    const arms = new Arsenal({ ...KITS[b.kind]!, arts: [baneArt(b)] });
    const shots = arms.open([b.kind, 0, 460, FLOOR, -1, 250, L, R, 0, 7, 1], () => FLOOR);
    let checked = 0;
    for (let T = 0; T < 6 && checked < 3; T += 1 / 15) {
      for (const s of shots) s.age = T - s.wait;
      for (const s of shots) {
        if (s.age < 0 || s.age >= s.life || !s.dmg) continue;
        const h = b.hurt(s, s.age)[0];
        if (!h) continue;
        const me = { x: h.x + h.w / 2 - 1, y: h.y + h.h / 2 - 1, w: 2, h: 2 };
        const boxes = shots.filter((o) => o.age >= 0 && o.age < o.life && o.dmg).flatMap((o) => b.hurt(o, o.age));
        for (const hit of arms.touch(me, 1, 460))
          assert.ok(boxes.some((x) => x.x + x.w / 2 === hit.from && x.x < me.x + me.w && me.x < x.x + x.w && x.y < me.y + me.h && me.y < x.y + x.h), `${b.kind}: touched from ${hit.from} at ${T.toFixed(2)} s, not from what touches`);
        checked++;
      }
    }
    assert.ok(checked > 0, `${b.kind}: never touched`);
  }
});

for (const b of BANE_LIST)
  test(`${b.name} (${b.kind}): pure, shown before it hurts, honest, within its budgets and the ring`, () => {
    let hurtAt = 0;
    let frames = 0;
    for (const id of Object.keys(BANE_SHEET)) if (id.startsWith(`${b.kind}.`)) frames += BANE_SHEET[id]!.frames.length;
    assert.ok(frames > 0 && frames <= 64, `${frames} frames`);
    for (const [x, aim, rage, seed] of CASTS) {
      const shots = shotsOf(b, x, aim, rage, seed);
      assert.deepEqual(shots, shotsOf(b, x, aim, rage, seed), 'the same in every game');
      assert.ok(shots.length >= 1 && shots.length <= 4, `${shots.length} shots`);
      const tell = Math.min(...shots.map((s) => s.wait));
      for (const s of shots) {
        assert.equal(s.m, 'bane');
        assert.equal(s.art, b.id);
        assert.ok(s.wait >= ART_RULES.leastTell - 1e-9);
      }
      let last = -1;
      for (const m of moments(b, shots)) {
        assert.ok(m.glyphs.length <= 16, `${m.glyphs.length} sprites at ${m.T.toFixed(2)} s`);
        assert.ok(m.hurts.length <= 12, `${m.hurts.length} hurt boxes at ${m.T.toFixed(2)} s`);
        for (const g of m.glyphs) assert.ok(BANE_SHEET[g.anim], `no animation '${g.anim}'`);
        if (m.T < tell - 1e-9) assert.equal(m.hurts.length, 0, `it hurts at ${m.T.toFixed(2)} s, in its warning`);
        if (m.hurts.length) {
          hurtAt++;
          last = m.T;
        }
        for (const h of m.hurts) {
          assert.ok(h.x >= L - 4 && h.x + h.w <= R + 4, `out past the walls at ${m.T.toFixed(2)} s`);
          assert.ok(h.y + h.h <= FLOOR + 3, `under the floor at ${m.T.toFixed(2)} s`);
          const c = cover(m.glyphs, h);
          assert.ok(c >= 0.5, `at ${m.T.toFixed(2)} s from ${x} at ${aim}: a ${Math.round(h.w)} x ${Math.round(h.h)} box only ${Math.round(c * 100)} % drawn over`);
        }
      }
      if (last >= 0) assert.ok(last - tell <= 3.2, `it still hurts ${(last - tell).toFixed(2)} s after its warning`);
    }
    assert.ok(hurtAt > 0, 'it never hurts');
  });
