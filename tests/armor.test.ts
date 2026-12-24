import { test } from 'node:test';
import assert from 'node:assert/strict';
import { wearSuit, suitPieces, cleanArmor, armorBonus, equip, findArmor, piece, PIECES, SLOTS, SUITS, starterArmor, price } from '../src/game/data/armor.ts';
import { HERO_CLASSES, DEFAULT_LOOK } from '../src/game/data/looks.ts';
import { computeMods, NO_LEAN } from '../src/game/systems/mods.ts';
import { emptySave, migrate } from '../src/game/systems/save.ts';
import { lookLayers } from '../src/game/systems/look.ts';
import { HERO_LOOK } from '../src/generated/hero-look.ts';
import { armorIcons } from '../scripts/art/armor.ts';

test('four class kits, twenty-four suits, a unique id, an icon and a pose layer for every piece', () => {
  assert.equal(SUITS.length, 24);
  assert.equal(new Set(PIECES.map(p => p.id)).size, 96);
  const icons = armorIcons();
  assert.deepEqual([icons.w, icons.h], [24 * PIECES.length, 24]);
  PIECES.forEach((p, i) => {
    assert.ok(HERO_LOOK.layers.includes(('armor.' + p.id) as never));
    assert.ok(Array.from({length:24},(_,x)=>icons.get(i*24+x,11)).some(Boolean),p.id);
    assert.equal(price(p) === undefined, p.suit.tier >= 2);
  });
  for (const cls of HERO_CLASSES) {
    const a = starterArmor(cls.id);
    assert.equal(a.owned.length, 4);
    assert.deepEqual(a.equipped, {});
    for (const id of a.owned) {
      const p = piece(id)!;
      assert.equal(p.suit.affinity, cls.id);
      assert.ok(equip(a, p.slot, id));
    }
    const look = {...DEFAULT_LOOK, cls:cls.id, helm:false};
    const layers = lookLayers(look,a);
    assert.equal(layers.filter(s=>s.startsWith('armor.')).length, 4);
    assert.ok(!layers.includes('head'));
    for (const slot of SLOTS) assert.ok(equip(a,slot));
    assert.deepEqual(lookLayers(look,a), lookLayers(look));
  }
});

test('heavy armor changes real movement, health and ability recovery, then restores them', () => {
  const a = starterArmor('bulwark');
  const stats = () => computeMods({relics:[], ranks:{}, lean:NO_LEAN, windBlessing:false, armor:armorBonus(a,'bulwark')});
  const before = stats();
  assert.equal(equip(a,'boots','iron.chestplate'),false);
  assert.equal(equip(a,'boots','dawn.boots'),false);
  equip(a,'boots','iron.boots');
  assert.equal(stats().maxHearts, before.maxHearts+1);
  assert.equal(stats().runArmor, .9);
  assert.ok(Object.values(stats().cooldown).some((v,i)=>v<Object.values(before.cooldown)[i]));
  equip(a,'boots');
  assert.deepEqual(stats(),before);
});

test('save v3 keeps mixed sets and rejects invalid, duplicate and unowned pieces', () => {
  const raw = emptySave();
  assert.equal(migrate(raw).character.armor,undefined);
  raw.character.armor = {owned:['wolf.boots','wolf.boots','unknown'],equipped:{boots:'wolf.boots',leggings:'wolf.boots',helmet:'dawn.helmet',chestplate:'watch.chestplate'}};
  const a = migrate(JSON.parse(JSON.stringify(raw))).character.armor!;
  assert.deepEqual(a.equipped,{boots:'wolf.boots',chestplate:'watch.chestplate'});
  assert.equal(a.owned.length,5);
  assert.deepEqual(cleanArmor(a,'blade'),a);
});

test('legendary rolls have a 0.5% boss and 0.1% chest window, never duplicate or upgrade exhausted tiers', () => {
  for (const boss of [true,false]) {
    const a = starterArmor('blade');
    const threshold = boss ? .005 : .001;
    assert.equal(findArmor(a,boss,()=>threshold)?.suit.tier,3);
    for (let i=0;i<16;i++) {
      const p=findArmor(a,boss,()=>threshold-.00001)!;
      assert.equal(p.suit.tier,4);
      assert.ok(!a.owned.includes(p.id));
      a.owned.push(p.id);
    }
    assert.equal(findArmor(a,boss,()=>0)?.suit.tier,3);
    a.owned = PIECES.filter(p => p.suit.tier === 0).map(p=>p.id);
    assert.equal(findArmor(a,boss,()=>.95),undefined);
  }
});

test('each class has one base set at each tier plus a keeper set and gets its own legendary pieces first', () => {
  for (const {id} of HERO_CLASSES) {
    const a = starterArmor(id);
    const sets = SUITS.filter(s=>s.affinity===id);
    assert.deepEqual(sets.map(s=>s.tier).sort(), [0,1,2,id === 'blade' || id === 'wind' ? 2 : 3,3,4]);
    const legendary = sets.find(s=>s.tier===4)!;
    assert.ok(wearSuit(a,sets.find(s=>s.tier===0)!));
    const before = {...a.equipped};
    for (const _ of SLOTS) {
      assert.equal(wearSuit(a,legendary), false);
      assert.deepEqual(a.equipped,before);
      const reward = findArmor(a,true,()=>0,id)!;
      assert.equal(reward.suit,legendary);
      a.owned.push(reward.id);
    }
    assert.ok(wearSuit(a,legendary));
    assert.deepEqual(Object.values(a.equipped), suitPieces(legendary).map(p=>p.id));
    assert.notEqual(findArmor(a,true,()=>0,id)!.suit.affinity,id);
  }
});

import { BOONS, describe } from '../src/game/data/set-boons.ts';

test('every boon is unique, class independent and requires four matching owned pieces',()=>{
  const descriptions=new Set<string>();
  for(const s of SUITS){
    const a={owned:suitPieces(s).map(p=>p.id),equipped:{}};
    wearSuit(a,s);
    const full=armorBonus(a,'wind');
    assert.equal(full.set,BOONS[s.key]);
    assert.equal(Boolean(full.set?.power),s.tier===4);
    descriptions.add(describe(full.set!));
    const mixed=cleanArmor(a,'blade');
    mixed.owned.pop();
    assert.equal(armorBonus(mixed,'blade').set,undefined);
    for(const slot of SLOTS){
      const other=PIECES.find(p=>p.slot===slot && p.suit!==s)!;
      a.owned.push(other.id);
      equip(a,slot,other.id);
      assert.equal(armorBonus(a,'wind').set,undefined);
      wearSuit(a,s);
    }
  }
  assert.equal(descriptions.size,SUITS.length);
});
