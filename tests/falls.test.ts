import { test } from 'node:test';
import assert from 'node:assert/strict';
import { BOUTS, COLOSSEUM } from '../src/game/data/colosseum.ts';
import { captureFall, drawFall, endings } from '../src/game/world/falls.ts';
import { Gallery, response } from '../src/game/world/gallery.ts';
import type { Renderer } from '../src/game/engine/core.ts';

const fallback = (kind: string) => captureFall({} as Renderer, kind, undefined, 220, 288, 0);

test('every champion has distinct last movements even if the guest lost the foe snapshot', () => {
  assert.deepEqual(Object.keys(endings), BOUTS.map(b => b.kind));
  const patterns = new Set<string>();
  for (const { kind } of BOUTS) {
    const fall = fallback(kind);
    assert.ok(fall.impact > .3 && fall.impact + 1.8 < COLOSSEUM.after);
    assert.ok(fall.color && fall.cue);
    const steps: number[] = [];
    let depth = 0;
    const record = (...args: number[]) => {
      assert.ok(args.every(Number.isFinite));
      steps.push(...args);
    };
    const ink = {
      save() { depth++; }, restore() { depth--; },
      translate: record, rotate: record, scale: record, rect: record, fillRect: record,
      beginPath() {}, clip() {}, createRadialGradient: () => ({ addColorStop() {} }),
      drawImage(_: unknown, ...args: number[]) { record(...args); },
    } as unknown as CanvasRenderingContext2D;
    drawFall(ink, fall, fall.impact, 5, 30);
    assert.ok(steps.length > 10);
    steps.length = 0;
    fall.portrait = {} as HTMLCanvasElement;
    for (const t of [.2, fall.impact, fall.impact+.36, fall.impact+1.1]) {
      drawFall(ink, fall, t, 5, 30);
      assert.equal(depth, 0);
    }
    patterns.add(steps.join(','));
  }
  assert.equal(patterns.size, BOUTS.length);
});

test('both banks answer the break once, then quiet down before the cards', () => {
  for (const { kind } of BOUTS) {
    const g = new Gallery();
    const fall = fallback(kind);
    g.celebrate(fall);
    const voices: number[] = [];
    for (let i = 0; i < 100; i++) {
      const before = g.age;
      g.tick(.033);
      g.ovation(before, (voice, volume, pan) => {
        assert.ok(g.age >= fall.impact && g.age < COLOSSEUM.after);
        assert.ok(volume > 0 && volume <= .2);
        if (voice === 'roar') voices.push(Math.sign(pan));
      });
      assert.equal(response(g, 0, .94, 0), 'still');
    }
    assert.deepEqual(voices, [-1, 1, -1, 1]);
    if (kind === 'aldric') assert.equal(response(g, 0, .9, 1), 'bow');
    g.celebrate(fall);
    g.react('quiet', 0);
    g.tick(2);
    g.ovation(0, () => assert.fail('late sound after leaving the ring'));
    assert.equal(g.fall, undefined);
    g.celebrate(fall);
    g.begin(100, 6);
    assert.equal(g.fall, undefined);
  }
});
