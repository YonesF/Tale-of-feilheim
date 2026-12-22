import { test } from 'node:test';
import assert from 'node:assert/strict';
import { emptySave, parseSave } from '../src/game/systems/save.ts';
import { BOUTS, COL_FLAGS } from '../src/game/data/colosseum.ts';
import { HERO_CLASSES } from '../src/game/data/looks.ts';
import { Gladiator, roll, wear } from '../src/game/systems/glory.ts';
import { recordWin } from '../src/game/systems/honours.ts';
import { titleBook } from '../src/game/systems/glory-ui.ts';

test('different opponents advance the rank, and even a legacy clear gets the crown', () => {
  const flags = emptySave().progress.flags;
  assert.equal(roll(flags).rank, 'Unknown Prisoner');
  for (let n=0;n<20;n++) recordWin(flags,0,n===0,[]);
  assert.equal(roll(flags).level,2);
  flags[COL_FLAGS.won] = true;
  for (let i=1;i<24;i++) flags[COL_FLAGS.bout + i] = true;
  assert.equal(roll(flags).earned.filter(t => t.tier === 4).length,0);
  flags[COL_FLAGS.bout + 24] = true;
  assert.equal(roll(flags).rank,'Legendary Champion');
  assert.deepEqual(roll(flags).earned.filter(t => t.tier === 4).map(t => t.id),['crown']);
});

test('title selection survives save parsing and never accepts a locked title', () => {
  const save = emptySave(), flags = save.progress.flags;
  flags[COL_FLAGS.bout + 0] = true;
  assert.ok(wear(flags,'win.ghoul-warden'));
  assert.ok(!wear(flags,'crown'));
  const loaded = parseSave(JSON.stringify(save)).save.progress.flags;
  assert.equal(roll(loaded).equipped?.name,'Cellar Rat');
  assert.ok(wear(loaded,''));
  loaded['glory.worn.crown'] = true;
  assert.equal(roll(loaded).equipped,undefined);
});

test('hits count even after healing, revivals and skipped bouts break deathless', () => {
  for (const miss of ['fall','skip','restart']) {
    const flags = emptySave().progress.flags, run = new Gladiator();
    for (const i of BOUTS.keys()) {
      if (i === 3 && miss === 'skip') continue;
      if (i === 3 && miss === 'restart') run.begin(flags,0);
      run.begin(flags,i);
      if (i === 3 && miss === 'fall') run.fall();
      run.hit();
      recordWin(flags,i,true,[]);
      run.finish(flags,i,'wind',5,false);
    }
    assert.equal(flags['glory.deathless'],undefined);
    assert.ok(!roll(flags).earned.some(t => t.id === 'unbroken'));
    if (miss === 'fall') assert.equal(flags['glory.wind.lantern-warden'],undefined);
  }
});

test('all 230 distinct titles are attainable, grouped by rarity, with the crown announced first', () => {
  const flags = emptySave().progress.flags, run = new Gladiator();
  for (const cls of [...HERO_CLASSES,HERO_CLASSES[0]!]) {
    for (const [i,b] of BOUTS.entries()) {
      run.begin(flags,i);
      const first = !flags[COL_FLAGS.bout+i];
      flags[COL_FLAGS.bout+i] = true;
      recordWin(flags,i,first,[]);
      flags['honours.'+b.kind+'.flask'] = flags['honours.'+b.kind+'.hourglass'] = true;
      const low = cls.id === 'wind';
      if (low) run.hit();
      const news = run.finish(flags,i,cls.id,low ? 1 : 5,true);
      if (first && i === 24) assert.match(news!,/Legendary Champion.*Sovereign of the Ossuary/);
    }
  }
  const book = roll(flags);
  assert.equal(book.earned.length,230);
  assert.equal(new Set(book.earned.map(t=>t.id)).size,230);
  assert.equal(new Set(book.earned.map(t=>t.name)).size,230);
  assert.equal(book.earned.filter(t=>t.tier===4).length,12);
  assert.ok(book.earned.every((t,i) => !i || t.tier <= book.earned[i-1]!.tier));
  assert.ok(titleBook(book,4,false).includes('Deathless'));
  assert.ok(!titleBook(book,4,false).includes('Cellar Rat'));
});
