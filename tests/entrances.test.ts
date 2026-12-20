import { test } from 'node:test';
import assert from 'node:assert/strict';
import { BOUTS, COLOSSEUM } from '../src/game/data/colosseum.ts';
import { entrances } from '../src/game/world/entrances.ts';
import { Gallery, response } from '../src/game/world/gallery.ts';

test('each champion has a distinct reception that lands before the bell', () => {
  assert.deepEqual(entrances.map(e=>e.kind),BOUTS.map(b=>b.kind));
  const receptions = new Set<string>();
  for (const e of entrances) {
    assert.ok(e.impact>.32 && e.impact<COLOSSEUM.intro-.4);
    receptions.add([e.anticipation,e.reaction,e.dissent].join('/'));
    const g = new Gallery();
    g.begin(120,6,true,e);
    g.tick(.5);
    assert.equal(response(g,0,.65,1),e.anticipation);
    g.tick(e.impact-.49);
    assert.equal(response(g,0,.65,1),e.reaction);
    assert.equal(response(g,0,.25,1),e.dissent);
    assert.equal(response(g,.6,.65,1),e.anticipation);
    assert.equal(response(g,0,.65,0),'still');
    g.tick(COLOSSEUM.intro-e.impact);
    assert.equal(g.entrance,undefined);
  }
  assert.equal(receptions.size,BOUTS.length);
});

test('leaving or falling cancels the introduction', () => {
  for (const call of ['quiet','mourning','victory'] as const) {
    const g=new Gallery();
    g.begin(120,6,true,entrances[0]);
    g.react(call,120);
    assert.equal(g.entrance,undefined);
    assert.equal(g.call,call);
  }
});