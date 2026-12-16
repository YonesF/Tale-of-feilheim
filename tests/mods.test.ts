/**
 * Node unit tests for the modifier aggregate (T-076, D-058; TD-016's first slice): with no ranks it is the identity
 * of the inline checks it replaced, number for number and in the same order of operations (so `npm run measure`
 * stays exact), and each tree effect lands where the spec puts it, under its floors and caps.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { BLADE, DASH, PLAYER_HEALTH } from '../src/game/data/player.ts';
import { BLESSINGS, RELICS } from '../src/game/data/relics.ts';
import { CLASS_LEANS } from '../src/game/data/looks.ts';
import { SKILL_RULES, SKILLS } from '../src/game/data/skills.ts';
import { TREE_FX, TREE_RULES } from '../src/game/data/tree.ts';
import { capped, computeMods, hostMods, skillHit, swingDamage } from '../src/game/systems/mods.ts';
import type { Foe } from '../src/game/combat/foes.ts';

const RELIC_IDS = Object.keys(RELICS);
/** Every subset of the relics. */
const subsets = RELIC_IDS.reduce<string[][]>((acc, id) => [...acc, ...acc.map((s) => [...s, id])], [[]]);

test('with no ranks the aggregate is the identity of the old inline checks, for every class, relic set and blessing', () => {
  let cases = 0;
  for (const [cls, lean] of Object.entries(CLASS_LEANS))
    for (const relics of subsets)
      for (const wind of [false, true]) {
        const has = (id: string) => relics.includes(id);
        const m = computeMods({ relics, lean, ranks: {}, windBlessing: wind });
        const at = `${cls} ${relics.join('+')} wind=${wind}`;
        assert.equal(m.maxHearts, PLAYER_HEALTH.baseMaxHearts + (has('emberheart') ? RELICS.emberheart.extraHearts : 0) + lean.extraHearts, at);
        assert.equal(m.runRelic, has('wanderers-grace') ? RELICS['wanderers-grace'].runMultiplier : 1, at);
        assert.equal(m.runLean, lean.runScale, at);
        assert.equal(m.runTree, 1, at);
        // Bit for bit, in the old order: (Sigil's or the base) × wind × lean.
        assert.equal(
          m.dashCooldown,
          (has('phantom-sigil') ? RELICS['phantom-sigil'].dashCooldown : DASH.cooldown) * (wind ? BLESSINGS.wind.dashCooldownMultiplier : 1) * lean.dashCooldownScale,
          at,
        );
        assert.equal(m.dashShieldExtra, has('phantom-sigil') ? RELICS['phantom-sigil'].dashShieldExtra : DASH.shieldExtra, at);
        assert.equal(m.airDashes, 1);
        assert.equal(swingDamage(m, 1), has('bloodstone') ? 2 : BLADE.damage, at);
        assert.equal(swingDamage(m, 2), swingDamage(m, 1), at);
        for (const id of Object.keys(SKILLS) as Array<keyof typeof SKILLS>) {
          assert.equal(skillHit(m, id), SKILLS[id].damage, at);
          assert.equal(m.cooldown[id], SKILL_RULES.cooldown, at);
        }
        assert.equal(m.bashStun, SKILLS['shield-bash'].stun);
        assert.equal(m.phantomTravel, SKILLS['phantom-step'].duration);
        assert.equal(m.rules.size, 0);
        cases++;
      }
  assert.equal(cases, 4 * 2 ** RELIC_IDS.length * 2);
});

test('Bloodstone is +1 blade damage now (it was ×2 of a 1-damage blade: the same 2)', () => {
  assert.equal(RELICS.bloodstone.bladeBonus, 1);
  assert.equal(swingDamage(hostMods({ hasRelic: (id) => id === 'bloodstone' }), 1), 2);
  assert.equal(swingDamage(hostMods({ hasRelic: () => false }), 1), 1);
});

