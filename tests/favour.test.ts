import test from 'node:test';
import assert from 'node:assert/strict';
import { Favour, GIFT_Y } from '../src/game/systems/favour.ts';
import { Gallery, occupied, STANDS, visibleSeats } from '../src/game/world/gallery.ts';

test('one dash cannot earn multiple cheers, including at one heart', () => {
  const f = new Favour();
  f.watch(.1, 5, 1, .1);
  assert.equal(f.points, 0);
  f.dodge(5);
  f.watch(.05, 5, 1, .05);
  f.dodge(5);
  assert.equal(f.points, 24);
  f.watch(.1, 1, 1, 0);
  assert.equal(f.points, 24);
  f.dodge(1);
  assert.equal(f.points, 60);
  assert.match(f.notice, /Narrow escape/);
});

test('pressure rewards real damage, limits rapid ticks, and breaks on hurt or a long gap', () => {
  const f = new Favour();
  f.watch(.3, 5, .95, 0);
  f.watch(.3, 5, .9, 0);
  f.watch(.04, 5, .89, 0);
  assert.equal(f.points, 5);
  f.watch(.35, 5, .8, 0);
  f.watch(.35, 5, .7, 0);
  assert.equal(f.points, 27);
  f.watch(.35, 4, .6, 0);
  f.watch(.4, 4, .5, 0);
  f.watch(2, 4, .4, 0);
  assert.equal(f.points, 37);
});

test('a counter at one heart earns a single bonus within the escape window', () => {
  const f = new Favour();
  f.watch(.1, 3, 1, 0);
  f.watch(.1, 1, 1, 0);
  assert.equal(f.points, 0);
  f.watch(1, 1, .95, 0);
  assert.equal(f.points, 20);
  f.watch(.4, 1, .9, 0);
  assert.equal(f.points, 29);
  f.watch(.2, 2, .9, 0);
  f.watch(.2, 1, .9, 0);
  f.watch(3, 1, .8, 0);
  assert.equal(f.points, 34);
});

test('one pair per bout, from different occupied seats, each trophy is awarded only once', () => {
  for (const player of [85, 320, 619]) {
    const g = new Gallery();
    const f = g.favour;
    const cam = Math.min(404, Math.max(0, player - 150));
    const seats = visibleSeats(cam, 300, 777);
    const offer = () => f.offer(seats, player, cam - Math.round(cam * STANDS));
    assert.equal(offer(), false);
    for (let i = 0; i < 5; i++) {
      f.watch(1, 5, 1, 0);
      f.dodge(5);
    }
    assert.equal(f.points, 100);
    assert.ok(offer());
    assert.equal(offer(), false);
    assert.equal(f.gifts.length, 2);
    for (const gift of f.gifts) {
      assert.ok(occupied(gift.seat, gift.bank));
      assert.ok(gift.target > 80 && gift.target < 624);
      f.collect(gift.target, GIFT_Y, () => assert.fail('airborne'));
    }
    f.watch(2, 5, 1, 0);
    let uses = 0;
    for (const gift of f.gifts) {
      f.collect(gift.target, GIFT_Y - 50, () => assert.fail('too high'));
      assert.equal(gift.taken, false);
      for (let i = 0; i < 3; i++) f.collect(gift.target, GIFT_Y, () => { uses++; });
    }
    assert.equal(uses, 2);
    assert.equal(offer(), false);
    g.react('mourning', player);
    assert.equal(g.favour.gifts.length, 0);
    g.begin(player, 5, false);
    assert.equal(g.favour.points, 0);
  }
});
