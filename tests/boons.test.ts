/**
 * The Colosseum's cards (T-148): a deal is one of each suit and never an empty place, hands stack and keep their limits,
 * every card does what it says, players are dealt differently, and the wanderer's own things are what is saved.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { BOON_IDS, BOON_RULES, BOON_SUITS, BOONS } from '../src/game/data/boons.ts';
import { countOf, deal, sumOf, take, thirstOf, withBoons } from '../src/game/systems/boons.ts';
import { capped, computeMods, NO_LEAN, strike, swingDamage } from '../src/game/systems/mods.ts';
import { DEFAULT_LOOK } from '../src/game/data/looks.ts';
import { SaveManager } from '../src/game/systems/save.ts';
import { starterArmor } from '../src/game/data/armor.ts';
import { createRng } from '../src/game/engine/rng.ts';
import { decayRespecs } from '../src/game/systems/tree.ts';
import type { Foe } from '../src/game/combat/foes.ts';
import type { World } from '../src/game/combat/types.ts';

const bare = computeMods({ relics: [], lean: NO_LEAN, ranks: {}, windBlessing: false });
const dice = (seed: number) => {
  const r = createRng(seed);
  return () => r.next();
};

test('twenty-four cards, six to a suit, each with a name, words and something it does', () => {
  assert.equal(BOON_IDS.length, 24);
  for (const s of BOON_SUITS) assert.equal(BOON_IDS.filter((id) => BOONS[id]!.suit === s).length, 6, s);
  assert.equal(new Set(BOON_IDS.map((id) => BOONS[id]!.name)).size, 24);
  for (const id of BOON_IDS) {
    const b = BOONS[id]!;
    assert.ok(b.text.length <= 44 && b.name.length <= 21 && b.flavour, `${id} fits its card`);
    const m = withBoons(bare, [id]);
    const acts = JSON.stringify(m) !== JSON.stringify({ ...bare, safe: 0 }) || m.rules.size > bare.rules.size;
    assert.ok(acts || b.ward || b.grave || b.souls || b.points || b.bet || b.thirst, `${id} does something`);
  }
});

test('a whole run of deals: always four, one of each suit, and never over a limit or under two hearts', () => {
  for (let seed = 1; seed <= 60; seed++) {
    const r = dice(seed);
    const hand: string[] = [];
    for (let boss = 0; boss < 24; boss++) {
      const hearts = withBoons(bare, hand).maxHearts;
      const offer = deal(hand, hearts, r);
      assert.deepEqual(offer.map((id) => BOONS[id]!.suit), [...BOON_SUITS]);
      const held = hand.length;
      hand.push(...take(hand, offer[Math.floor(r() * 4)]!, hearts, r));
      assert.ok(hand.length > held, 'cards only ever stack');
      const now = bare.maxHearts + sumOf(hand, 'hearts');
      assert.ok(now >= BOON_RULES.fewestHearts, `${now} hearts`);
      for (const id of BOON_IDS) assert.ok(countOf(hand, id) <= (BOONS[id]!.max ?? Infinity), id);
    }
  }
});

test('players are mostly dealt different cards', () => {
  let shared = 0;
  for (let i = 0; i < 400; i++) {
    const [a, b] = [deal([], 5, dice(i * 2 + 1)), deal([], 5, dice(i * 2 + 2))];
    shared += a.filter((id) => b.includes(id)).length;
  }
  assert.ok(shared / 400 > 0.2 && shared / 400 < 1.2, `${shared / 400} alike on average`);
});

test('the cards do what they say, and stack', () => {
  assert.equal(withBoons(bare, []), bare, 'no cards change nothing at all');
  const hard = withBoons(bare, ['whetted', 'whetted', 'first', 'axe', 'dice']);
  assert.equal(swingDamage(hard, 1), 1 + 2 + 2 + 2);
  assert.equal(swingDamage(hard, 2), 1 + 2 + 2 + 2);
  assert.equal(hard.maxHearts, bare.maxHearts - 1);
  const quick = withBoons(bare, ['shade', 'shade', 'hour', 'crow', 'wing', 'mist', 'scar']);
  assert.ok(Math.abs(quick.dashCooldown - bare.dashCooldown * 0.86 * 0.86) < 1e-9);
  assert.ok(Math.abs(quick.runArmor - 1.07) < 1e-9);
  assert.equal(quick.airDashes, bare.airDashes + 1);
  assert.equal(quick.safe, 0.35);
  assert.ok(withBoons(bare, ['nails']).rules.has('scorch'));
  assert.deepEqual([0, 1, 2, 4].map((n) => thirstOf(Array(n).fill('thirst'))), [0, 12, 10, 6]);
  assert.equal(take([], 'bet', 5, dice(3)).length, 3, 'the bet is itself and two more');
});

test('a point of damage is a point against a champion of the Colosseum; elsewhere the cap on bosses holds', () => {
  const foe = (vigor: number) => ({ isBoss: true, vigor, took: 0, hit(this: { took: number }, d: number) { this.took = d; return true; } }) as unknown as Foe & { took: number };
  assert.equal(capped(foe(1), 9), 3);
  const champion = foe(2);
  strike(champion, 9, 1, {} as World);
  assert.equal(champion.took, 4.5);
});

test('in the Colosseum the save still holds what is the wanderer’s own', () => {
  let stored = '';
  const m = new SaveManager({ load: () => null, save: (raw) => Boolean((stored = raw)), backup: () => true }, { schedule: () => 0 as never, cancel: () => undefined });
  m.save.character.relics.push('bloodstone');
  m.save.character.tree.ranks['stout-heart'] = 2;
  m.save.character.souls = 100;
  const lent = { relics: [], tree: { ranks: {}, slots: [null, null] as [null, null], respecs: 0, bonusPoints: [] }, armor: starterArmor('blade') };
  m.lend(lent);
  assert.deepEqual(m.save.character.relics, []);
  m.save.character.tree.ranks['keen-edge'] = 1;
  m.save.character.souls = 150;
  m.lend({ ...lent, relics: [] });
  m.markDirty();
  assert.ok(m.flush());
  const own = JSON.parse(stored).character;
  assert.deepEqual([own.relics, own.tree.ranks, own.souls], [['bloodstone'], { 'stout-heart': 2 }, 150], 'souls are earned, the rest is untouched');
  m.giveBack();
  assert.deepEqual([m.save.character.relics, m.save.character.tree.ranks], [['bloodstone'], { 'stout-heart': 2 }]);
});

test('levels gained in the Colosseum ease the wanderer’s own respec price, not the lent tree’s (BUG-014)', () => {
  let stored = '';
  const m = new SaveManager({ load: () => null, save: (raw) => Boolean((stored = raw)), backup: () => true }, { schedule: () => 0 as never, cancel: () => undefined });
  m.save.character.tree.respecs = 3;
  assert.equal(m.ownTree, m.save.character.tree, 'outside the ring the tree worn is their own');
  m.lend({ relics: [], tree: { ranks: {}, slots: [null, null], respecs: 0, bonusPoints: [] }, armor: starterArmor('blade') });
  assert.equal(m.save.character.tree.respecs, 0, 'the lent tree');
  assert.equal(m.ownTree.respecs, 3, 'their own, put away');
  decayRespecs(m.ownTree, 2);
  m.markDirty();
  assert.ok(m.flush());
  assert.equal(JSON.parse(stored).character.tree.respecs, 1, 'what is written is eased');
  m.giveBack();
  assert.equal(m.save.character.tree.respecs, 1);
});

test('a class chosen at the gong is lent with the kit: the save keeps the wanderer’s own class, and it comes back at the gate (T-158)', () => {
  let stored = '';
  const m = new SaveManager({ load: () => null, save: (raw) => Boolean((stored = raw)), backup: () => true }, { schedule: () => 0 as never, cancel: () => undefined });
  const own = { ...DEFAULT_LOOK, cls: 'wind' as const, name: 'Runa' };
  m.save.character.look = own;
  const kit = (cls: 'blade' | 'wind' | 'ember' | 'bulwark') => ({ relics: [], tree: { ranks: {}, slots: [null, null] as [null, null], respecs: 0, bonusPoints: [] }, armor: starterArmor(cls), look: { ...own, cls } });
  m.lend(kit('bulwark'));
  assert.equal(m.save.character.look?.cls, 'bulwark');
  // A second run as another class: what is kept is still the first, the wanderer's own.
  m.lend(kit('ember'));
  assert.deepEqual([m.save.character.look?.cls, m.save.character.look?.name], ['ember', 'Runa'], 'the same face, another class');
  m.markDirty();
  assert.ok(m.flush());
  assert.equal(JSON.parse(stored).character.look.cls, 'wind', 'what is written is their own');
  m.giveBack();
  assert.deepEqual(m.save.character.look, own);
});