test('stats: Keen Edge, Stout Heart, Fleet Foot, Kindled Will, Second Wind and the keystones’ drawbacks', () => {
  const lean = CLASS_LEANS.blade;
  const m = (ranks: Record<string, number>, relics: string[] = []) => computeMods({ relics, lean, ranks, windBlessing: false });
  assert.deepEqual([swingDamage(m({ 'keen-edge': 1 }), 1), swingDamage(m({ 'keen-edge': 1 }), 2)], [1, 2], 'rank 1: the second cut');
  assert.deepEqual([swingDamage(m({ 'keen-edge': 2 }), 1), swingDamage(m({ 'keen-edge': 2 }), 2)], [2, 2], 'rank 2: both');
  assert.equal(swingDamage(m({ 'keen-edge': 2, 'third-cut': 1 }), 3), 2 + TREE_FX.thirdCut.bonus);
  assert.equal(m({ 'stout-heart': 2 }).maxHearts, PLAYER_HEALTH.baseMaxHearts + 2);
  assert.equal(m({ 'duelists-oath': 1 }).maxHearts, PLAYER_HEALTH.baseMaxHearts - 1);
  assert.equal(m({ 'high-crescent': 1 }).skillDamage['rising-arc'], SKILLS['rising-arc'].damage + 1);
  assert.equal(m({ 'high-crescent': 2 }).cooldown['rising-arc'], 3.5);
  assert.ok(m({ 'high-crescent': 2 }).rules.has('arc-launch'));
  const ff = m({ 'fleet-foot': 2 });
  assert.equal(ff.runTree, 1.05 * 1.05);
  assert.equal(ff.dashCooldown, Math.max(TREE_RULES.dashCooldownFloor, DASH.cooldown * 0.85 * 0.85));
  // The floor: Sigil + wind + Fleet Foot II would go below 0.30, so it stops there; Gale Dancer adds after it.
  const fast = computeMods({ relics: ['phantom-sigil'], lean: CLASS_LEANS.wind, ranks: { 'fleet-foot': 2 }, windBlessing: true });
  assert.equal(fast.dashCooldown, Math.min(0.28 * 0.5 * 0.8, TREE_RULES.dashCooldownFloor), 'never raised above its base either');
  const gale = computeMods({ relics: [], lean, ranks: { 'fleet-foot': 2, 'gale-dancer': 1 }, windBlessing: false });
  assert.equal(gale.dashCooldown, Math.max(TREE_RULES.dashCooldownFloor, DASH.cooldown * 0.85 * 0.85) + 0.15);
  assert.equal(m({ 'second-wind': 1 }).airDashes, 2);
  const kw = m({ 'kindled-will': 2 });
  assert.equal(skillHit(kw, 'ember-bolt'), SKILLS['ember-bolt'].damage + 1);
  assert.equal(kw.cooldown['ember-bolt'], SKILL_RULES.cooldown - 1);
  // Wildfire's +1 s and the 2 s floor.
  assert.equal(m({ 'kindled-will': 2, wildfire: 1 }).cooldown['ember-bolt'], SKILL_RULES.cooldown);
  assert.equal(m({ 'kindled-will': 2, 'high-crescent': 2 }).cooldown['rising-arc'], Math.max(TREE_RULES.abilityCooldownFloor, 3.5 - 1));
  assert.equal(m({ 'iron-bash': 1 }).bashStun, 1.8);
  assert.equal(m({ 'long-shadow': 1 }).phantomTravel, 0.29);
  assert.equal(m({ 'last-stand': 1 }).runTree, 0.95);
  // Unbuilt and unknown ids do nothing.
  assert.deepEqual([...m({ 'iron-gyre': 1, ghost: 3 }).rules], []);
});

test('the boss cap: one hit deals at most 3 to a boss, integer damage everywhere', () => {
  const boss = { isBoss: true, vigor: 1 } as Foe;
  const foe = { isBoss: false } as Foe;
  assert.equal(capped(boss, 9), TREE_RULES.bossHitCap);
  assert.equal(capped(boss, 2), 2);
  assert.equal(capped(foe, 9), 9);
  assert.equal(capped(foe, 1.6), 2);
  assert.equal(capped(foe, -1), 0);
});
